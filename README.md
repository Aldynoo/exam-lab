# Exam Lab

Browser-based practical exam platform for Moodle courses. Students complete sequential tasks — spreadsheet (Univer), multiple choice, short answer, SQL, and HTML/CSS/JS — without Microsoft 365. Teachers create tests, monitor attempts, review real submissions, and grade manually.

## Quick start

```bash
npm install
env -u DATABASE_URL npm run dev -- --port 3847
```

Open [http://127.0.0.1:3847](http://127.0.0.1:3847).

1. Open **First-time teacher setup** and create your own teacher account (password min. 10 characters).
2. Optionally keep “Create a sample multi-mode exam and roster”.
3. Share the student link `/exam/<ACCESS_CODE>` from the teacher dashboard.

Local development uses in-memory [PGlite](https://pglite.dev/) when `DATABASE_URL` is unset. Published Cursor apps get Postgres via `cursor-app.json`.

### Required secret (published app)

| Name | Purpose |
|------|---------|
| `TEACHER_SESSION_SECRET` | Signs teacher session cookies. Required when `DATABASE_URL` is set. |

## Moodle setup

1. In your Moodle course, turn editing on.
2. Add an activity → **URL**.
3. Paste the exam link from the teacher dashboard (for example `/exam/AB12CD34`).
4. Name it (e.g. “Excel Practical Test”) and save.

No Moodle administrator rights are required for URL-based access. By default, students must appear on the imported roster (Moodle username / identifier).

## Features

- **Multi-mode tasks**: spreadsheet formulas/formatting, quizzes, written answers, SQL (sql.js), web preview editors
- **Sequential navigation** enforced on the server (no going back)
- **Autosave** on edits; lock answers when advancing
- **Exam monitoring**: tab/focus loss can terminate attempts; optional Safe Exam Browser requirement (browser focus detection is not a full lockdown)
- **Single active session** per student per test
- **Teacher dashboard**: create/edit tests, import students, monitor attempts, open submissions, assign scores and feedback, download JSON

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Development server |
| `npm run build` | Production build + migrate |
| `npm run start` | Start production server |
| `npm run lint` | ESLint |

## Notes

- Spreadsheet engine: [Univer](https://univer.ai) (`@univerjs/presets`)
- Auth: teacher accounts are created via one-time setup (no default password). Student attempts use per-attempt session tokens stored only in the browser (never in URLs).
- Gradebook LTI/Moodle sync is intentionally out of scope for this first slice.
