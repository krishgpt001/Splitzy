# Splitzy

A private expense-splitter for your flat. Create a group once, get a permanent
join code, and only people with that code can see or touch your group's data.

## What it does

- **Create a group** → get a permanent code (e.g. `K7QX2M`). Share it with your flatmates.
- **Join with the code** → pick your name from the member list (or add yourself if you're new). No passwords — it's saved in your browser so it's remembered every time you open the site.
- **Add an expense** → total amount, who paid, who it's split between, and exactly how much each person owes (not just equal splits — type in custom amounts, like 1 milk pouch for you, 1 for someone else, Oreo for someone else).
- **Dashboard** → your net balance (positive = you're owed money, negative = you owe money) and everyone else's balance at a glance.
- **Expense manager** → full history, edit or delete any expense.
- **Export sheets** → download a clean `.xlsx` for any one person — just their expenses, their share, and their running balance. Nothing else.
- **Push notifications** → everyone else in the group gets a phone/browser notification the moment someone adds an expense — even if the site is closed.
- **Duty roster** → set up recurring chores (daily or weekly), assign yourself or let it randomly rotate (never the same person twice in a row when there's someone else available), check off when done, and automatically apply a penalty — split as credit to everyone else — if a duty's deadline passes unchecked.
- **UPI pay links & QR codes** → the dashboard shows the smallest possible set of payments to settle everyone up, with a one-tap "Pay via UPI" link (and a QR code) for whoever owes money.
- **Activity log** → every add/edit/delete, duty assignment, and auto-applied penalty is logged with who did it and when — so "wait, who changed this to ₹500?" always has an answer.
- **Works offline / installs like an app** → the app shell loads instantly even on bad wifi, and you can add it to your home screen.

## Tech stack

Next.js 15 (App Router) + TypeScript + Tailwind CSS + Prisma + PostgreSQL.
No auth library needed — the group code itself is the access gate (see "Security model" below).

## 1. Set up the database (free)

1. Go to [neon.tech](https://neon.tech) (or [supabase.com](https://supabase.com)) and create a free project.
2. Copy the **pooled connection string** it gives you — it looks like:
   `postgresql://user:password@host/dbname?sslmode=require`

## 2. Run it locally

```bash
npm install
cp .env.example .env
# paste your DATABASE_URL into .env

npx prisma db push     # creates the tables in your database
npm run dev
```

Open http://localhost:3000.

## 2b. Turn on push notifications (optional)

```bash
npx web-push generate-vapid-keys
```

This prints a Public Key and a Private Key. Put them in `.env`:

```
NEXT_PUBLIC_VAPID_PUBLIC_KEY="the public key"
VAPID_PRIVATE_KEY="the private key"
VAPID_SUBJECT="mailto:you@example.com"
```

Each person taps **"Turn on notifications"** in the app header (once, per device) to opt in. After that, whenever anyone adds an expense, everyone else gets a push notification — even with the site closed — showing what was added and by whom, unless they were the one who added it.

Two real-world things to know:
- **iOS (iPhone) only supports this if the site is added to the Home Screen first** (Share → Add to Home Screen), then opened from that icon. This is an Apple/Safari limitation, not something this app can work around. Android and desktop browsers support it directly, no install needed.
- If notifications aren't set up (no VAPID keys in `.env`), the app just quietly skips sending them — nothing breaks.

## 3. Deploy to Vercel

1. Push this project to a **private** GitHub repo (it's your friend group's real expense data — keep it private).
2. Go to [vercel.com](https://vercel.com) → New Project → import that repo.
3. In the project's Environment Variables, add `DATABASE_URL` with the same connection string (and the three `VAPID_*` variables from step 2b, if you set up notifications).
4. Deploy. Vercel runs `npm install` (which runs `prisma generate`) and `npm run build` automatically.
5. After the first deploy, run `npx prisma db push` once from your local machine (pointed at the same `DATABASE_URL`) to create the tables in the production database — or run it before deploying, since it's the same database either way.

Share the live URL with your flatmates. The group code is what actually gates access, not the URL.

## Security model (read this before you rely on it)

This app does **not** have individual passwords — anyone who has your group code can act as any member (add, edit, or delete expenses). That's intentional: it matches how a group of 6 trusted flatmates actually works, and it's what kept your old app's data changes traceable and simple.

What protects you:
- Group codes are random and not guessable, and there's no way to browse or list other groups.
- Nobody outside your flat will ever see or type your code.

What it does **not** protect against: a flatmate deliberately editing someone else's entry, or the code leaking to someone outside the flat. If that's a real concern, the natural upgrade path is adding a PIN per member — say if you want that added later.

## Changing the app name or icon

`public/manifest.json` (name, colors) and `app/layout.tsx` (browser tab title, iOS home-screen label) control what everyone sees — they're part of the deployed site, so one change + redeploy updates it for the whole flat, nobody needs to do anything on their end except add the shortcut (or remove and re-add it if they already had it before your update, since phones cache the icon at the moment it's added).

The icon files are `public/icon-192.png`, `public/icon-512.png` (used by Android/manifest), and `public/icon-180.png` (used by iOS specifically). Replace them with your own square PNGs at the same filenames and sizes to change the icon.

## Project structure

```
app/
  page.tsx                     — landing (create/join)
  group/[code]/page.tsx        — loads on every visit; shows identity picker or the app
  api/groups/                  — all backend routes
components/                    — all UI (forms, tabs, export, etc.)
lib/                           — Prisma client, balance math, session storage, API helpers
prisma/schema.prisma           — the 4 database tables
```

## Notes on the balance math

For each person: `balance = (total they paid for) - (total of their own share across every expense they're part of) + (net effect of duty penalties)`. Positive means the group owes them; negative means they owe the group. This is the same number shown on the dashboard and used as the running total in each person's Excel export.

## Notes on the duty roster

- A duty's "period" is either a calendar day or a Monday–Sunday week, based on server time (not each person's local timezone — fine for a flat in one city, worth knowing if you're ever spread across time zones).
- Penalties are checked and applied automatically every time anyone opens the group — there's no background job running on a timer. If nobody opens the app for a few days, overdue penalties from that gap all get applied the next time someone does.
- "Randomly assign" avoids picking whoever did that duty last period, as long as there's at least one other person available to take it.
- Anyone in the group can check off anyone else's duty as done, mark a penalty, etc. — same trust model as the rest of the app (see "Security model" above).

## Notes on UPI payments

- Each person adds their own UPI ID (e.g. `yourname@okhdfcbank`) from the Dashboard tab — nobody else can set it for them, since only they know it.
- The "Settle up" section uses a debt-simplification algorithm: instead of 6 people paying each other small amounts in every direction, it works out the smallest number of payments that clears every balance to zero.
- Tapping "Pay via UPI" opens `upi://pay?...` — this only works on a phone with a UPI app installed (GPay, PhonePe, Paytm, etc.), and only from that phone's own browser. It won't do anything useful on a laptop; use the QR code there instead, or just note the amount.
- This app never handles money directly — it only builds a pre-filled UPI link. The actual payment happens entirely inside the person's own UPI app.

## Notes on the activity log

Every expense add/edit/delete, duty creation/assignment/checkbox toggle, and system-applied penalty gets a one-line log entry with who did it (or "System" for automatic penalties) and when. It's meant to resolve disputes, not as a full audit trail — it doesn't capture every field of every change, just enough to answer "who did this."
