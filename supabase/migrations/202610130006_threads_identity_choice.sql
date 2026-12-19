-- One-time, pre-participation choice of a generic Threads name.
-- Existing identities and content are grandfathered unchanged.
begin;
alter table lay_private.profiles add column threads_chosen boolean not null default false;
update lay_private.profiles set threads_chosen=true where persona='anonymous';

create function public.lay_thread_identity_status() returns boolean language plpgsql security definer set search_path='' as $$
declare a uuid:=lay_private.actor('anonymous');
begin
 return exists(select 1 from lay_private.profiles p where p.id=a and not p.threads_chosen)
  and not exists(select 1 from lay_private.posts where author=a)
  and not exists(select 1 from lay_private.replies where author=a)
  and not exists(select 1 from lay_private.conversations where sender=a or recipient=a);
end $$;

create function public.lay_choose_threads_identity(p_alias text,p_avatar text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=lay_private.actor('anonymous'); current_alias text; current_avatar text; chosen boolean;
begin
 select alias,avatar,threads_chosen into current_alias,current_avatar,chosen from lay_private.profiles where id=a for update;
 -- Retrying the identical choice after a lost response is safe.
 if chosen then
  if current_alias=p_alias and current_avatar=p_avatar then return public.lay_snapshot('anonymous'); end if;
  raise exception 'Your Threads identity is already set.';
 end if;
 if exists(select 1 from lay_private.posts where author=a)
   or exists(select 1 from lay_private.replies where author=a)
   or exists(select 1 from lay_private.conversations where sender=a or recipient=a) then
  raise exception 'Your Threads identity is already in use.';
 end if;
 if p_alias is null or p_alias<>lower(btrim(p_alias)) or p_alias !~ '^(velvet|quiet|lunar|soft|golden|electric|moss|paper|midnight|silver)\.(orbit|echo|comet|glow|fern|radio|moon|tide|story|spark)\.[a-f0-9]{2}$' then
  raise exception 'Choose one of lay''s Threads names.';
 end if;
 if p_avatar is null or p_avatar not in ('moon','leaf','star','cat','bunny','bear','frog','ghost','cloud','fox','panda','sun') then
  raise exception 'Choose an available avatar.';
 end if;
 update lay_private.profiles set alias=p_alias,avatar=p_avatar,threads_chosen=true where id=a;
 return public.lay_snapshot('anonymous');
end $$;

revoke all on function public.lay_thread_identity_status(),public.lay_choose_threads_identity(text,text) from public,anon;
grant execute on function public.lay_thread_identity_status(),public.lay_choose_threads_identity(text,text) to authenticated;
commit;
