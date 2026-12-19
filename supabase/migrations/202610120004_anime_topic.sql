-- Add a visible Anime & manga topic; retain retired topic records. No new access grants.
begin;
alter table lay_private.posts drop constraint posts_community_check;
alter table lay_private.posts add constraint posts_community_check check(community in ('after hours','everyday life','small discoveries','creative corner','on repeat','screen time','politics','internet culture','gaming','anime & manga'));
alter table lay_private.memberships drop constraint memberships_community_check;
alter table lay_private.memberships add constraint memberships_community_check check(community in ('after hours','everyday life','small discoveries','creative corner','on repeat','screen time','politics','internet culture','gaming','anime & manga'));
do $$
declare definition text;
begin
 select pg_get_functiondef('public.lay_snapshot(text)'::regprocedure) into definition;
 if position('''catalogVersion'',3' in definition)>0 then raise exception 'Anime catalogue already applied'; end if;
 if position('jsonb_build_object(''identityVersion'',3)' in definition)=0 then raise exception 'Identity v3 required'; end if;
 definition:=replace(definition,'jsonb_build_object(''identityVersion'',3)','jsonb_build_object(''identityVersion'',3,''catalogVersion'',3)');
 execute definition;
end $$;
commit;
