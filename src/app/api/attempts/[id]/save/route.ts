import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureReady, sql } from "@/lib/db";
import {
  assertAttemptSession,
  getTasksForTest,
  saveAnswer,
} from "@/lib/attempt-service";

type Params = { params: Promise<{ id: string }> };

const MAX_ANSWER_BYTES = 512 * 1024;

const schema = z.object({
  taskId: z.string().min(1).max(80),
  answer: z.record(z.string(), z.unknown()),
  lock: z.boolean().optional(),
  advance: z.boolean().optional(),
  submit: z.boolean().optional(),
});

export async function POST(request: Request, { params }: Params) {
  await ensureReady();
  const { id } = await params;
  const token = request.headers.get("x-session-token") || "";
  let attempt;
  try {
    attempt = await assertAttemptSession(id, token);
  } catch {
    return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  }

  if (attempt.status !== "in_progress") {
    return NextResponse.json(
      { error: `Attempt is ${attempt.status}`, attempt },
      { status: 403 },
    );
  }

  if (attempt.ends_at && new Date(attempt.ends_at).getTime() < Date.now()) {
    const rows = await sql(
      `update attempts set status = 'terminated', termination_reason = 'time_expired', submitted_at = NOW()
       where id = $1 returning *`,
      [id],
    );
    return NextResponse.json(
      { error: "Time expired", attempt: rows[0] },
      { status: 403 },
    );
  }

  const rawBody = await request.text();
  if (rawBody.length > MAX_ANSWER_BYTES) {
    return NextResponse.json(
      { error: "Answer payload is too large (512KB max)." },
      { status: 413 },
    );
  }

  let json: unknown = null;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (JSON.stringify(parsed.data.answer).length > MAX_ANSWER_BYTES) {
    return NextResponse.json(
      { error: "Answer payload is too large (512KB max)." },
      { status: 413 },
    );
  }

  const tasks = await getTasksForTest(attempt.test_id);
  const current = tasks[attempt.current_task_index];
  if (!current || current.id !== parsed.data.taskId) {
    return NextResponse.json(
      {
        error:
          "Server rejected navigation: you may only edit the current task.",
      },
      { status: 403 },
    );
  }

  try {
    await saveAnswer({
      attemptId: id,
      taskId: parsed.data.taskId,
      answer: parsed.data.answer,
      lock: parsed.data.lock || parsed.data.advance || parsed.data.submit,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "ANSWER_LOCKED") {
      return NextResponse.json({ error: "Answer is locked" }, { status: 403 });
    }
    throw error;
  }

  if (parsed.data.submit) {
    const rows = await sql(
      `update attempts
       set status = 'submitted', submitted_at = NOW(),
           current_task_index = $2
       where id = $1
       returning *`,
      [id, tasks.length - 1],
    );
    return NextResponse.json({ attempt: rows[0], submitted: true });
  }

  if (parsed.data.advance) {
    const nextIndex = Math.min(
      attempt.current_task_index + 1,
      tasks.length - 1,
    );
    if (nextIndex === attempt.current_task_index) {
      return NextResponse.json(
        { error: "Already on final task" },
        { status: 400 },
      );
    }
    const rows = await sql(
      `update attempts set current_task_index = $2 where id = $1 returning *`,
      [id, nextIndex],
    );
    return NextResponse.json({ attempt: rows[0], advanced: true });
  }

  const refreshed = await sql("select * from attempts where id = $1", [id]);
  return NextResponse.json({ attempt: refreshed[0], saved: true });
}
