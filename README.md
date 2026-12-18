# Exam Lab

Browser-based practical exam platform for Moodle courses. Students complete sequential tasks — spreadsheet (Univer), multiple choice, short answer, SQL, and HTML/CSS/JS — without Microsoft 365. Teachers create tests, monitor attempts, review submissions, and grade manually.

## Run locally (no Cursor premium / hosting required)

```bash
npm install
env -u DATABASE_URL npm run dev -- --port 3847
```

Open [http://127.0.0.1:3847](http://127.0.0.1:3847).

1. Click **First-time teacher setup** and create your own account (password ≥ 10 characters).
2. Keep “Create a sample multi-mode exam and roster” checked if you want a demo test.
3. From the teacher dashboard, copy the student link `/exam/<ACCESS_CODE>`.
4. In Moodle, add a **URL** activity pointing at that link (e.g. `http://your-school-server:3847/exam/AB12CD34`).

Local mode uses in-memory Postgres ([PGlite](https://pglite.dev/)) when `DATABASE_URL` is unset. Data resets when the process stops — fine for trials. For a lasting school install, set `DATABASE_URL` to Postgres and `TEACHER_SESSION_SECRET` to a long random string.

### Free Vercel + Supabase

The live site is this Next.js app. Vercel hosts the pages and the API routes. Supabase Postgres stores teachers, tests, and attempts, so data survives a refresh and a new deployment. Teacher sign-in stays in Exam Lab (username and password from setup). It does not use Supabase Auth.

1. Create a free project at [supabase.com](https://supabase.com). In **Connect**, copy the **Session pooler** URI (host `*.pooler.supabase.com`, port **5432**). Use that for Vercel and for TablePlus. The direct `db.*.supabase.co` host is often IPv6-only and will fail from a home network.
2. Put the URI in Vercel → Project → Settings → Environment Variables as `DATABASE_URL`. Also set `TEACHER_SESSION_SECRET` to a long random string. Add `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` if registration email should send.
3. Import the GitHub repo at [vercel.com](https://vercel.com). Framework preset is Next.js. Deploy. The build runs `npm run db:migrate` and creates the tables.
4. Open the Vercel URL → **Profesorska registracija**. The account is stored in Supabase, not in the browser.

TablePlus, same database: new PostgreSQL connection, SSL on, and the Session pooler fields from Supabase (host, port 5432, user `postgres.<project-ref>`, database `postgres`, password). After the first deploy you should see `teachers`, `tests`, `attempts`, and `schema_migrations`.

Locally against the same database:

```bash
# .env.local
# DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
# TEACHER_SESSION_SECRET=<same long random string>
npm run db:migrate
npm run dev
```

### Production self-host (school server / Docker)

```bash
export DATABASE_URL="postgres://..."
export TEACHER_SESSION_SECRET="$(openssl rand -hex 32)"
npm run build
npm run start -- --port 3847
```

Students and teachers use normal browser passwords — they do **not** need Cursor accounts.

## Cursor-hosted option (optional)

If you publish with Cursor Apps (private/team), first-time teacher setup is bound to the signed-in Cursor user (team admin on team apps). That path needs Cursor sign-in; local/self-host does not.

| Secret | Purpose |
|--------|---------|
| `DATABASE_URL` | Supabase Session pooler URI (port 5432). Required on Vercel. |
| `TEACHER_SESSION_SECRET` | Signs teacher session cookies (required when `DATABASE_URL` is set) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Registration email. Optional. |

## Moodle setup

1. Turn editing on in the course.
2. Add activity → **URL**.
3. Paste your Exam Lab exam link.
4. Save. No Moodle admin rights needed.

By default, students must be on the imported roster (Moodle username).

## Features

- Spreadsheet (Univer), quizzes, short answer, SQL, HTML/CSS/JS
- Server-enforced sequential tasks, autosave, one session per student
- Optional focus-loss terminate + Safe Exam Browser flag
- Teacher dashboard: tests, roster import, attempt review, manual grades, JSON download

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Development server (port 3847) |
| `npm run build` | Production build + migrate |
| `npm run start` | Production server |
| `npm run lint` | ESLint |
