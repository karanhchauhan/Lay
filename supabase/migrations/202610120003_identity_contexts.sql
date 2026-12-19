-- Route-based identities. Additive: existing personas/content remain stored.
begin;
alter function public.lay_snapshot(text) set schema lay_private;
alter function lay_private.lay_snapshot(text) rename to snapshot_v2;
alter function public.lay_command(text,jsonb,uuid) set schema lay_private;
alter function lay_private.lay_command(text,jsonb,uuid) rename to command_v2;
revoke all on function lay_private.snapshot_v2(text),lay_private.command_v2(text,jsonb,uuid) from public,anon,authenticated;

create or replace function lay_private.actor(p_persona text) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid; u uuid:=auth.uid(); k text; suffix text; label text; art text;
begin
 if u is null or not exists(select 1 from auth.users where id=u) then raise exception 'Sign in again.' using errcode='28000'; end if;
 if p_persona not in ('anonymous','public') or p_persona is null then raise exception 'Unknown persona.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 foreach k in array array['anonymous','public'] loop
  if not exists(select 1 from lay_private.profiles where account_id=u and persona=k) then
   suffix:=substr(replace(gen_random_uuid()::text,'-',''),1,8);
   label:=case when k='public' then 'lay.'||suffix else (array['quiet','little','soft','cosmic','moss','velvet','cloud','lunar'])[1+floor(random()*8)::int]||'.'||(array['orbit','comet','radio','moon','echo','fern','tide','glow'])[1+floor(random()*8)::int]||'.'||suffix end;
   art:=(array['moon','leaf','star','cat','bunny','bear','frog','ghost','cloud','fox','panda','sun'])[1+floor(random()*12)::int];
   insert into lay_private.profiles(account_id,persona,alias,avatar) values(u,k,label,art);
  end if;
 end loop;
 select id into a from lay_private.profiles where account_id=u and persona=p_persona;
 return a;
end $$;

create function public.lay_snapshot(p_persona text default 'public') returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=lay_private.actor(p_persona); result jsonb; space jsonb; feed jsonb; chats jsonb;
begin
 result:=lay_private.snapshot_v2(p_persona); space:=result->'spaces'->p_persona;
 select coalesce(jsonb_agg(item),'[]'::jsonb) into feed from jsonb_array_elements(space->'posts') item
 where p_persona='anonymous' and exists(select 1 from lay_private.profiles p where p.alias=item->>'alias' and p.persona='anonymous');
 -- Retained legacy main-account posts/replies are excluded from anonymous feeds.
 select coalesce(jsonb_agg(jsonb_set(item,'{replies}',coalesce((select jsonb_agg(r) from jsonb_array_elements(item->'replies') r where exists(select 1 from lay_private.profiles p where p.alias=r->>'alias' and p.persona='anonymous')),'[]'::jsonb))),'[]'::jsonb) into feed from jsonb_array_elements(feed) item;
 select coalesce(jsonb_agg(item||jsonb_build_object('introMine',cv.sender=a,'createdAt',floor(extract(epoch from cv.created_at)*1000))),'[]'::jsonb) into chats
 from jsonb_array_elements(space->'chats') item join lay_private.conversations cv on cv.id=(item->>'id')::uuid
 join lay_private.profiles sender on sender.id=cv.sender join lay_private.profiles recipient on recipient.id=cv.recipient
 where sender.persona=p_persona and recipient.persona=p_persona;
 result:=jsonb_set(result,array['spaces',p_persona,'posts'],feed);
 result:=jsonb_set(result,array['spaces',p_persona,'chats'],chats);
 return result||jsonb_build_object('identityVersion',3);
end $$;

create function public.lay_command(p_persona text,p_action jsonb,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=lay_private.actor(p_persona); op text:=p_action->>'type'; target uuid; cv lay_private.conversations;
begin
 if p_persona='anonymous' and op='profile' then raise exception 'Your Threads identity is assigned and stays the same.'; end if;
 if p_persona='public' and op in ('post','reply','vote','save','join','delete-post') then raise exception 'Open Threads to use your Threads identity.'; end if;
 if p_action ? 'postId' and not exists(select 1 from lay_private.posts po join lay_private.profiles p on p.id=po.author where po.id=(p_action->>'postId')::uuid and p.persona='anonymous') then raise exception 'That thread is unavailable.'; end if;
 if op='request-chat' then
  select id into target from lay_private.profiles where alias=lower(btrim(p_action->>'alias')) and persona=p_persona;
  if target is null then raise exception 'That profile is unavailable.'; end if;
 end if;
 if p_action ? 'chatId' then
  select * into cv from lay_private.conversations where id=(p_action->>'chatId')::uuid and a in(sender,recipient);
  if cv.id is null or not exists(select 1 from lay_private.profiles s join lay_private.profiles r on r.id=cv.recipient where s.id=cv.sender and s.persona=p_persona and r.persona=p_persona) then raise exception 'That chat is unavailable.'; end if;
 end if;
 return lay_private.command_v2(p_persona,p_action,p_request);
end $$;

-- Exact main-profile lookup; no account IDs, provider identity or Threads aliases.
create function public.lay_find_main_profile(p_alias text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=lay_private.actor('public'); result jsonb;
begin
 if p_alias is null or length(p_alias)>24 then raise exception 'That profile is unavailable.'; end if;
 select jsonb_build_object('alias',p.alias,'avatar',p.avatar) into result from lay_private.profiles p
 where p.persona='public' and p.alias=lower(btrim(p_alias)) and p.account_id<>auth.uid() and not lay_private.blocked(p.id);
 return result;
end $$;
revoke all on function public.lay_snapshot(text),public.lay_command(text,jsonb,uuid),public.lay_find_main_profile(text) from public,anon;
grant execute on function public.lay_snapshot(text),public.lay_command(text,jsonb,uuid),public.lay_find_main_profile(text) to authenticated;
commit;
