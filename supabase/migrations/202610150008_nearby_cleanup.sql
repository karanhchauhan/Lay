-- Apply once after 007. Uses Supabase's supported pg_cron extension.
-- Presence expires logically after two minutes; physical erasure is within the
-- next successful one-minute cleanup run. Only this job's old logs are pruned.
begin;
create extension if not exists pg_cron with schema pg_catalog;
do $$ begin
 if exists(select 1 from cron.job where jobname='lay-nearby-expiry') then
  raise exception 'lay-nearby-expiry already exists; inspect it instead of replacing it.';
 end if;
end $$;
select cron.schedule('lay-nearby-expiry','* * * * *',
 $job$select public.lay_nearby_prune();
 delete from cron.job_run_details where jobid=(select jobid from cron.job where jobname='lay-nearby-expiry') and end_time<now()-interval '7 days';$job$);
commit;
