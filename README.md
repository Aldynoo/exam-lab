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

### Production self-host (school server / Vercel / Docker)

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
| `TEACHER_SESSION_SECRET` | Signs teacher session cookies (required when `DATABASE_URL` is set) |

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
