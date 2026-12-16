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
do $$ begin
    if exists(select 1 from pg_roles where rolname='service_role') then
        grant execute on function public.zenith_exchange(uuid,jsonb) to service_role;
    end if;
end $$;
