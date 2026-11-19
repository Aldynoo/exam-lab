"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type PublicTest = {
  id: string;
  title: string;
  description: string;
  access_code: string;
  time_limit_minutes: number | null;
  require_seb: boolean;
  terminate_on_focus_loss: boolean;
  task_count: number;
};

export default function ExamEntryPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = String(params.code || "");
  const [test, setTest] = useState<PublicTest | null>(null);
  const [identifier, setIdentifier] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function load() {
      const res = await fetch(`/api/public/tests/${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Test not found");
        return;
      }
      setTest(data.test);
    }
    void load();
  }, [code]);

  async function startExam(e: React.FormEvent) {
    e.preventDefault();
    if (!test) return;
    setLoading(true);
    setError(null);
    try {
      const existingToken =
        typeof window !== "undefined"
          ? localStorage.getItem(`examlab_session_${test.access_code}_${identifier.trim().toLowerCase()}`)
          : null;
      const res = await fetch("/api/attempts/start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(existingToken ? { "x-session-token": existingToken } : {}),
        },
        body: JSON.stringify({
          accessCode: test.access_code,
          studentIdentifier: identifier,
          studentName: name,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start exam");
      const sessionToken = String(data.sessionToken || "");
      if (!sessionToken || !data.attempt?.id) {
        throw new Error("Exam session was not issued. Try again.");
      }
      localStorage.setItem(
        `examlab_session_${test.access_code}_${identifier.trim().toLowerCase()}`,
        sessionToken,
      );
      localStorage.setItem(`examlab_attempt_${data.attempt.id}`, sessionToken);
      router.push(`/exam/${test.access_code}/take?attempt=${data.attempt.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start exam");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center px-4 py-10">
      <Card className="w-full">
        <CardHeader>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-excel-700">
            Exam Lab
          </p>
          <CardTitle>
            {error && !test
              ? "Exam unavailable"
              : test?.title || "Loading exam…"}
          </CardTitle>
          <CardDescription>
            {test?.description ||
              (error
                ? error
                : "Enter your Moodle username to begin the practical exam.")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {test && (
            <ul className="mb-4 space-y-1 text-sm text-slate-600">
              <li>{test.task_count} sequential tasks</li>
              <li>
                {test.time_limit_minutes
                  ? `${test.time_limit_minutes} minute time limit`
                  : "No time limit"}
              </li>
              <li>
                {test.terminate_on_focus_loss
                  ? "Focus/tab switches terminate the attempt"
                  : "Focus monitoring off"}
              </li>
              {test.require_seb && (
                <li className="font-medium text-amber-700">
                  Safe Exam Browser required
                </li>
              )}
            </ul>
          )}
          <form className="space-y-4" onSubmit={startExam}>
            <div className="space-y-2">
              <Label htmlFor="identifier">Moodle username / student ID</Label>
              <Input
                id="identifier"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                placeholder="e.g. moodle.alice"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Display name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Optional"
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button className="w-full" disabled={!test || loading}>
              {loading ? "Starting…" : "Enter examination"}
            </Button>
          </form>
          <p className="mt-4 text-xs text-slate-500">
            Ordinary browser focus detection is not a complete lockdown. For
            stronger exam security, enable Safe Exam Browser on the test.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
