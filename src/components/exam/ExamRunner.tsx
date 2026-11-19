"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import MultipleChoiceTask from "@/components/tasks/MultipleChoiceTask";
import ShortAnswerTask from "@/components/tasks/ShortAnswerTask";
import SqlTask from "@/components/tasks/SqlTask";
import WebDevTask from "@/components/tasks/WebDevTask";
import ExamMonitor from "@/components/exam/ExamMonitor";
import type { AttemptRow, TaskRow, TestRow } from "@/lib/types";

const UniverSheet = dynamic(
  () => import("@/components/spreadsheet/UniverSheet"),
  { ssr: false, loading: () => <div className="p-6 text-sm text-slate-500">Loading spreadsheet…</div> },
);

type Props = {
  test: TestRow;
  tasks: TaskRow[];
  attempt: AttemptRow;
  sessionToken: string;
  initialAnswers: Record<string, Record<string, unknown>>;
};

function formatRemaining(ms: number) {
  if (ms <= 0) return "00:00";
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function ExamRunner({
  test,
  tasks,
  attempt: initialAttempt,
  sessionToken,
  initialAnswers,
}: Props) {
  const [attempt, setAttempt] = useState(initialAttempt);
  const [answers, setAnswers] = useState(initialAnswers);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const saveTimer = useRef<number | null>(null);

  const currentTask = tasks[attempt.current_task_index];
  const isLast = attempt.current_task_index >= tasks.length - 1;
  const locked = attempt.status !== "in_progress";
  const progress = ((attempt.current_task_index + (locked ? 1 : 0)) / tasks.length) * 100;

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const remainingMs = useMemo(() => {
    if (!attempt.ends_at) return null;
    return new Date(attempt.ends_at).getTime() - now;
  }, [attempt.ends_at, now]);

  const persist = useCallback(
    async (
      taskId: string,
      answer: Record<string, unknown>,
      options?: {
        lock?: boolean;
        advance?: boolean;
        submit?: boolean;
        silent?: boolean;
      },
    ) => {
      if (!options?.silent) {
        setSaving(true);
        setMessage(null);
      }
      try {
        const res = await fetch(`/api/attempts/${attempt.id}/save`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-session-token": sessionToken,
          },
          body: JSON.stringify({
            taskId,
            answer,
            lock: options?.lock,
            advance: options?.advance,
            submit: options?.submit,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Save failed");
        if (data.attempt) setAttempt(data.attempt);
        setAnswers((prev) => ({ ...prev, [taskId]: answer }));
        if (options?.submit) {
          setMessage("Test submitted. You may close this window.");
        } else if (options?.advance) {
          setMessage("Task saved. Moving forward…");
        }
      } catch (error) {
        if (!options?.silent) {
          setMessage(error instanceof Error ? error.message : "Could not save");
        }
        throw error;
      } finally {
        if (!options?.silent) setSaving(false);
      }
    },
    [attempt.id, sessionToken],
  );

  const queueAutosave = useCallback(
    (taskId: string, answer: Record<string, unknown>) => {
      setAnswers((prev) => ({ ...prev, [taskId]: answer }));
      if (locked) return;
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        void persist(taskId, answer, { silent: true }).catch(() => undefined);
      }, 800);
    },
    [locked, persist],
  );

  async function handleNext() {
    if (!currentTask || locked) return;
    if (saveTimer.current) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const answer = answers[currentTask.id] || {};
    await persist(currentTask.id, answer, {
      lock: true,
      advance: !isLast,
      submit: isLast,
    });
  }

  async function handleViolation(reason: string, details?: string) {
    if (locked) return;
    try {
      const res = await fetch(`/api/attempts/${attempt.id}/terminate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-session-token": sessionToken,
        },
        body: JSON.stringify({
          reason,
          details,
          currentTaskId: currentTask?.id,
          answer: currentTask ? answers[currentTask.id] || {} : {},
        }),
      });
      const data = await res.json();
      if (data.attempt) setAttempt(data.attempt);
      setMessage(
        "Exam terminated due to a security policy violation. Your work so far was saved.",
      );
    } catch {
      setMessage("Exam terminated.");
    }
  }

  useEffect(() => {
    if (remainingMs != null && remainingMs <= 0 && !locked) {
      void handleViolation("time_expired", "Time limit reached.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingMs, locked]);

  const taskBody = (() => {
    if (!currentTask) return null;
    const answer = answers[currentTask.id] || {};
    if (currentTask.type === "spreadsheet") {
      const workbook =
        (answer.workbook as Record<string, unknown> | undefined) ||
        (currentTask.template.workbook as Record<string, unknown> | undefined) ||
        null;
      return (
        <UniverSheet
          key={currentTask.id}
          initialData={workbook}
          readOnly={locked}
          onChange={(workbookData) =>
            queueAutosave(currentTask.id, { workbook: workbookData })
          }
          className="h-full min-h-[480px] overflow-hidden rounded-b-lg"
        />
      );
    }
    if (currentTask.type === "multiple_choice") {
      const questions =
        (currentTask.config.questions as {
          id: string;
          prompt: string;
          options: { id: string; text: string }[];
          allowMultiple?: boolean;
        }[]) || [];
      return (
        <MultipleChoiceTask
          questions={questions}
          value={(answer.selections as Record<string, string | string[]>) || {}}
          readOnly={locked}
          onChange={(selections) =>
            queueAutosave(currentTask.id, { selections })
          }
        />
      );
    }
    if (currentTask.type === "short_answer") {
      return (
        <ShortAnswerTask
          value={(answer.text as string) || ""}
          multiline={Boolean(currentTask.config.multiline ?? true)}
          placeholder={String(currentTask.config.placeholder || "")}
          readOnly={locked}
          onChange={(text) => queueAutosave(currentTask.id, { text })}
        />
      );
    }
    if (currentTask.type === "sql") {
      return (
        <SqlTask
          schemaSql={String(currentTask.config.schemaSql || "")}
          value={
            (answer.query as string) ||
            String(currentTask.config.starterQuery || "")
          }
          readOnly={locked}
          onChange={(query) => queueAutosave(currentTask.id, { query })}
        />
      );
    }
    if (currentTask.type === "web_dev") {
      return (
        <WebDevTask
          html={
            (answer.html as string) ??
            String(currentTask.config.starterHtml || "")
          }
          css={
            (answer.css as string) ??
            String(currentTask.config.starterCss || "")
          }
          js={
            (answer.js as string) ?? String(currentTask.config.starterJs || "")
          }
          readOnly={locked}
          onChange={(next) => queueAutosave(currentTask.id, next)}
        />
      );
    }
    return <p className="p-4 text-sm text-slate-500">Unsupported task type.</p>;
  })();

  return (
    <div className="flex h-screen flex-col bg-[#eef2f0] text-slate-900">
      <ExamMonitor
        enabled={!locked && test.terminate_on_focus_loss}
        requireSeb={test.require_seb}
        onViolation={handleViolation}
      />

      <header className="border-b border-slate-300 bg-[#217346] text-white shadow-sm">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3">
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-emerald-100">
              Exam Lab
            </div>
            <h1 className="text-lg font-semibold leading-tight">{test.title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <div className="rounded-md bg-white/10 px-3 py-1.5">
              {attempt.student_name || attempt.student_identifier}
            </div>
            <div className="rounded-md bg-white/10 px-3 py-1.5">
              Task {Math.min(attempt.current_task_index + 1, tasks.length)} /{" "}
              {tasks.length}
            </div>
            {remainingMs != null && (
              <div
                className={`rounded-md px-3 py-1.5 font-mono ${
                  remainingMs < 5 * 60 * 1000
                    ? "bg-red-500/90"
                    : "bg-white/10"
                }`}
              >
                {formatRemaining(remainingMs)}
              </div>
            )}
            <Badge
              variant={
                attempt.status === "in_progress"
                  ? "secondary"
                  : attempt.status === "submitted"
                    ? "success"
                    : "danger"
              }
              className="bg-white/95"
            >
              {attempt.status.replace("_", " ")}
            </Badge>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-3 overflow-hidden p-3">
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-excel-700">
                Current task
              </p>
              <h2 className="text-base font-semibold">
                {currentTask?.title || "No task"}
              </h2>
            </div>
            <div className="w-48">
              <Progress value={progress} />
            </div>
          </div>
          <p className="text-sm text-slate-600">{currentTask?.instructions}</p>
          {message && (
            <p className="mt-2 text-sm font-medium text-amber-700">{message}</p>
          )}
          {saving && (
            <p className="mt-1 text-xs text-slate-400">Saving…</p>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm">
          {locked && attempt.status !== "submitted" ? (
            <div className="flex h-full items-center justify-center p-8 text-center">
              <div>
                <h3 className="text-xl font-semibold text-slate-900">
                  Exam ended
                </h3>
                <p className="mt-2 max-w-md text-sm text-slate-600">
                  Status: {attempt.status}.{" "}
                  {attempt.termination_reason
                    ? `Reason: ${attempt.termination_reason}.`
                    : null}{" "}
                  Editing is disabled. Your teacher can still review saved work.
                </p>
              </div>
            </div>
          ) : (
            taskBody
          )}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-xs text-slate-500">
            Previous tasks are locked. Browser focus monitoring is active
            {test.require_seb ? " and Safe Exam Browser is required" : ""}. Focus
            detection is not a full lockdown — use SEB for stronger security.
          </p>
          <Button
            size="lg"
            disabled={locked || saving || !currentTask}
            onClick={() => void handleNext()}
          >
            {isLast ? "Submit Test" : "Next"}
          </Button>
        </div>
      </div>
    </div>
  );
}
