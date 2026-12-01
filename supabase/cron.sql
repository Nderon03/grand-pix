-- Run ONCE in the Supabase SQL editor, after deploying the function (npm run functions:deploy).
--
-- 1) Store a server key in the encrypted Vault: the legacy service_role key (eyJ…, Project Settings →
--    API Keys → Legacy API keys) or a newer secret key (sb_secret_…) — either works. Replace the placeholder, run this line once, then delete it from the editor.
select vault.create_secret('PASTE_SERVICE_ROLE_KEY_HERE', 'grand_pix_service_key');

--    Sharing the BOOKED IT project? Skip the line above and copy BOOKED IT's key instead (no pasting):
--      select vault.create_secret((select decrypted_secret from vault.decrypted_secrets where name = 'booked_it_service_key'), 'grand_pix_service_key');

-- 2) Your project URL (Project Settings → API). Replace <PROJECT_REF>.
select vault.create_secret('https://<PROJECT_REF>.supabase.co', 'grand_pix_url');

-- 3) Run the Autopilot every 15 minutes.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobname) from cron.job where jobname = 'grand-pix-autopilot';

select cron.schedule(
  'grand-pix-autopilot',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'grand_pix_url') || '/functions/v1/grand-pix-autopilot',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'grand_pix_service_key')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);

-- Check it's running:  select * from cron.job_run_details order by start_time desc limit 5;
-- And what it did:     select ran_at, ok, log from autopilot_runs order by ran_at desc limit 5;
