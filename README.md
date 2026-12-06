# PullUp

A light, phone-first web app showing what's on tonight in Kampala. Bars post whether they're open, plus happy hours, deals and events (with flyers). Customers browse without an account, and sign in to comment.

## What's in it

- **Tonight feed**: approved Kampala bars, open ones first, with filters (Open now, Happy hour, Events, Deals).
- **Bar page**: open status ("Not updated today" if the owner hasn't set it since 6 AM), Directions / WhatsApp / Call, today's posts and usual hours.
- **Flyers and comments**: the full flyer, and one-level comment threads. The bar's replies carry a **BAR** badge. Anyone can report a comment, owners can hide comments on their own posts, and authors can delete their own.
- **Sign in**: Google, or a 6-digit code sent by email. No passwords. A name is required before commenting.
- **Bar owners**: register with the owner's phone number, registered business address and URA TIN. These are private, visible only to the owner and admins. A bar stays hidden until an admin approves it. Once approved, owners get a one-tap Open/Closed toggle, today's views and taps, latest comments, posts with flyers (shrunk in the browser to about 150–250 KB), and "Repost today".
- **Admin** (`/admin`): approve, reject or suspend bars; see each bar's TIN, phone and a warning when a TIN is used by another bar; review reported comments.
- **Posts expire at 6 AM Kampala time**, so nothing goes stale.

Stack: Next.js 15 (App Router) + Tailwind, with Supabase for the database, auth and image storage. Access is enforced in the database with row-level security (`supabase/migrations`).

## Run it locally

Needs Node 20+ and Docker.

```bash
npm install
npm run db:start      # local Supabase (database, auth, storage, test inbox)
npm run db:reset      # apply migrations
npm run seed          # made-up demo bars, posts, a flyer and comments
cp .env.example .env.local   # then set the URL and anon key printed by db:start
npm run dev           # http://127.0.0.1:3000
```

Sign-in codes for local accounts land in the test inbox at http://127.0.0.1:54324. Demo accounts: `admin@example.com` (admin), `mango@example.com` (approved bar owner), `newbar@example.com` (pending bar) and `brian@example.com` (customer).

## Go live

1. **Supabase**: create a project at supabase.com (pick the closest region). Then run:
   `npx supabase link --project-ref <ref>` and `npx supabase db push`
2. **Email codes**: in Authentication → Email Templates, edit **Magic Link** and **Confirm signup** so they include `{{ .Token }}` (copy `supabase/templates/magic_link.html`). Set the code expiry to 600 seconds.
3. **Email sending**: Supabase's built-in email only sends a few messages an hour. Before launch, connect your own SMTP provider in Authentication → SMTP (for example Resend or Brevo, both of which have free tiers).
4. **Google sign-in**: in Google Cloud Console, create an OAuth client (type: Web) with the redirect URL `https://<ref>.supabase.co/auth/v1/callback`. Paste the client ID and secret into Supabase under Authentication → Providers → Google.
5. **URLs**: in Authentication → URL Configuration, set the Site URL to your domain and add `https://your-domain/auth/callback` as a redirect URL.
6. **Hosting**: import the repository on Vercel and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `NEXT_PUBLIC_GOOGLE_ENABLED=true`.
7. **Make yourself admin**: sign in once, then run this in the Supabase SQL editor:
   `update profiles set is_admin = true where id = (select id from auth.users where email = 'you@gmail.com');`

Never run `npm run seed` against the live project (the script refuses to).
