"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import MultipleChoiceTask from "@/components/tasks/MultipleChoiceTask";
import ShortAnswerTask from "@/components/tasks/ShortAnswerTask";
import SqlTask from "@/components/tasks/SqlTask";
import WebDevTask from "@/components/tasks/WebDevTask";
import type {
  AttemptRow,
  SecurityEventRow,
  TaskAnswerRow,
  TaskRow,
  TestRow,
} from "@/lib/types";

const UniverSheet = dynamic(
  () => import("@/components/spreadsheet/UniverSheet"),
  { ssr: false },
);

type Props = {
  test: TestRow;
  attempt: AttemptRow;
  tasks: TaskRow[];
  answers: Record<string, Record<string, unknown>>;
  answerMeta: TaskAnswerRow[];
  events: SecurityEventRow[];
};

export default function AttemptReview({
  test,
  attempt: initialAttempt,
  tasks,
  answers,
  answerMeta,
  events,
}: Props) {
  const [attempt, setAttempt] = useState(initialAttempt);
  const [selectedTaskId, setSelectedTaskId] = useState(tasks[0]?.id || "");
  const [grades, setGrades] = useState<
    Record<string, { score: string; feedback: string }>
  >(() =>
    Object.fromEntries(
      tasks.map((t) => {
        const meta = answerMeta.find((a) => a.task_id === t.id);
        return [
          t.id,
          {
            score: meta?.score != null ? String(meta.score) : "",
            feedback: meta?.feedback || "",
          },
        ];
      }),
    ),
  );
  const [overallScore, setOverallScore] = useState(
    attempt.overall_score != null ? String(attempt.overall_score) : "",
  );
  const [overallFeedback, setOverallFeedback] = useState(
    attempt.overall_feedback || "",
  );
  const [message, setMessage] = useState<string | null>(null);

  const task = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) || tasks[0],
    [tasks, selectedTaskId],
  );
  const answer = task ? answers[task.id] || {} : {};

  async function saveGrades() {
    setMessage(null);
    const res = await fetch(`/api/attempts/${attempt.id}/grade`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        overall_score: overallScore === "" ? null : Number(overallScore),
        overall_feedback: overallFeedback,
        taskGrades: tasks.map((t) => ({
          taskId: t.id,
          score: grades[t.id]?.score === "" ? null : Number(grades[t.id]?.score),
          feedback: grades[t.id]?.feedback || "",
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error || "Could not save grades");
      return;
    }
    setAttempt(data.attempt);
    setMessage("Grades saved.");
  }

  function downloadJson() {
    const blob = new Blob(
      [
        JSON.stringify(
          { test, attempt, tasks, answers, answerMeta, events },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${attempt.student_identifier}-${test.access_code}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="mx-auto max-w-6xl space-y-4 px-4 py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href={`/teacher/tests/${test.id}`}
            className="text-sm text-excel-700 hover:underline"
          >
            ← Back to test
          </Link>
          <h1 className="mt-2 text-3xl font-semibold">
            {attempt.student_name || attempt.student_identifier}
          </h1>
          <p className="text-sm text-slate-600">
            {test.title} · <Badge variant="secondary">{attempt.status}</Badge>
            {attempt.termination_reason
              ? ` · ${attempt.termination_reason}`
              : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={downloadJson}>
            Download JSON
          </Button>
          <Button onClick={() => void saveGrades()}>Save grades</Button>
        </div>
      </div>

      {message && (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {message}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-2">
          {tasks.map((t, i) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTaskId(t.id)}
              className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${
                t.id === task?.id
                  ? "border-excel-500 bg-excel-50"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div className="font-medium">
                {i + 1}. {t.title}
              </div>
              <div className="text-xs text-slate-500">{t.type}</div>
            </button>
          ))}
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <Label>Overall score</Label>
            <Input
              className="mt-1"
              value={overallScore}
              onChange={(e) => setOverallScore(e.target.value)}
            />
            <Label className="mt-3 block">Overall feedback</Label>
            <Textarea
              className="mt-1"
              value={overallFeedback}
              onChange={(e) => setOverallFeedback(e.target.value)}
            />
          </div>
          {events.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <div className="mb-1 font-semibold">Security events</div>
              <ul className="space-y-1">
                {events.map((e) => (
                  <li key={e.id}>
                    {e.event_type}: {e.details || "—"}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>

        <section className="space-y-3">
          {task && (
            <>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <h2 className="text-lg font-semibold">{task.title}</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {task.instructions}
                </p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div>
                    <Label>Task score (max {task.max_score})</Label>
                    <Input
                      className="mt-1"
                      value={grades[task.id]?.score || ""}
                      onChange={(e) =>
                        setGrades((prev) => ({
                          ...prev,
                          [task.id]: {
                            score: e.target.value,
                            feedback: prev[task.id]?.feedback || "",
                          },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <Label>Feedback</Label>
                    <Input
                      className="mt-1"
                      value={grades[task.id]?.feedback || ""}
                      onChange={(e) =>
                        setGrades((prev) => ({
                          ...prev,
                          [task.id]: {
                            score: prev[task.id]?.score || "",
                            feedback: e.target.value,
                          },
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="min-h-[460px] overflow-hidden rounded-lg border border-slate-300 bg-white">
                {task.type === "spreadsheet" && (
                  <UniverSheet
                    key={task.id}
                    readOnly
                    initialData={
                      (answer.workbook as Record<string, unknown>) ||
                      (task.template.workbook as Record<string, unknown>) ||
                      null
                    }
                  />
                )}
                {task.type === "multiple_choice" && (
                  <MultipleChoiceTask
                    readOnly
                    questions={
                      (task.config.questions as {
                        id: string;
                        prompt: string;
                        options: { id: string; text: string }[];
                      }[]) || []
                    }
                    value={
                      (answer.selections as Record<string, string | string[]>) ||
                      {}
                    }
                    onChange={() => undefined}
                  />
                )}
                {task.type === "short_answer" && (
                  <ShortAnswerTask
                    readOnly
                    value={(answer.text as string) || ""}
                    onChange={() => undefined}
                  />
                )}
                {task.type === "sql" && (
                  <SqlTask
                    readOnly
                    schemaSql={String(task.config.schemaSql || "")}
                    value={(answer.query as string) || ""}
                    onChange={() => undefined}
                  />
                )}
                {task.type === "web_dev" && (
                  <WebDevTask
                    readOnly
                    html={(answer.html as string) || ""}
                    css={(answer.css as string) || ""}
                    js={(answer.js as string) || ""}
                    onChange={() => undefined}
                  />
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
