-- ALSTORE virtual office scheduled monitor.
select cron.schedule(
  'office-health-sweep',
  '*/5 * * * *',
  $job$
  select net.http_post(
    url := 'https://oktbpyuyveqegukfeydy.supabase.co/functions/v1/office-monitor',
    headers := jsonb_build_object(
      'Content-Type','application/json',
      'x-office-monitor-secret',(select value #>> '{}' from public.ai_config where key='webhook_secret')
    ),
    body := '{"action":"sweep"}'::jsonb,
    timeout_milliseconds := 15000
  );
  $job$
);
select cron.schedule(
  'office-daily-report',
  '1 1 * * *',
  $job$
  select net.http_post(
    url := 'https://oktbpyuyveqegukfeydy.supabase.co/functions/v1/office-monitor',
    headers := jsonb_build_object(
      'Content-Type','application/json',
      'x-office-monitor-secret',(select value #>> '{}' from public.ai_config where key='webhook_secret')
    ),
    body := '{"action":"daily_report"}'::jsonb,
    timeout_milliseconds := 20000
  );
  $job$
);