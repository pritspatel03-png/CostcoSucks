# costosucks

Household bill splitting: scan a receipt, tap who had each item, settle up.
Phone-first website (Add to Home Screen), Midnight Blue with a Clean White toggle.

Next.js, Supabase (database, sign-in, photo storage), Gemini (reads receipts), any SMTP (email), Vercel.

## Deploy (about 15 minutes, no card)

### 1. Supabase
1. Create a free project at supabase.com.
2. SQL Editor: paste all of `supabase/migrations/0001_init.sql` and run it once. Then do the same with `supabase/migrations/0002_purchase_time.sql`, and `0003_push.sql` for phone notifications.
3. Authentication -> Sign In / Providers: **turn off "Allow new users to sign up"**. People join by invite only.
4. Authentication -> Users -> Add user: your email and a password, with "Auto confirm".
5. SQL Editor, to make yourself the one platform admin:
   ```sql
   update profiles set platform_role = 'admin', name = 'Your name' where email = 'you@example.com';
   ```
6. Project Settings -> API: copy the URL, the anon (publishable) key and the service role (secret) key.

### 2. Keys
- **Gemini:** aistudio.google.com -> Get API key. Use a project with no billing attached, so it can't charge you.
  On the free tier Google may use what you send (receipt photos) to improve its products.
- **Email:** a Gmail address with 2-step verification, then myaccount.google.com/apppasswords.
  Without this, invites still work: the admin gets a link on screen to send by hand.

### 3. Vercel
1. Import this GitHub repo at vercel.com/new (framework: Next.js).
2. Add the variables from `.env.example` under Settings -> Environment Variables:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | service role key (never share) |
   | `NEXT_PUBLIC_SITE_URL` | the final address, e.g. `https://your-app.vercel.app` |
   | `GEMINI_API_KEY` | Gemini key |
   | `SMTP_USER`, `SMTP_PASS` | Gmail address and app password |
   | `CRON_SECRET` | any long random string |

3. Deploy. After changing a `NEXT_PUBLIC_` value, redeploy.
4. `vercel.json` runs a daily job: posts monthly bills, and emails weekly summaries on Mondays.

### 4. Domain (optional)
Add `costosucks.duckdns.org` under Vercel -> Domains, then set the IP Vercel shows in DuckDNS.
If verification fails, stay on the `*.vercel.app` address and keep `NEXT_PUBLIC_SITE_URL` pointing there.

## Check after deploying
- You land on /admin; an invited person lands in their group and can't open /admin.
- Scan a real receipt and compare every line.
- On your phone: Safari -> Share -> Add to Home Screen.

## Local development
```bash
npm install
cp .env.example .env.local   # fill it in (`npx supabase start` gives local Supabase values)
npm run dev
npm test                     # money math
```

## Where things are
`lib/calculations.ts` all money math (integer cents) · `lib/actions/` every write, each with its permission check ·
`supabase/migrations/` tables and row-level security · `app/` screens.

## Differences from the build kit
- The visual prototype wasn't in the kit; the design follows the written description.
- Invite and sign-in mail goes through SMTP. Supabase's built-in mail only reaches your own team's addresses, and Resend needs a domain you can verify.
- The admin sees every group's bills and can edit them (the kit kept members' spending private from the admin). Admin pages have a sidebar.
- One extra table, `expense_shares`, stores each person's final share including tax and tip.
- Item `taxable` is stored, but tax is shared across all items in proportion (the kit's V1 rule).
