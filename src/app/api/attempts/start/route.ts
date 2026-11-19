import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureReady, sql } from "@/lib/db";
import {
  getTasksForTest,
  getTestByCode,
  publicTestView,
  redactTasksForStudent,
} from "@/lib/attempt-service";
import { generateId } from "@/lib/utils";
import type { AttemptRow, TestRow } from "@/lib/types";

const schema = z.object({
  accessCode: z.string().min(1).max(32),
  studentIdentifier: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-zA-Z0-9._@+-]+$/, "Invalid student identifier"),
  studentName: z.string().trim().max(200).optional(),
});

function studentAttemptPayload(
  attempt: AttemptRow,
  test: TestRow,
  tasks: ReturnType<typeof redactTasksForStudent>,
  answers: Record<string, unknown>,
  resumed: boolean,
) {
  const { session_token, ...safeAttempt } = attempt;
  return {
    attempt: safeAttempt,
    sessionToken: session_token,
    test: publicTestView(test),
    tasks,
    answers,
    resumed,
  };
}

export async function POST(request: Request) {
  await ensureReady();
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const test = await getTestByCode(parsed.data.accessCode);
  if (!test) {
    return NextResponse.json({ error: "Test not found" }, { status: 404 });
  }

  const now = Date.now();
  if (test.available_from && new Date(test.available_from).getTime() > now) {
    return NextResponse.json({ error: "Test is not available yet" }, { status: 403 });
  }
  if (test.available_to && new Date(test.available_to).getTime() < now) {
    return NextResponse.json({ error: "Test availability has ended" }, { status: 403 });
  }

  const tasks = await getTasksForTest(test.id);
  if (tasks.length === 0) {
    return NextResponse.json({ error: "Test has no tasks" }, { status: 400 });
  }

  const identifier = parsed.data.studentIdentifier.trim();
  const requireRoster = Boolean(test.require_roster ?? true);

  if (requireRoster) {
    const roster = await sql<{ id: string; display_name: string }>(
      `select id, display_name from students
       where teacher_id = $1 and lower(identifier) = lower($2)`,
      [test.teacher_id, identifier],
    );
    if (!roster[0]) {
      return NextResponse.json(
        {
          error:
            "This student ID is not on the roster for this test. Ask your teacher to import your Moodle username.",
        },
        { status: 403 },
      );
    }
  }

  const existing = await sql<AttemptRow>(
    "select * from attempts where test_id = $1 and lower(student_identifier) = lower($2)",
    [test.id, identifier],
  );

  if (existing[0]) {
    const attempt = existing[0];
    if (attempt.status !== "in_progress") {
      return NextResponse.json(
        {
          error: `An attempt already exists with status '${attempt.status}'. You cannot restart.`,
          attemptId: attempt.id,
          status: attempt.status,
        },
        { status: 409 },
      );
    }
    const resumeToken = request.headers.get("x-session-token");
    if (!resumeToken || resumeToken !== attempt.session_token) {
      return NextResponse.json(
        {
          error:
            "An active attempt already exists in another session. Reopen the same browser tab or contact your teacher.",
          status: attempt.status,
        },
        { status: 409 },
      );
    }
    const answers = Object.fromEntries(
      (
        await sql<{ task_id: string; answer: Record<string, unknown> }>(
          "select task_id, answer from task_answers where attempt_id = $1",
          [attempt.id],
        )
      ).map((a) => [
        a.task_id,
        typeof a.answer === "string" ? JSON.parse(a.answer) : a.answer,
      ]),
    );
    return NextResponse.json(
      studentAttemptPayload(
        attempt,
        test,
        redactTasksForStudent(tasks, attempt.current_task_index),
        answers,
        true,
      ),
    );
  }

  const rosterName = requireRoster
    ? (
        await sql<{ display_name: string }>(
          `select display_name from students
           where teacher_id = $1 and lower(identifier) = lower($2)`,
          [test.teacher_id, identifier],
        )
      )[0]?.display_name
    : undefined;

  const sessionToken = generateId("sess");
  const endsAt =
    test.time_limit_minutes != null
      ? new Date(Date.now() + test.time_limit_minutes * 60_000).toISOString()
      : null;

  const rows = await sql<AttemptRow>(
    `insert into attempts (
      id, test_id, student_identifier, student_name, status,
      current_task_index, session_token, ends_at
    ) values ($1,$2,$3,$4,'in_progress',0,$5,$6)
    returning *`,
    [
      generateId("att"),
      test.id,
      identifier,
      parsed.data.studentName?.trim() || rosterName || identifier,
      sessionToken,
      endsAt,
    ],
  );

  return NextResponse.json(
    studentAttemptPayload(
      rows[0],
      test,
      redactTasksForStudent(tasks, 0),
      {},
      false,
    ),
  );
}
