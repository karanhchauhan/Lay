-- Read-only metadata checks. No accounts, coordinates or messages are selected.
select 'presence table protected' as check_name,
 (select relrowsecurity from pg_class where oid='lay_private.nearby_presence'::regclass)
 and not has_table_privilege('anon','lay_private.nearby_presence','SELECT,INSERT,UPDATE,DELETE')
 and not has_table_privilege('authenticated','lay_private.nearby_presence','SELECT,INSERT,UPDATE,DELETE') as passed
union all select 'cooldown table protected',
 (select relrowsecurity from pg_class where oid='lay_private.nearby_publish_limits'::regclass)
 and not has_table_privilege('anon','lay_private.nearby_publish_limits','SELECT,INSERT,UPDATE,DELETE')
 and not has_table_privilege('authenticated','lay_private.nearby_publish_limits','SELECT,INSERT,UPDATE,DELETE')
union all select 'nearby RPC authenticated only',
 has_function_privilege('authenticated','public.lay_nearby_presence(text,text)','EXECUTE')
 and not has_function_privilege('anon','public.lay_nearby_presence(text,text)','EXECUTE')
union all select 'cleanup server only',
 has_function_privilege('service_role','public.lay_nearby_prune()','EXECUTE')
 and not has_function_privilege('anon','public.lay_nearby_prune()','EXECUTE')
 and not has_function_privilege('authenticated','public.lay_nearby_prune()','EXECUTE')
union all select 'one-minute cleanup scheduled',
 exists(select 1 from cron.job where jobname='lay-nearby-expiry' and active and schedule='* * * * *' and command like '%public.lay_nearby_prune()%')
union all select 'cleanup ran successfully',
 coalesce((select d.status='succeeded' from cron.job_run_details d join cron.job j using(jobid)
 where j.jobname='lay-nearby-expiry' order by d.start_time desc limit 1),false);
