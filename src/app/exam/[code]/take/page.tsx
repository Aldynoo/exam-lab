"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import ExamRunner from "@/components/exam/ExamRunner";
import type { AttemptRow, TaskRow, TestRow } from "@/lib/types";

function TakeExamInner() {
  const search = useSearchParams();
  const attemptId = search.get("attempt");
  const [payload, setPayload] = useState<{
    attempt: AttemptRow;
    test: TestRow;
    tasks: TaskRow[];
    answers: Record<string, Record<string, unknown>>;
    sessionToken: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!attemptId) {
        setError("Missing attempt id");
        return;
      }
      const fromQuery = search.get("session");
      if (fromQuery) {
        localStorage.setItem(`examlab_attempt_${attemptId}`, fromQuery);
      }
      const sessionToken =
        localStorage.getItem(`examlab_attempt_${attemptId}`) || "";
      if (!sessionToken) {
        setError(
          "No local exam session found. Return to the entry page and use the same browser.",
        );
        return;
      }
      const res = await fetch(`/api/attempts/${attemptId}`, {
        headers: { "x-session-token": sessionToken },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not load attempt");
        return;
      }
      setPayload({
        attempt: data.attempt,
        test: data.test,
        tasks: data.tasks,
        answers: data.answers,
        sessionToken,
      });
    }
    void load();
  }, [attemptId]);

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center px-4">
        <p className="text-sm text-red-600">{error}</p>
      </main>
    );
  }

  if (!payload) {
    return (
      <main className="mx-auto flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading examination…
      </main>
    );
  }

  return (
    <ExamRunner
      test={payload.test}
      tasks={payload.tasks}
      attempt={payload.attempt}
      sessionToken={payload.sessionToken}
      initialAnswers={payload.answers}
    />
  );
}

export default function TakeExamPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-screen items-center justify-center text-sm text-slate-500">
          Loading examination…
        </main>
      }
    >
      <TakeExamInner />
    </Suspense>
  );
}
