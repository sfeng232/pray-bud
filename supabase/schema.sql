-- PrayBud database. Run this once in Supabase → SQL Editor → New query.
-- The app talks to these tables only from its server, with the service-role key.
-- Row-level security is on with no policies, so the public anon key can read nothing.

create table if not exists people (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  relationship text not null default '',
  days smallint[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists requests (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references people(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 2000),
  created_at timestamptz not null default now(),
  answered_at date,
  answer_note text,
  scripture jsonb
);
create index if not exists requests_person_idx on requests(person_id);

create table if not exists prayer_log (
  person_id uuid not null references people(id) on delete cascade,
  date date not null,
  primary key (person_id, date)
);

create table if not exists settings (
  id int primary key check (id = 1),
  remind_time text not null default '07:30',
  timezone text not null default 'America/Toronto',
  minutes int not null default 10,
  calendar_token text not null,
  last_reminder_date date
);

create table if not exists push_subscriptions (
  endpoint text primary key,
  subscription jsonb not null,
  created_at timestamptz not null default now()
);

alter table people enable row level security;
alter table requests enable row level security;
alter table prayer_log enable row level security;
alter table settings enable row level security;
alter table push_subscriptions enable row level security;

-- Only the server's service-role key may use these tables through the Data API.
-- (Works whether or not "Grant API access to new tables automatically" was ticked.)
grant usage on schema public to service_role;
grant select, insert, update, delete on people, requests, prayer_log, settings, push_subscriptions to service_role;
revoke all on people, requests, prayer_log, settings, push_subscriptions from anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- Reminder scheduler (run AFTER the app is deployed).
-- 1. Database → Extensions: enable pg_cron and pg_net.
-- 2. Replace YOUR-APP-URL and YOUR-CRON-SECRET below, then run this block.
--    It calls the app every 5 minutes; the app sends the push once your reminder time arrives.
-- ─────────────────────────────────────────────────────────────────────────────
-- select cron.schedule(
--   'praybud-remind',
--   '*/5 * * * *',
--   $$ select net.http_post(
--        url := 'https://YOUR-APP-URL/api/cron/remind',
--        headers := jsonb_build_object('Authorization', 'Bearer YOUR-CRON-SECRET', 'Content-Type', 'application/json'),
--        body := '{}'::jsonb
--      ) $$
-- );
-- To stop it later:  select cron.unschedule('praybud-remind');
