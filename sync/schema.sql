create schema if not exists zenith_sync;
revoke all on schema zenith_sync from public;
create table if not exists zenith_sync.items (
    owner_id uuid not null,
    item_id uuid not null,
    revision integer not null check (revision > 0),
    body jsonb,
    modified_at timestamptz not null default clock_timestamp(),
    primary key(owner_id,item_id)
);
create table if not exists zenith_sync.receipts (
    owner_id uuid not null,
    operation_id uuid not null,
    item_id uuid not null,
    revision integer not null,
    primary key(owner_id,operation_id)
);
alter table zenith_sync.items enable row level security;
alter table zenith_sync.receipts enable row level security;

-- Only the backend can invoke this function. The owner comes from the verified session.
create or replace function public.zenith_exchange(account uuid, change jsonb default null)
returns jsonb language plpgsql security definer set search_path = pg_catalog, zenith_sync as $$
declare
    target uuid := (change->>'id')::uuid;
    operation uuid := (change->>'operation')::uuid;
    expected integer := (change->>'base')::integer;
    current_rev integer;
    result jsonb;
    receipt receipts%rowtype;
begin
    if account is null then raise exception 'missing identity'; end if;
    if change is null or change ? 'known' then
        select coalesce(jsonb_agg(jsonb_build_object('id',item_id,'rev',revision,
             'body',body,'modified',modified_at) order by modified_at desc),'[]'::jsonb)
          into result from items where owner_id=account
          and revision > coalesce((change->'known'->>item_id::text)::integer,0);
        return jsonb_build_object('items',result);
    end if;
    perform pg_advisory_xact_lock(hashtextextended(account::text,0));
    select * into receipt from receipts where owner_id=account and operation_id=operation;
    if found then
        if receipt.item_id <> target then raise exception 'operation reused'; end if;
        return jsonb_build_object('rev',receipt.revision,'replayed',true);
    end if;
    select revision into current_rev from items where owner_id=account and item_id=target;
    if coalesce(current_rev,0) <> expected then
        return jsonb_build_object('conflict',true);
    end if;
    insert into items(owner_id,item_id,revision,body)
        values(account,target,expected+1,nullif(change->'body','null'::jsonb))
        on conflict(owner_id,item_id) do update set
        body=excluded.body, revision=excluded.revision, modified_at=clock_timestamp();
    insert into receipts values(account,operation,target,expected+1);
    return jsonb_build_object('rev',expected+1);
end $$;
revoke all on function public.zenith_exchange(uuid,jsonb) from public;
-- 最小权限：显式撤销 anon / authenticated 的执行权限（不信任任何前端角色），仅保留后端 service_role。
-- 注意：PGlite 本地库不存在 anon/authenticated 角色，故放入条件块，仅当角色存在时才 revoke（不影响本地回归）。
do $$ begin
    if exists(select 1 from pg_roles where rolname='anon') then
        revoke all on function public.zenith_exchange(uuid,jsonb) from anon;
    end if;
    if exists(select 1 from pg_roles where rolname='authenticated') then
        revoke all on function public.zenith_exchange(uuid,jsonb) from authenticated;
    end if;
    if exists(select 1 from pg_roles where rolname='service_role') then
        grant execute on function public.zenith_exchange(uuid,jsonb) to service_role;
    end if;
end $$;

-- 商业点击事件（可匿名，幂等去重，不冒充成交）
create table if not exists zenith_sync.clicks (
    event_id uuid not null,
    owner_id uuid,
    kind text not null check (kind in ('product','service')),
    ref_id text not null,
    source text,
    route_id text,
    channel text,
    ua text,
    created_at timestamptz not null default clock_timestamp(),
    primary key(event_id)
);
alter table zenith_sync.clicks enable row level security;

-- 迭代 11：商业事件体系扩展（兼容既有表：历史行按外链点击 = event_type 'click' 计）
-- 事件类型：click=外链点击 / detail_view=详情查看 / impression=曝光。
alter table zenith_sync.clicks add column if not exists event_type text not null default 'click';
do $$ begin
    if not exists (
        select 1 from pg_constraint c
        join pg_class t on t.oid = c.conrelid
        join pg_namespace n on n.oid = t.relnamespace
        where c.conname = 'clicks_event_type_check'
          and t.relname = 'clicks' and n.nspname = 'zenith_sync'
    ) then
        alter table zenith_sync.clicks
            add constraint clicks_event_type_check
            check (event_type in ('impression','detail_view','click'));
    end if;
end $$;

-- 联盟成交回传预留（结构先行，当前无任何数据；只有联盟平台真实返回成交后才能写入）。
-- order_ref 来自联盟平台订单参考号；金额/佣金为联盟平台原始值；
-- 审核/退款/结算状态用于区分「待审」「已撤销」「已结算」，不得把预测写成实际收入。
create table if not exists zenith_sync.affiliate_conversions (
    network text not null,
    order_ref text not null,
    channel text,
    ref_id text,
    route_id text,
    transaction_at timestamptz not null,
    order_amount numeric(12,2) not null,
    currency text not null,
    commission_amount numeric(12,2) not null,
    commission_status text not null default 'pending'
        check (commission_status in ('pending','approved','reversed','settled')),
    refund_status text not null default 'none'
        check (refund_status in ('none','partial','full')),
    settled_at timestamptz,
    source text not null,
    imported_at timestamptz not null default clock_timestamp(),
    primary key (network, order_ref)
);
alter table zenith_sync.affiliate_conversions enable row level security;
do $$ begin
    if exists(select 1 from pg_roles where rolname='anon') then
        revoke all on table zenith_sync.affiliate_conversions from anon;
    end if;
    if exists(select 1 from pg_roles where rolname='authenticated') then
        revoke all on table zenith_sync.affiliate_conversions from authenticated;
    end if;
    if exists(select 1 from pg_roles where rolname='service_role') then
        grant select, insert, update, delete on table zenith_sync.affiliate_conversions to service_role;
    end if;
end $$;

-- 只有后端（security definer）能写点击事件；owner 来自已验证会话或为 null（匿名）。
-- ev.event_type 缺省为 click（兼容旧客户端调用）。
create or replace function public.zenith_click(account uuid, ev jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog, zenith_sync as $$
begin
    insert into clicks(event_id, owner_id, kind, ref_id, source, route_id, channel, ua, event_type)
    values (
        (ev->>'event_id')::uuid,
        account,
        ev->>'kind',
        ev->>'ref_id',
        ev->>'source',
        ev->>'route_id',
        ev->>'channel',
        ev->>'ua',
        coalesce(nullif(ev->>'event_type', ''), 'click')
    )
    on conflict(event_id) do nothing;
    return jsonb_build_object('recorded', true);
end $$;
revoke all on function public.zenith_click(uuid,jsonb) from public;
do $$ begin
    if exists(select 1 from pg_roles where rolname='anon') then
        revoke all on function public.zenith_click(uuid,jsonb) from anon;
    end if;
    if exists(select 1 from pg_roles where rolname='authenticated') then
        revoke all on function public.zenith_click(uuid,jsonb) from authenticated;
    end if;
    if exists(select 1 from pg_roles where rolname='service_role') then
        grant execute on function public.zenith_click(uuid,jsonb) to service_role;
    end if;
end $$;

-- 商业转化聚合（只读、仅聚合值；不返回 event_id / UA / 任何个人字段）
-- 口径：click = 外链点击事实；impression / detail_view 为站内行为，均 != 成交/订单/收入。
-- 联盟成交（affiliate_conversions）仅统计已真实导入的行数，无数据时明确标注"尚未接入真实联盟成交数据"。
create or replace function public.zenith_click_stats()
returns jsonb language sql stable security definer set search_path = pg_catalog, zenith_sync as $$
    select jsonb_build_object(
        'total_events', (select count(*)::int from clicks),
        'by_event', (
            select coalesce(jsonb_object_agg(event_type, n), '{}'::jsonb)
            from (select event_type, count(*)::int as n from clicks group by event_type) e
        ),
        'clicks', jsonb_build_object(
            'total', (select count(*)::int from clicks where event_type = 'click'),
            'product', (select count(*)::int from clicks where event_type = 'click' and kind = 'product'),
            'service', (select count(*)::int from clicks where event_type = 'click' and kind = 'service'),
            'distinct_refs', (select count(distinct ref_id)::int from clicks where event_type = 'click')
        ),
        'first_at', (select min(created_at) from clicks),
        'last_at', (select max(created_at) from clicks),
        'top_products', (
            select coalesce(jsonb_agg(jsonb_build_object('ref_id', ref_id, 'clicks', n) order by n desc, ref_id), '[]'::jsonb)
            from (
                select ref_id, count(*)::int as n from clicks
                where event_type = 'click' and kind = 'product'
                group by ref_id order by n desc, ref_id limit 50
            ) tp
        ),
        'top_services', (
            select coalesce(jsonb_agg(jsonb_build_object('ref_id', ref_id, 'clicks', n) order by n desc, ref_id), '[]'::jsonb)
            from (
                select ref_id, count(*)::int as n from clicks
                where event_type = 'click' and kind = 'service'
                group by ref_id order by n desc, ref_id limit 50
            ) ts
        ),
        'by_route_product', (
            select coalesce(jsonb_agg(jsonb_build_object('route_id', route_id, 'clicks', n) order by n desc, route_id), '[]'::jsonb)
            from (
                select route_id, count(*)::int as n from clicks
                where event_type = 'click' and kind = 'product'
                  and route_id is not null and route_id <> ''
                group by route_id order by n desc, route_id limit 50
            ) rp
        ),
        'by_route_service', (
            select coalesce(jsonb_agg(jsonb_build_object('route_id', route_id, 'clicks', n) order by n desc, route_id), '[]'::jsonb)
            from (
                select route_id, count(*)::int as n from clicks
                where event_type = 'click' and kind = 'service'
                  and route_id is not null and route_id <> ''
                group by route_id order by n desc, route_id limit 50
            ) rs
        ),
        'by_source', (
            select coalesce(jsonb_agg(jsonb_build_object('source', source, 'clicks', n) order by n desc), '[]'::jsonb)
            from (
                select coalesce(source, 'unknown') as source, count(*)::int as n
                from clicks where event_type = 'click'
                group by coalesce(source, 'unknown')
            ) src_t
        ),
        'by_day', (
            select coalesce(jsonb_agg(jsonb_build_object('day', day, 'clicks', n) order by day), '[]'::jsonb)
            from (
                select to_char(created_at, 'YYYY-MM-DD') as day, count(*)::int as n
                from clicks where event_type = 'click' group by 1 order by 1
            ) day_t
        ),
        'by_week', (
            select coalesce(jsonb_agg(jsonb_build_object('week', week, 'clicks', n) order by week), '[]'::jsonb)
            from (
                select to_char(date_trunc('week', created_at), 'YYYY-MM-DD') as week, count(*)::int as n
                from clicks where event_type = 'click' group by 1 order by 1
            ) wk_t
        ),
        'affiliate', jsonb_build_object(
            'conversions', (select count(*)::int from affiliate_conversions),
            'status', (
                case when (select count(*) from affiliate_conversions) > 0
                     then 'has_conversions' else 'not_connected' end
            ),
            'note', (
                case when (select count(*) from affiliate_conversions) > 0
                     then '已导入联盟平台成交记录（以联盟平台原始报表为准）'
                     else '尚未接入真实联盟成交数据' end
            )
        ),
        'generated_at', now()
    );
$$;
revoke all on function public.zenith_click_stats() from public;
do $$ begin
    if exists(select 1 from pg_roles where rolname='anon') then
        revoke all on function public.zenith_click_stats() from anon;
    end if;
    if exists(select 1 from pg_roles where rolname='authenticated') then
        revoke all on function public.zenith_click_stats() from authenticated;
    end if;
    if exists(select 1 from pg_roles where rolname='service_role') then
        grant execute on function public.zenith_click_stats() to service_role;
    end if;
end $$;
