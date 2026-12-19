-- Lay beta core. No account/persona ownership table is exposed to the Data API.
-- Apply as one transaction; only authenticated, ownership-checked RPCs are public.
begin;
create schema if not exists lay_private;
revoke all on schema lay_private from public, anon, authenticated;

create table lay_private.profiles (
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null references auth.users(id) on delete cascade,
 persona text not null check (persona in ('anonymous','public')),
 alias text unique not null check(alias ~ '^[a-z][a-z0-9._]{2,23}$'),
 bio text not null default '' check(length(bio)<=160),
 avatar text not null default 'moon' check(avatar in ('moon','leaf','star')),
 unique(account_id,persona)
);
create table lay_private.posts (
 id uuid primary key default gen_random_uuid(), author uuid not null references lay_private.profiles on delete cascade,
 community text not null check(community in ('after hours','everyday life','small discoveries','creative corner','on repeat')),
 title text not null check(length(title) between 3 and 140), body text not null check(length(body) between 1 and 2000),
 created_at timestamptz not null default now(), deleted_at timestamptz
);
create table lay_private.replies (
 id uuid primary key default gen_random_uuid(), post_id uuid not null references lay_private.posts on delete cascade,
 author uuid not null references lay_private.profiles on delete cascade, body text not null check(length(body) between 1 and 1000),
 parent_id uuid references lay_private.replies on delete cascade, created_at timestamptz not null default now()
);
create table lay_private.marks (
 profile_id uuid references lay_private.profiles on delete cascade, post_id uuid references lay_private.posts on delete cascade,
 kind text check(kind in ('vote','save')), primary key(profile_id,post_id,kind)
);
create table lay_private.memberships (
 profile_id uuid references lay_private.profiles on delete cascade, community text not null,
 primary key(profile_id,community), check(community in ('after hours','everyday life','small discoveries','creative corner','on repeat'))
);
create table lay_private.mutes (
 profile_id uuid references lay_private.profiles on delete cascade, target uuid references lay_private.profiles on delete cascade,
 primary key(profile_id,target)
);
create table lay_private.blocks (
 account_id uuid references auth.users(id) on delete cascade, target uuid references lay_private.profiles on delete cascade,
 primary key(account_id,target)
);
create table lay_private.reports (
 id uuid primary key default gen_random_uuid(), reporter uuid references auth.users(id) on delete set null,
 target uuid references lay_private.profiles on delete set null,
 reason text not null check(reason in ('Harassment','Spam','Privacy concern','Harmful content')),
 created_at timestamptz not null default now(), status text not null default 'pending'
);
create table lay_private.conversations (
 id uuid primary key default gen_random_uuid(), sender uuid not null references lay_private.profiles on delete cascade,
 recipient uuid not null references lay_private.profiles on delete cascade,
 intro text not null check(length(intro) between 1 and 160),
 status text not null default 'request' check(status in ('request','accepted','declined')),
 created_at timestamptz not null default now(), check(sender<>recipient)
);
create unique index one_open_conversation on lay_private.conversations(least(sender,recipient),greatest(sender,recipient)) where status <> 'declined';
create table lay_private.hidden_chats (
 profile_id uuid references lay_private.profiles on delete cascade, chat_id uuid references lay_private.conversations on delete cascade,
 primary key(profile_id,chat_id)
);
create table lay_private.messages (
 id uuid primary key default gen_random_uuid(), chat_id uuid not null references lay_private.conversations on delete cascade,
 author uuid not null references lay_private.profiles on delete cascade, body text not null check(length(body) between 1 and 1000),
 created_at timestamptz not null default now()
);
create table lay_private.rate_windows (
 account_id uuid primary key references auth.users(id) on delete cascade,
 window_start timestamptz not null default now(), count integer not null default 0
);
create table lay_private.requests (
 account_id uuid references auth.users(id) on delete cascade, request_id uuid,
 created_at timestamptz not null default now(), primary key(account_id,request_id)
);
create index posts_recent on lay_private.posts(created_at desc) where deleted_at is null;
create index replies_post on lay_private.replies(post_id,created_at);
create index messages_chat on lay_private.messages(chat_id,created_at desc);
create index chats_sender on lay_private.conversations(sender);
create index chats_recipient on lay_private.conversations(recipient);
create index profiles_account on lay_private.profiles(account_id);

do $$ declare t record; begin
 for t in select tablename from pg_tables where schemaname='lay_private' loop
  execute format('alter table lay_private.%I enable row level security',t.tablename);
  execute format('revoke all on lay_private.%I from public, anon, authenticated',t.tablename);
 end loop;
end $$;

create function lay_private.actor(p_persona text) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid; u uuid := auth.uid();
begin
 if u is null or not exists(select 1 from auth.users where id=u) then raise exception 'Sign in again.' using errcode='28000'; end if;
 if p_persona not in ('anonymous','public') or p_persona is null then raise exception 'Unknown persona.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 insert into lay_private.profiles(account_id,persona,alias,avatar)
 select u,k,'lay.'||substr(replace(gen_random_uuid()::text,'-',''),1,16),case when k='public' then 'leaf' else 'moon' end
 from unnest(array['anonymous','public']) k on conflict(account_id,persona) do nothing;
 select id into a from lay_private.profiles where account_id=u and persona=p_persona;
 return a;
end $$;

create function lay_private.blocked(p_target uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists (
  select 1 from lay_private.blocks b join lay_private.profiles target on target.id=b.target
  where (b.account_id=auth.uid() and target.account_id=(select account_id from lay_private.profiles where id=p_target))
     or (target.account_id=auth.uid() and b.account_id=(select account_id from lay_private.profiles where id=p_target))
 );
$$;
create function lay_private.visible_author(p_actor uuid,p_author uuid) returns boolean language sql stable security definer set search_path='' as $$
 select not lay_private.blocked(p_author) and not exists(select 1 from lay_private.mutes where profile_id=p_actor and target=p_author);
$$;

create function public.lay_snapshot(p_persona text default 'anonymous') returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid := lay_private.actor(p_persona); spaces jsonb := '{}'::jsonb; p record; feed jsonb; chats jsonb;
begin
 select coalesce(jsonb_agg(x.payload order by x.created_at desc),'[]') into feed from (
  select po.created_at,jsonb_build_object('id',po.id,'alias',pr.alias,'avatar',pr.avatar,'community',po.community,'title',po.title,'body',po.body,
   'createdAt',floor(extract(epoch from po.created_at)*1000),'mine',po.author=a,
   'votes',(select count(*) from lay_private.marks where post_id=po.id and kind='vote' and profile_id<>a),
   'replies',coalesce((select jsonb_agg(r.payload order by r.created_at) from (
    select re.created_at,jsonb_build_object('id',re.id,'alias',rp.alias,'avatar',rp.avatar,'body',re.body,'parentId',re.parent_id,
     'createdAt',floor(extract(epoch from re.created_at)*1000),'mine',re.author=a) payload
    from lay_private.replies re join lay_private.profiles rp on rp.id=re.author where re.post_id=po.id and lay_private.visible_author(a,re.author)
    and (re.parent_id is null or exists(select 1 from lay_private.replies parent where parent.id=re.parent_id and lay_private.visible_author(a,parent.author)))
    order by re.created_at limit 100
   ) r),'[]')) payload
  from lay_private.posts po join lay_private.profiles pr on pr.id=po.author
  where po.deleted_at is null and lay_private.visible_author(a,po.author) order by po.created_at desc limit 100
 ) x;
 select coalesce(jsonb_agg(x.payload order by x.created_at desc),'[]') into chats from (
  select cv.created_at,jsonb_build_object('id',cv.id,'alias',peer.alias,'avatar',peer.avatar,'intro',cv.intro,
   'status',case when cv.status='request' and cv.sender=a then 'outgoing' else cv.status end,'unread',false,
   'messages',coalesce((select jsonb_agg(ms.payload order by ms.created_at) from (
    select msg.created_at,jsonb_build_object('id',msg.id,'body',msg.body,'mine',msg.author=a,
     'createdAt',floor(extract(epoch from msg.created_at)*1000),'status','sent') payload
    from lay_private.messages msg where msg.chat_id=cv.id order by msg.created_at desc limit 100
   ) ms),'[]')) payload
  from lay_private.conversations cv join lay_private.profiles peer on peer.id=case when cv.sender=a then cv.recipient else cv.sender end
  where a in (cv.sender,cv.recipient) and cv.status<>'declined' and not lay_private.blocked(peer.id)
   and not exists(select 1 from lay_private.hidden_chats where profile_id=a and chat_id=cv.id)
  order by cv.created_at desc limit 50
 ) x;
 for p in select * from lay_private.profiles where account_id=auth.uid() loop
  spaces := spaces || jsonb_build_object(p.persona,jsonb_build_object(
   'profile',jsonb_build_object('alias',p.alias,'bio',p.bio,'avatar',p.avatar),
   'visibility',jsonb_build_object('area',false,'listening',false),'sharedSong',null,
   'posts',case when p.id=a then feed else '[]'::jsonb end,'chats',case when p.id=a then chats else '[]'::jsonb end,
   'saved',coalesce((select jsonb_agg(post_id) from lay_private.marks where profile_id=p.id and kind='save'),'[]'),
   'votes',coalesce((select jsonb_agg(post_id) from lay_private.marks where profile_id=p.id and kind='vote'),'[]'),
   'joined',coalesce((select jsonb_agg(community) from lay_private.memberships where profile_id=p.id),'[]'),
   'muted',coalesce((select jsonb_agg(t.alias) from lay_private.mutes mu join lay_private.profiles t on t.id=mu.target where mu.profile_id=p.id),'[]')
  ));
 end loop;
 return jsonb_build_object('active',p_persona,'spaces',spaces,'live',true,'sequence',0,'recentActions','[]'::jsonb,'reports','[]'::jsonb,
  'blocked',coalesce((select jsonb_agg(t.alias) from lay_private.blocks b join lay_private.profiles t on t.id=b.target where b.account_id=auth.uid()),'[]'));
end $$;

create function public.lay_command(p_persona text,p_action jsonb,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid := lay_private.actor(p_persona); u uuid:=auth.uid(); op text:=p_action->>'type';
v_target uuid; po lay_private.posts; cv lay_private.conversations; num integer; rid uuid; text_body text:=btrim(p_action->>'body');
begin
 if p_request is null or p_action is null or length(p_action::text)>6000 then raise exception 'Invalid request.'; end if;
 if exists(select 1 from lay_private.requests where account_id=u and request_id=p_request) then return public.lay_snapshot(p_persona); end if;
 delete from lay_private.requests where account_id=u and created_at<now()-interval '1 day';
 insert into lay_private.rate_windows(account_id,count) values(u,1) on conflict(account_id) do update set
  count=case when lay_private.rate_windows.window_start<now()-interval '1 minute' then 1 else lay_private.rate_windows.count+1 end,
  window_start=case when lay_private.rate_windows.window_start<now()-interval '1 minute' then now() else lay_private.rate_windows.window_start end returning count into num;
 if num>30 then raise exception 'Too many actions. Wait a minute.' using errcode='P0001'; end if;
 if p_action ? 'alias' and op<>'profile' then
  select id into v_target from lay_private.profiles where alias=lower(btrim(p_action->>'alias'));
  if v_target is null or exists(select 1 from lay_private.profiles where id=v_target and account_id=u) then raise exception 'That profile is unavailable.'; end if;
 end if;
 if p_action ? 'postId' then
  select * into po from lay_private.posts where id=(p_action->>'postId')::uuid and deleted_at is null;
  if po.id is null or not lay_private.visible_author(a,po.author) then raise exception 'That thread is unavailable.'; end if;
 end if;
 if p_action ? 'chatId' then
  select * into cv from lay_private.conversations where id=(p_action->>'chatId')::uuid and a in(sender,recipient) and status<>'declined';
  if cv.id is null or lay_private.blocked(case when cv.sender=a then cv.recipient else cv.sender end) then raise exception 'That chat is unavailable.'; end if;
 end if;
 case op
 when 'profile' then
  update lay_private.profiles set alias=lower(btrim(p_action->>'alias')),bio=btrim(p_action->>'bio'),avatar=p_action->>'avatar' where id=a;
 when 'post' then
  if (select count(*) from lay_private.posts where author=a and deleted_at is null)>=500 then raise exception 'Post limit reached.'; end if;
  insert into lay_private.posts(author,community,title,body) values(a,p_action->>'community',btrim(p_action->>'title'),text_body);
 when 'reply' then
  if po.id is null then raise exception 'Thread required.'; end if;
  if (select count(*) from lay_private.replies where post_id=po.id)>=100 then raise exception 'Reply limit reached.'; end if;
  rid:=(p_action->>'parentId')::uuid;
  if rid is not null and not exists(select 1 from lay_private.replies where id=rid and post_id=po.id and parent_id is null and lay_private.visible_author(a,author)) then raise exception 'Parent reply unavailable.'; end if;
  insert into lay_private.replies(post_id,author,body,parent_id) values(po.id,a,text_body,rid);
 when 'vote','save' then
  if po.id is null then raise exception 'Thread required.'; end if;
  delete from lay_private.marks where profile_id=a and post_id=po.id and kind=op;
  if not found then insert into lay_private.marks values(a,po.id,op); end if;
 when 'delete-post' then
  if po.author is distinct from a then raise exception 'Only this persona can remove its own post.'; end if;
  update lay_private.posts set deleted_at=now() where id=po.id;
 when 'join' then
  delete from lay_private.memberships where profile_id=a and community=p_action->>'community';
  if not found then insert into lay_private.memberships values(a,p_action->>'community'); end if;
 when 'mute' then insert into lay_private.mutes values(a,v_target) on conflict do nothing;
 when 'unmute' then delete from lay_private.mutes mu where mu.profile_id=a and mu.target=v_target;
 when 'block','report' then
  insert into lay_private.blocks values(u,v_target) on conflict do nothing;
  if op='report' then insert into lay_private.reports(reporter,target,reason) values(u,v_target,p_action->>'reason'); end if;
 when 'unblock' then delete from lay_private.blocks b where b.account_id=u and b.target=v_target;
 when 'request-chat' then
  if v_target is null or lay_private.blocked(v_target) then raise exception 'That profile is unavailable.'; end if;
  insert into lay_private.conversations(sender,recipient,intro) values(a,v_target,btrim(p_action->>'intro'));
 when 'accept' then
  if cv.recipient is distinct from a or cv.status<>'request' then raise exception 'Only the recipient can accept.'; end if;
  update lay_private.conversations set status='accepted' where id=cv.id;
 when 'decline' then
  if cv.id is null then raise exception 'Chat required.'; end if;
  update lay_private.conversations set status='declined' where id=cv.id;
 when 'delete-chat' then
  if cv.id is null then raise exception 'Chat required.'; end if;
  insert into lay_private.hidden_chats values(a,cv.id) on conflict do nothing;
 when 'message' then
  if cv.id is null or cv.status<>'accepted' then raise exception 'Wait until this request is accepted.'; end if;
  if (select count(*) from lay_private.messages where chat_id=cv.id)>=2000 then raise exception 'Conversation limit reached.'; end if;
  insert into lay_private.messages(chat_id,author,body) values(cv.id,a,text_body);
 when 'read' then null;
 else raise exception 'Unsupported action.';
 end case;
 insert into lay_private.requests(account_id,request_id) values(u,p_request);
 return public.lay_snapshot(p_persona);
exception when unique_violation then raise exception 'That alias or conversation already exists.';
 when check_violation or not_null_violation or invalid_text_representation then raise exception 'Check the submitted fields.';
end $$;

-- Owner-only full export. It deliberately excludes the other persona and others' message bodies.
create function public.lay_export(p_persona text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=lay_private.actor(p_persona); result jsonb;
begin
 select jsonb_build_object('format','lay-persona-v1','profile',jsonb_build_object('alias',alias,'bio',bio,'avatar',avatar),
  'posts',coalesce((select jsonb_agg(jsonb_build_object('title',title,'body',body,'community',community,'createdAt',created_at)) from lay_private.posts where author=a),'[]'),
  'replies',coalesce((select jsonb_agg(jsonb_build_object('body',body,'createdAt',created_at)) from lay_private.replies where author=a),'[]'),
  'ownMessages',coalesce((select jsonb_agg(jsonb_build_object('body',body,'createdAt',created_at)) from lay_private.messages where author=a),'[]')) into result
 from lay_private.profiles where id=a;
 return result;
end $$;
create function public.lay_delete_account() returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from auth.users where id=auth.uid() and last_sign_in_at>now()-interval '5 minutes') then
  raise exception 'Sign in again immediately before deleting your account.';
 end if;
 -- Reauthentication must belong to THIS JWT, not a newer login on another device.
 if not exists(select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) method
  where method->>'method'='password' and to_timestamp((method->>'timestamp')::double precision)>now()-interval '5 minutes') then
  raise exception 'Sign in again immediately before deleting your account.';
 end if;
 delete from auth.users where id=auth.uid();
end $$;

revoke all on all functions in schema lay_private from public,anon,authenticated;
revoke all on function public.lay_snapshot(text), public.lay_command(text,jsonb,uuid),public.lay_export(text),public.lay_delete_account() from public,anon;
grant execute on function public.lay_snapshot(text), public.lay_command(text,jsonb,uuid),public.lay_export(text),public.lay_delete_account() to authenticated;
commit;
