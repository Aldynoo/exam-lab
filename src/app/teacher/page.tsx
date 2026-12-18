"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { homeForRole } from "@/lib/roles";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type TestSummary = {
  id: string;
  title: string;
  access_code: string;
  time_limit_minutes: number | null;
  task_count: number;
  attempt_count: number;
  submitted_count: number;
  require_seb: boolean;
};

export default function TeacherDashboardPage() {
  const router = useRouter();
  const [tests, setTests] = useState<TestSummary[]>([]);
  const [teacherName, setTeacherName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  async function load() {
    const me = await fetch("/api/auth/me");
    if (!me.ok) {
      router.replace("/");
      return;
    }
    const meData = await me.json();
    if (meData.teacher?.role !== "professor") {
      router.replace(homeForRole(meData.teacher?.role));
      return;
    }
    setTeacherName(meData.teacher?.name || "");
    const res = await fetch("/api/tests");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to load tests");
      return;
    }
    setTests(data.tests);
  }

  useEffect(() => {
    void load();
  }, []);

  async function createTest() {
    setCreating(true);
    try {
      const res = await fetch("/api/tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "New practical test",
          description: "Edit tasks and share the Moodle URL with students.",
          time_limit_minutes: 45,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Create failed");
      router.push(`/teacher/tests/${data.test.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setCreating(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-excel-700">
            Exam Lab
          </p>
          <h1 className="text-3xl font-semibold text-slate-900">Testi</h1>
          <p className="mt-1 text-slate-600">
            Prijavljen kot {teacherName || "profesor"}. Delaš teste in ocenjuješ
            dijake.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void logout()}>
            Odjava
          </Button>
          <Button onClick={() => void createTest()} disabled={creating}>
            {creating ? "Ustvarjam…" : "Nov test"}
          </Button>
        </div>
      </div>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <div className="grid gap-4">
        {tests.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>No tests yet</CardTitle>
              <CardDescription>
                Create a test, add sequential tasks, then paste the exam URL into
                Moodle as a URL activity.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          tests.map((test) => (
            <Card key={test.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
                <div>
                  <CardTitle>{test.title}</CardTitle>
                  <CardDescription className="mt-1">
                    Access code{" "}
                    <span className="font-mono font-semibold text-slate-800">
                      {test.access_code}
                    </span>
                    {" · "}
                    {test.task_count} tasks · {test.submitted_count}/
                    {test.attempt_count} submitted
                    {test.time_limit_minutes
                      ? ` · ${test.time_limit_minutes} min`
                      : ""}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {test.require_seb && <Badge variant="warning">SEB</Badge>}
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/exam/${test.access_code}`} target="_blank">
                      Student link
                    </Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link href={`/teacher/tests/${test.id}`}>Open</Link>
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-slate-500">
                  Moodle URL activity:{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                    /exam/{test.access_code}
                  </code>
                </p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </main>
  );
}
