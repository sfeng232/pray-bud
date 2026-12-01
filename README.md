# PrayBud

A personal prayer list that works on your phone and computer. Write down the people you pray for and what they've asked, spread them across the week, and get scripture, a quote from a Gospel Coalition writer and a short prayer for each request. A daily notification and a calendar feed remind you to pray.

Built with Next.js 16 (App Router), Supabase (Postgres), the Claude API and Web Push. Deploys to Vercel.

## What it does

- **Pray:** the week ribbon shows who's on each day. Today's people come with their open requests, two ESV passages, a quote and a prayer. Tap **Mark prayed** to keep a record.
- **People & requests:** add people, choose their days (or let PrayBud pick the least busy day), add requests, and mark them answered with a note. Answered prayers are kept for each person.
- **Scripture:** when you add a request, Claude (`claude-opus-5-5`) picks verses and a quote that fit it. It's told to include a quote only if it's confident the quote is verbatim and correctly attributed. Without an API key, PrayBud uses a built-in library of verses and checked quotes, matched by topic.
- **Reminders:**
  - **Push notification** at your prayer time, naming today's people. On iPhone this needs iOS 16.4+ and PrayBud added to the home screen.
  - **Calendar feed:** a private `.ics` address you subscribe to in Google, Apple or Outlook calendar. Each person becomes a weekly event with an alert, their requests and a verse. It stays up to date as you edit.

It's a single-user app: one password (`APP_PASSWORD`) protects everything.

## Run it locally

```bash
npm install
npm run vapid             # prints keys and secrets; paste them into .env.local
cp .env.example .env.local  # then fill in APP_PASSWORD and the printed values
npm run dev
```

Open http://localhost:3000. Without Supabase settings, data is saved to `.data/db.json`. To try it on your phone, open `http://<your-computer's-ip>:3000` on the same Wi-Fi. Notifications need https, so they only work once deployed.

Checks: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

## Deploy (about 15 minutes)

### 1. Supabase (database)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New query**, paste [`supabase/schema.sql`](supabase/schema.sql), and click **Run**. Ignore the commented-out scheduler block at the bottom for now.
3. Under **Project Settings → API**, copy the **Project URL** and the **service_role** (or `sb_secret_…`) key.

### 2. Anthropic API key (scripture search)

Create a key at [platform.claude.com](https://platform.claude.com) → API keys. Each search is one short request.

### 3. Vercel (hosting)

1. Push this folder to a GitHub repository.
2. In [Vercel](https://vercel.com), click **Add New → Project** and import the repository. The defaults are correct.
3. Under **Environment Variables**, add everything from `.env.example`:

   | Variable | Value |
   | --- | --- |
   | `APP_PASSWORD` | the password you'll sign in with |
   | `SESSION_SECRET`, `CRON_SECRET`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | from `npm run vapid` |
   | `VAPID_SUBJECT` | `mailto:` plus your email |
   | `ANTHROPIC_API_KEY` | from step 2 |
   | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | from step 1 |

4. Click **Deploy** and note the URL, e.g. `https://praybud.vercel.app`.

### 4. Turn on the daily reminder scheduler

Push notifications are sent by `/api/cron/remind`, which needs to be called every few minutes. Supabase can do this for free:

1. In Supabase, open **Database → Extensions** and enable **pg_cron** and **pg_net**.
2. In the SQL Editor, run the scheduler block from the bottom of `schema.sql` with the `--` removed, `YOUR-APP-URL` replaced by your Vercel domain and `YOUR-CRON-SECRET` replaced by your `CRON_SECRET`.

The calendar feed doesn't need this step.

### 5. On your phone

1. Open your Vercel URL and sign in.
2. **iPhone:** Share → **Add to Home Screen**, then open PrayBud from the home screen. **Android:** Chrome menu → **Install app**.
3. Go to **Reminders**: set your prayer time, tap **Use [your timezone]** if it's shown, then **Turn on notifications on this device** and **Send a test**.
4. Optionally tap **Add to Google Calendar** or **Apple / Outlook calendar** as a backup.

Do steps 3–4 on each device you want reminders on.

## How it fits together

```
src/app/page.tsx            signed-in check, then the client app
src/components/              App (week ribbon + tabs), PrayView, PeopleView, RemindersView
src/app/api/                 JSON routes: people, requests, scripture, prayed, settings, push, cron, calendar
src/lib/store/               Store interface: Supabase in production, JSON file locally
src/lib/scripture.ts         Claude call with a structured-output schema
src/lib/library.ts           built-in verses and quotes (fallback)
src/lib/ics.ts               calendar feed
src/lib/dates.ts             timezone-aware reminder timing
public/sw.js                 service worker that shows notifications
supabase/schema.sql          tables and scheduler
```

**Security:**
- The database is only reached from the server, using the service-role key. Row-level security is on with no policies, so the public anon key can't read anything.
- The login cookie is an HMAC tied to `APP_PASSWORD`, so changing the password signs out every device.
- The calendar feed is protected only by the secret in its address. Use **Make a new address** if it ever leaks.

Scripture quotations are from the ESV® Bible, © 2001 by Crossway.
