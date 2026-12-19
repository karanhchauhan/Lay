-- Additive catalogue update. Existing records, RLS and RPC permissions are unchanged.
begin;
alter table lay_private.profiles drop constraint profiles_avatar_check;
alter table lay_private.profiles add constraint profiles_avatar_check check(avatar in ('moon','leaf','star','cat','bunny','bear','frog','ghost','cloud','fox','panda','sun'));
alter table lay_private.posts drop constraint posts_community_check;
alter table lay_private.posts add constraint posts_community_check check(community in ('after hours','everyday life','small discoveries','creative corner','on repeat','screen time','politics','internet culture','gaming'));
alter table lay_private.memberships drop constraint memberships_community_check;
alter table lay_private.memberships add constraint memberships_community_check check(community in ('after hours','everyday life','small discoveries','creative corner','on repeat','screen time','politics','internet culture','gaming'));
-- Static client capabilities through the existing owner-only snapshot.
-- No new endpoint, grant, table, identity relationship or location storage.
do $$
declare definition text;
begin
 select pg_get_functiondef('public.lay_snapshot(text)'::regprocedure) into definition;
 if position('''catalogVersion''' in definition)>0 then raise exception 'Catalog migration already applied'; end if;
 if position('''live'',true' in definition)=0 then raise exception 'Unexpected snapshot definition'; end if;
 definition:=replace(definition,'''live'',true','''live'',true,''catalogVersion'',2');
 execute definition;
end $$;
commit;
