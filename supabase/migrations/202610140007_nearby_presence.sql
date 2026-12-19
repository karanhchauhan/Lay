-- Approved for the Lay beta on 15 October. Apply once, followed by the cleanup migration.
-- The client sends only a ~5 km broad cell after a separate foreground opt-in.
begin;
create table lay_private.nearby_presence (
 account_id uuid primary key references auth.users(id) on delete cascade,
 cell text not null check (cell ~ '^broad1:[0-9]{1,4}:[0-9]{1,5}$'),
 expires_at timestamptz not null,
 last_shared_at timestamptz not null default now(),
 last_read_at timestamptz
);
create index nearby_presence_cell_expiry on lay_private.nearby_presence(cell,expires_at);
alter table lay_private.nearby_presence enable row level security;
revoke all on lay_private.nearby_presence from public,anon,authenticated;

-- No geography here: short-lived throttling must survive explicit withdrawal.
create table lay_private.nearby_publish_limits (
 account_id uuid primary key references auth.users(id) on delete cascade,
 last_shared_at timestamptz not null
);
alter table lay_private.nearby_publish_limits enable row level security;
revoke all on lay_private.nearby_publish_limits from public,anon,authenticated;

create function public.lay_nearby_presence(p_action text,p_cell text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid := auth.uid(); own lay_private.nearby_presence%rowtype;
 r integer; c integer; latitude double precision; columns integer;
 available integer; people jsonb; earliest_expiry timestamptz;
begin
 if u is null or not exists(select 1 from auth.users where id=u) then raise exception 'Sign in again.' using errcode='28000'; end if;
 if p_action is null or p_action not in ('publish','list','leave') then raise exception 'Invalid nearby action.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text || ':nearby',0));
 if p_action='leave' then
  delete from lay_private.nearby_presence where account_id=u;
  return jsonb_build_object('shared',false);
 end if;
 if p_action not in ('publish','list') or p_cell is null or p_cell !~ '^broad1:[0-9]{1,4}:[0-9]{1,5}$' then raise exception 'Invalid broad area.'; end if;
 r := split_part(p_cell,':',2)::integer; c := split_part(p_cell,':',3)::integer;
 latitude := (r+.5)*.05-90;
 if r<100 or r>=3500 then raise exception 'Invalid broad area.'; end if;
 columns := floor(360*cos(radians(latitude))/.05);
 if c>=columns then raise exception 'Invalid broad area.'; end if;
 if p_action='publish' then
  perform lay_private.actor('public');
  if exists(select 1 from lay_private.nearby_publish_limits where account_id=u and last_shared_at>now()-interval '20 seconds') then raise exception 'Wait before refreshing nearby sharing.'; end if;
  insert into lay_private.nearby_publish_limits(account_id,last_shared_at) values(u,now())
  on conflict(account_id) do update set last_shared_at=excluded.last_shared_at;
  insert into lay_private.nearby_presence(account_id,cell,expires_at,last_shared_at)
  values(u,p_cell,now()+interval '2 minutes',now())
  on conflict(account_id) do update set cell=excluded.cell,expires_at=excluded.expires_at,last_shared_at=excluded.last_shared_at;
  return jsonb_build_object('shared',true);
 end if;
 select * into own from lay_private.nearby_presence where account_id=u and cell=p_cell and expires_at>now() for update;
 if not found then raise exception 'Nearby sharing is off or expired.'; end if;
 if own.last_read_at>now()-interval '5 seconds' then raise exception 'Wait before checking nearby.'; end if;
 update lay_private.nearby_presence set last_read_at=now() where account_id=u;
 -- Threshold is evaluated after mutual blocks so a single blocked participant does not reveal a small group.
 -- One snapshot for the threshold, profiles and earliest expiry. Clients must discard
 -- the entire result before any contributing participant expires (no per-person times).
 with eligible as materialized (
  select np.account_id,np.expires_at,pr.alias,pr.avatar from lay_private.nearby_presence np
  join lay_private.profiles pr on pr.account_id=np.account_id and pr.persona='public'
  where np.cell=p_cell and np.expires_at>now() and (np.account_id=u or not lay_private.blocked(pr.id))
 )
 select (select count(*) from eligible), (select min(expires_at) from eligible),
  (select coalesce(jsonb_agg(jsonb_build_object('alias',x.alias,'avatar',x.avatar) order by x.alias),'[]'::jsonb)
   from (select alias,avatar from eligible where account_id<>u order by alias limit 24) x)
 into available,earliest_expiry,people;
 if available<10 then return jsonb_build_object('cell',p_cell,'people','[]'::jsonb,'expiresAt',floor(extract(epoch from least(own.expires_at,now()+interval '2 minutes'))*1000)); end if;
 return jsonb_build_object('cell',p_cell,'people',people,'expiresAt',floor(extract(epoch from least(earliest_expiry,now()+interval '2 minutes'))*1000));
end $$;
revoke all on function public.lay_nearby_presence(text,text) from public,anon;
grant execute on function public.lay_nearby_presence(text,text) to authenticated;

-- Must be scheduled before this beta flag is enabled; query expiry alone does not erase rows.
create function public.lay_nearby_prune() returns integer
language plpgsql security definer set search_path='' as $$
declare removed integer;
begin
 delete from lay_private.nearby_presence where expires_at<=now();
 get diagnostics removed=row_count;
 delete from lay_private.nearby_publish_limits where last_shared_at<=now()-interval '5 minutes';
 return removed;
end $$;
revoke all on function public.lay_nearby_prune() from public,anon,authenticated;
grant execute on function public.lay_nearby_prune() to service_role;
commit;
