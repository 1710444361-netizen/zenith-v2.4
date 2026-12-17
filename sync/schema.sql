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

-- 只有后端（security definer）能写点击事件；owner 来自已验证会话或为 null（匿名）。
create or replace function public.zenith_click(account uuid, ev jsonb)
returns jsonb language plpgsql security definer set search_path = pg_catalog, zenith_sync as $$
begin
    insert into clicks(event_id, owner_id, kind, ref_id, source, route_id, channel, ua)
    values (
        (ev->>'event_id')::uuid,
        account,
        ev->>'kind',
        ev->>'ref_id',
        ev->>'source',
        ev->>'route_id',
        ev->>'channel',
        ev->>'ua'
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

-- 点击归因看板聚合（只读、仅聚合值；不返回 event_id / UA / 任何个人字段）
create or replace function public.zenith_click_stats()
returns jsonb language sql stable security definer set search_path = pg_catalog, zenith_sync as $$
    select jsonb_build_object(
        'total', (select count(*)::int from clicks),
        'by_kind', (
            select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb)
            from (select kind, count(*)::int as n from clicks group by kind) t
        ),
        'distinct_refs', (select count(distinct ref_id)::int from clicks),
        'first_at', (select min(created_at) from clicks),
        'last_at', (select max(created_at) from clicks),
        'top', (
            select coalesce(jsonb_agg(jsonb_build_object(
                'kind', kind, 'ref_id', ref_id, 'source', source, 'clicks', n
            ) order by n desc, ref_id), '[]'::jsonb)
            from (
                select kind, ref_id, source, count(*)::int as n
                from clicks group by kind, ref_id, source
                order by n desc, ref_id limit 50
            ) top_t
        ),
        'by_source', (
            select coalesce(jsonb_agg(jsonb_build_object('source', source, 'clicks', n) order by n desc), '[]'::jsonb)
            from (
                select coalesce(source, 'unknown') as source, count(*)::int as n
                from clicks group by coalesce(source, 'unknown')
            ) src_t
        ),
        'by_day', (
            select coalesce(jsonb_agg(jsonb_build_object('day', day, 'clicks', n) order by day), '[]'::jsonb)
            from (
                select to_char(created_at, 'YYYY-MM-DD') as day, count(*)::int as n
                from clicks group by 1 order by 1
            ) day_t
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
