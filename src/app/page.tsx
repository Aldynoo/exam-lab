import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "linear-gradient(rgba(33,115,70,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(33,115,70,0.08) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />
      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-6 py-16">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.22em] text-excel-700">
          Exam Lab
        </p>
        <h1 className="max-w-3xl text-5xl font-semibold leading-tight tracking-tight text-slate-900 md:text-6xl">
          Practical exams in the browser — spreadsheets, quizzes, SQL, and web.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-slate-600">
          Run it on your own machine or school server — no Cursor subscription
          required. Drop a link into Moodle; students work through sequential
          tasks with autosave; teachers grade the real submissions.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/teacher/setup">First-time teacher setup</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/teacher/login">Teacher sign in</Link>
          </Button>
        </div>
        <dl className="mt-14 grid max-w-3xl gap-6 text-sm text-slate-600 md:grid-cols-3">
          <div>
            <dt className="font-semibold text-slate-900">Moodle-ready URL</dt>
            <dd className="mt-1">
              Add as a URL activity — no Moodle admin rights required.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-900">Multi-mode tasks</dt>
            <dd className="mt-1">
              Spreadsheet (Univer), multiple choice, short answer, SQL, HTML/CSS/JS.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-900">Exam controls</dt>
            <dd className="mt-1">
              Sequential lock, autosave, focus monitoring, optional SEB requirement.
            </dd>
          </div>
        </dl>
      </div>
    </main>
  );
}
