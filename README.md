# Exam Lab

Browser-based practical exam platform for Moodle courses. Students complete sequential tasks — spreadsheet (Univer), multiple choice, short answer, SQL, and HTML/CSS/JS — without Microsoft 365. Teachers create tests, monitor attempts, review real submissions, and grade manually.

## Quick start

```bash
npm install
env -u DATABASE_URL npm run dev -- --port 3847
```

Open [http://127.0.0.1:3847](http://127.0.0.1:3847).

### Demo accounts

| Role | Credentials |
|------|-------------|
| Teacher | `teacher@examlab.local` / `teacher123` |
| Student exam | Access code `DEMO2026` (e.g. username `moodle.alice`) |

Local development uses in-memory [PGlite](https://pglite.dev/) when `DATABASE_URL` is unset. Published Cursor apps get Postgres via `cursor-app.json`.

## Moodle setup

1. In your Moodle course, turn editing on.
2. Add an activity → **URL**.
3. Paste the exam link, e.g. `https://<your-host>/exam/DEMO2026`.
4. Name it (e.g. “Excel Practical Test”) and save.

No Moodle administrator rights are required for URL-based access. Students identify with their Moodle username (or any unique ID you import).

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
- Auth: teacher session cookie (JWT). Student attempts use per-attempt session tokens stored in the browser.
- Gradebook LTI/Moodle sync is intentionally out of scope for this first slice.
