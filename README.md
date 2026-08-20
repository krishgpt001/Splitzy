# FlatSplit

A private expense-splitter for your flat. Create a group once, get a permanent
join code, and only people with that code can see or touch your group's data.

## What it does

- **Create a group** → get a permanent code (e.g. `K7QX2M`). Share it with your flatmates.
- **Join with the code** → pick your name from the member list (or add yourself if you're new). No passwords — it's saved in your browser so it's remembered every time you open the site.
- **Add an expense** → total amount, who paid, who it's split between, and exactly how much each person owes (not just equal splits — type in custom amounts, like 1 milk pouch for you, 1 for someone else, Oreo for someone else).
- **Dashboard** → your net balance (positive = you're owed money, negative = you owe money) and everyone else's balance at a glance.
- **Expense manager** → full history, edit or delete any expense.
- **Export sheets** → download a clean `.xlsx` for any one person — just their expenses, their share, and their running balance. Nothing else.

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

## 3. Deploy to Vercel

1. Push this project to a **private** GitHub repo (it's your friend group's real expense data — keep it private).
2. Go to [vercel.com](https://vercel.com) → New Project → import that repo.
3. In the project's Environment Variables, add `DATABASE_URL` with the same connection string.
4. Deploy. Vercel runs `npm install` (which runs `prisma generate`) and `npm run build` automatically.
5. After the first deploy, run `npx prisma db push` once from your local machine (pointed at the same `DATABASE_URL`) to create the tables in the production database — or run it before deploying, since it's the same database either way.

Share the live URL with your flatmates. The group code is what actually gates access, not the URL.

## Security model (read this before you rely on it)

This app does **not** have individual passwords — anyone who has your group code can act as any member (add, edit, or delete expenses). That's intentional: it matches how a group of 6 trusted flatmates actually works, and it's what kept your old app's data changes traceable and simple.

What protects you:
- Group codes are random and not guessable, and there's no way to browse or list other groups.
- Nobody outside your flat will ever see or type your code.

What it does **not** protect against: a flatmate deliberately editing someone else's entry, or the code leaking to someone outside the flat. If that's a real concern, the natural upgrade path is adding a PIN per member — say if you want that added later.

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

For each person: `balance = (total they paid for) - (total of their own share across every expense they're part of)`. Positive means the group owes them; negative means they owe the group. This is the same number shown on the dashboard and used as the running total in each person's Excel export.
