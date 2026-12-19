-- Additive: approved private AniList connection. Existing identity/social RPCs are unchanged.
begin;
create table lay_private.anilist_connections(
 account_id uuid primary key references auth.users(id) on delete cascade,
 ciphertext text not null check(length(ciphertext) between 40 and 18000),
 expires_at timestamptz not null, connected_at timestamptz not null default now()
);
create table lay_private.anilist_flows(
 account_id uuid primary key references auth.users(id) on delete cascade,
 state_hash text unique not null check(state_hash ~ '^[a-f0-9]{64}$'),
 challenge_hash text not null check(challenge_hash ~ '^[a-f0-9]{64}$'),
 phase text not null check(phase in('pending','exchange','received','failed','finished','expired')),
 ciphertext text check(length(ciphertext) between 40 and 18000), token_expiry timestamptz,
 expires_at timestamptz not null, window_start timestamptz not null default now(),
 attempts integer not null default 1 check(attempts between 1 and 4),
 last_read timestamptz, cooldown_until timestamptz
);
alter table lay_private.anilist_connections enable row level security;
alter table lay_private.anilist_flows enable row level security;
revoke all on lay_private.anilist_connections,lay_private.anilist_flows from public,anon,authenticated;

-- Server-only helper. No authenticated or anonymous client can submit an actor ID to this RPC.
create function public.lay_anilist_backend(p_op text,p_owner uuid default null,p_state text default null,
 p_challenge text default null,p_cipher text default null,p_expiry timestamptz default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare f lay_private.anilist_flows; c lay_private.anilist_connections; t timestamptz:=clock_timestamp();
begin
 -- Bounded garbage collection on every invocation, including callbacks. No plaintext is stored.
 update lay_private.anilist_flows set phase='expired',ciphertext=null,token_expiry=null where expires_at<=t and phase not in('expired','finished');
 delete from lay_private.anilist_connections where expires_at<=t;
 if p_op='claim' then
  update lay_private.anilist_flows set phase='exchange' where state_hash=p_state and phase='pending' and expires_at>t returning * into f;
  if not found then raise exception 'Invalid or expired authorization'; end if;
  return jsonb_build_object('owner',f.account_id);
 end if;
 if p_owner is null then raise exception 'Owner required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,935599));
 if p_op='begin' then
  select * into f from lay_private.anilist_flows where account_id=p_owner for update;
  if found and f.window_start>t-interval '10 minutes' and f.attempts>=4 then raise exception 'Authorization cooldown'; end if;
  insert into lay_private.anilist_flows(account_id,state_hash,challenge_hash,phase,expires_at,window_start,attempts)
   values(p_owner,p_state,p_challenge,'pending',t+interval '10 minutes',t,1)
   on conflict(account_id) do update set state_hash=excluded.state_hash,challenge_hash=excluded.challenge_hash,
    phase='pending',ciphertext=null,token_expiry=null,expires_at=excluded.expires_at,
    window_start=case when lay_private.anilist_flows.window_start>t-interval '10 minutes' then lay_private.anilist_flows.window_start else t end,
    attempts=case when lay_private.anilist_flows.window_start>t-interval '10 minutes' then lay_private.anilist_flows.attempts+1 else 1 end;
  return jsonb_build_object('pending',true);
 elsif p_op in('receive','fail') then
  if p_op='receive' and (p_cipher is null or p_expiry is null or p_expiry<=t or p_expiry>t+interval '366 days') then raise exception 'Invalid token envelope'; end if;
  update lay_private.anilist_flows set phase=case when p_op='receive' then 'received' else 'failed' end,
   ciphertext=case when p_op='receive' then p_cipher else null end,token_expiry=case when p_op='receive' then p_expiry else null end
   where account_id=p_owner and state_hash=p_state and phase='exchange' and expires_at>t;
  if not found then raise exception 'Invalid or expired authorization'; end if;
  return '{}'::jsonb;
 elsif p_op='finish' then
  select * into f from lay_private.anilist_flows where account_id=p_owner and state_hash=p_state and challenge_hash=p_challenge and expires_at>t for update;
  if not found then raise exception 'Invalid or expired authorization'; end if;
  if f.phase='failed' then raise exception 'Authorization unsuccessful'; end if;
  if f.phase not in('received','finished') then return jsonb_build_object('pending',true); end if;
  if f.phase='received' then
   if f.token_expiry<=t then raise exception 'Authorization expired'; end if;
   insert into lay_private.anilist_connections(account_id,ciphertext,expires_at) values(p_owner,f.ciphertext,f.token_expiry)
    on conflict(account_id) do update set ciphertext=excluded.ciphertext,expires_at=excluded.expires_at,connected_at=t;
   update lay_private.anilist_flows set phase='finished',ciphertext=null,token_expiry=null where account_id=p_owner;
  end if;
  return jsonb_build_object('connected',exists(select 1 from lay_private.anilist_connections where account_id=p_owner and expires_at>t));
 elsif p_op='status' then
  select * into c from lay_private.anilist_connections where account_id=p_owner;
  return jsonb_build_object('connected',found,'expiresAt',case when c.expires_at is null then null else floor(extract(epoch from c.expires_at)*1000) end);
 elsif p_op='read' then
  select * into f from lay_private.anilist_flows where account_id=p_owner for update;
  if f.cooldown_until>t or f.last_read>t-interval '30 seconds' then raise exception 'Dashboard cooldown'; end if;
  select * into c from lay_private.anilist_connections where account_id=p_owner;
  if not found then raise exception 'Reconnect AniList'; end if;
  update lay_private.anilist_flows set last_read=t where account_id=p_owner;
  return jsonb_build_object('ciphertext',c.ciphertext);
 elsif p_op='cooldown' then
  update lay_private.anilist_flows set cooldown_until=least(t+interval '1 day',greatest(t+interval '60 seconds',p_expiry)) where account_id=p_owner;
  return '{}'::jsonb;
 elsif p_op='disconnect' then
  delete from lay_private.anilist_connections where account_id=p_owner;
  update lay_private.anilist_flows set phase='expired',ciphertext=null,token_expiry=null,expires_at=t where account_id=p_owner;
  return jsonb_build_object('connected',false);
 end if;
 raise exception 'Unknown provider operation';
end $$;
revoke all on function public.lay_anilist_backend(text,uuid,text,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.lay_anilist_backend(text,uuid,text,text,text,timestamptz) to service_role;
commit;
