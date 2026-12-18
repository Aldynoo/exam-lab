"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AttemptRow, TaskRow, TaskType, TestRow } from "@/lib/types";

type Student = {
  id: string;
  identifier: string;
  display_name: string;
};

type Props = {
  initialTest: TestRow;
  initialTasks: TaskRow[];
  initialAttempts: AttemptRow[];
  initialStudents: Student[];
};

const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: "spreadsheet", label: "Spreadsheet" },
  { value: "multiple_choice", label: "Multiple choice" },
  { value: "short_answer", label: "Short answer" },
  { value: "sql", label: "SQL" },
  { value: "web_dev", label: "Web (HTML/CSS/JS)" },
];

function defaultConfig(type: TaskType) {
  switch (type) {
    case "multiple_choice":
      return {
        questions: [
          {
            id: "q1",
            prompt: "New question",
            options: [
              { id: "a", text: "Option A" },
              { id: "b", text: "Option B" },
              { id: "c", text: "Option C" },
            ],
          },
        ],
      };
    case "short_answer":
      return { multiline: true, placeholder: "Write your answer..." };
    case "sql":
      return {
        schemaSql:
          "CREATE TABLE items (id INTEGER, name TEXT);\nINSERT INTO items VALUES (1, 'Alpha');",
        starterQuery: "SELECT * FROM items;",
      };
    case "web_dev":
      return {
        starterHtml: "<h1>Hello</h1>",
        starterCss: "body { font-family: sans-serif; }",
        starterJs: "",
      };
    default:
      return {};
  }
}

function defaultTemplate(type: TaskType) {
  if (type !== "spreadsheet") return {};
  return {
    workbook: {
      id: "workbook-1",
      name: "Task workbook",
      sheetOrder: ["sheet-1"],
      sheets: {
        "sheet-1": {
          id: "sheet-1",
          name: "Sheet1",
          rowCount: 100,
          columnCount: 20,
          cellData: {
            "0": {
              "0": { v: "A", t: 1 },
              "1": { v: "B", t: 1 },
            },
          },
        },
      },
    },
  };
}

export default function TestEditor({
  initialTest,
  initialTasks,
  initialAttempts,
  initialStudents,
}: Props) {
  const [test, setTest] = useState(initialTest);
  const [tasks, setTasks] = useState(initialTasks);
  const [attempts, setAttempts] = useState(initialAttempts);
  const [students, setStudents] = useState(initialStudents);
  const [importText, setImportText] = useState(
    "moodle.dana,Dana Petrič\nmoodle.erik,Erik Zupan",
  );
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [refreshingAttempts, setRefreshingAttempts] = useState(false);

  const examPath = useMemo(() => `/exam/${test.access_code}`, [test.access_code]);

  const refreshAttempts = useCallback(async () => {
    setRefreshingAttempts(true);
    try {
      const res = await fetch(`/api/tests/${test.id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not refresh attempts");
      if (Array.isArray(data.attempts)) setAttempts(data.attempts);
      if (Array.isArray(data.students)) setStudents(data.students);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Refresh failed");
    } finally {
      setRefreshingAttempts(false);
    }
  }, [test.id]);

  useEffect(() => {
    void refreshAttempts();
    const onFocus = () => void refreshAttempts();
    window.addEventListener("focus", onFocus);
    const id = window.setInterval(() => void refreshAttempts(), 15000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.clearInterval(id);
    };
  }, [refreshAttempts]);

  async function saveMeta() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/tests/${test.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: test.title,
          subject: test.subject ?? "",
          description: test.description,
          time_limit_minutes: test.time_limit_minutes,
          require_seb: test.require_seb,
          terminate_on_focus_loss: test.terminate_on_focus_loss,
          require_roster: test.require_roster,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setTest(data.test);
      setMessage("Test settings saved.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function saveTasks() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/tests/${test.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tasks }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setTasks(data.tasks);
      setMessage("Tasks saved.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function addTask(type: TaskType) {
    setTasks((prev) => [
      ...prev,
      {
        id: `tmp_${crypto.randomUUID()}`,
        test_id: test.id,
        position: prev.length,
        type,
        title: `New ${type.replace("_", " ")} task`,
        instructions: "Write clear instructions for students.",
        max_score: 10,
        config: defaultConfig(type),
        template: defaultTemplate(type),
        created_at: new Date().toISOString(),
      },
    ]);
  }

  function updateTask(index: number, patch: Partial<TaskRow>) {
    setTasks((prev) =>
      prev.map((t, i) => (i === index ? { ...t, ...patch } : t)),
    );
  }

  function removeTask(index: number) {
    setTasks((prev) => prev.filter((_, i) => i !== index));
  }

  function moveTask(index: number, dir: -1 | 1) {
    setTasks((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next.map((t, i) => ({ ...t, position: i }));
    });
  }

  async function importStudents() {
    const rows = importText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [identifier, display_name] = line.split(",").map((s) => s.trim());
        return { identifier, display_name: display_name || identifier };
      })
      .filter((r) => r.identifier);
    const res = await fetch("/api/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ students: rows }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error || "Import failed");
      return;
    }
    setStudents(data.students);
    setMessage(`Imported ${rows.length} students.`);
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/teacher" className="text-sm text-excel-700 hover:underline">
            ← All tests
          </Link>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">
            {test.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Moodle link:{" "}
            <code className="rounded bg-white px-1.5 py-0.5 border border-slate-200">
              {examPath}
            </code>{" "}
            · code{" "}
            <span className="font-mono font-semibold">{test.access_code}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href={examPath} target="_blank">
              Open student view
            </Link>
          </Button>
          <Button onClick={() => void saveMeta()} disabled={saving}>
            Save settings
          </Button>
        </div>
      </div>

      {message && (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {message}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Test settings</CardTitle>
          <CardDescription>
            Paste the student link into Moodle as a URL resource/activity.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2 md:col-span-2">
            <Label>Title</Label>
            <Input
              value={test.title}
              onChange={(e) => setTest({ ...test, title: e.target.value })}
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>Predmet</Label>
            <Input
              value={test.subject ?? ""}
              onChange={(e) => setTest({ ...test, subject: e.target.value })}
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>Instructions / description</Label>
            <Textarea
              value={test.description}
              onChange={(e) =>
                setTest({ ...test, description: e.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label>Time limit (minutes)</Label>
            <Input
              type="number"
              value={test.time_limit_minutes ?? ""}
              onChange={(e) =>
                setTest({
                  ...test,
                  time_limit_minutes: e.target.value
                    ? Number(e.target.value)
                    : null,
                })
              }
            />
          </div>
          <div className="flex flex-col justify-end gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={test.terminate_on_focus_loss}
                onChange={(e) =>
                  setTest({
                    ...test,
                    terminate_on_focus_loss: e.target.checked,
                  })
                }
              />
              Terminate on tab/focus loss
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={test.require_seb}
                onChange={(e) =>
                  setTest({ ...test, require_seb: e.target.checked })
                }
              />
              Require Safe Exam Browser
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={test.require_roster !== false}
                onChange={(e) =>
                  setTest({ ...test, require_roster: e.target.checked })
                }
              />
              Require imported student roster
            </label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Tasks (sequential)</CardTitle>
            <CardDescription>
              Students can only move forward. Server enforces the current task.
            </CardDescription>
          </div>
          <Button onClick={() => void saveTasks()} disabled={saving}>
            Save tasks
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {TASK_TYPES.map((t) => (
              <Button
                key={t.value}
                size="sm"
                variant="secondary"
                onClick={() => addTask(t.value)}
              >
                Add {t.label}
              </Button>
            ))}
          </div>

          {tasks.length === 0 && (
            <p className="text-sm text-slate-500">No tasks yet.</p>
          )}

          {tasks.map((task, index) => (
            <div
              key={task.id}
              className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge>Task {index + 1}</Badge>
                  <Badge variant="secondary">{task.type}</Badge>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => moveTask(index, -1)}
                  >
                    Up
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => moveTask(index, 1)}
                  >
                    Down
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeTask(index)}
                  >
                    Remove
                  </Button>
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Title</Label>
                  <Input
                    value={task.title}
                    onChange={(e) =>
                      updateTask(index, { title: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Max score</Label>
                  <Input
                    type="number"
                    value={task.max_score}
                    onChange={(e) =>
                      updateTask(index, {
                        max_score: Number(e.target.value || 0),
                      })
                    }
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>Instructions</Label>
                  <Textarea
                    value={task.instructions}
                    onChange={(e) =>
                      updateTask(index, { instructions: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>Config JSON</Label>
                  <Textarea
                    className="font-mono text-xs"
                    value={JSON.stringify(task.config, null, 2)}
                    onChange={(e) => {
                      try {
                        updateTask(index, {
                          config: JSON.parse(e.target.value || "{}"),
                        });
                      } catch {
                        /* allow invalid while typing */
                      }
                    }}
                  />
                </div>
                {task.type === "spreadsheet" && (
                  <div className="space-y-2 md:col-span-2">
                    <Label>Spreadsheet template JSON</Label>
                    <Textarea
                      className="font-mono text-xs"
                      value={JSON.stringify(task.template, null, 2)}
                      onChange={(e) => {
                        try {
                          updateTask(index, {
                            template: JSON.parse(e.target.value || "{}"),
                          });
                        } catch {
                          /* ignore */
                        }
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Students</CardTitle>
            <CardDescription>
              Import Moodle usernames as{" "}
              <code>identifier,display name</code> per line.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              className="min-h-[120px] font-mono text-xs"
            />
            <Button variant="secondary" onClick={() => void importStudents()}>
              Import students
            </Button>
            <ul className="max-h-48 space-y-1 overflow-auto text-sm">
              {students.map((s) => (
                <li key={s.id} className="flex justify-between gap-2">
                  <span>{s.display_name}</span>
                  <span className="font-mono text-slate-500">{s.identifier}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Attempts</CardTitle>
              <CardDescription>
                Monitor in-progress, submitted, and terminated attempts.
              </CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={refreshingAttempts}
              onClick={() => void refreshAttempts()}
            >
              {refreshingAttempts ? "Refreshing…" : "Refresh"}
            </Button>
          </CardHeader>
          <CardContent>
            {attempts.length === 0 ? (
              <p className="text-sm text-slate-500">No attempts yet.</p>
            ) : (
              <ul className="space-y-2">
                {attempts.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <div>
                      <div className="font-medium">
                        {a.student_name || a.student_identifier}
                      </div>
                      <div className="text-xs text-slate-500">
                        Task {a.current_task_index + 1} · {a.status}
                        {a.overall_score != null
                          ? ` · score ${a.overall_score}`
                          : ""}
                      </div>
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/teacher/tests/${test.id}/attempts/${a.id}`}>
                        Review
                      </Link>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
