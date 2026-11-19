import { NextResponse } from "next/server";
import { getTeacherSession } from "@/lib/auth";
import { ensureReady, sql } from "@/lib/db";
import {
  getAnswers,
  getAttempt,
  getTasksForTest,
  normalizeAnswer,
  publicTestView,
  redactTasksForStudent,
} from "@/lib/attempt-service";
import type { TestRow } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  await ensureReady();
  const { id } = await params;
  const attempt = await getAttempt(id);
  if (!attempt) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const teacher = await getTeacherSession();
  const sessionToken = request.headers.get("x-session-token");

  if (teacher) {
    const owned = await sql<TestRow>(
      "select * from tests where id = $1 and teacher_id = $2",
      [attempt.test_id, teacher.id],
    );
    if (!owned[0]) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  } else if (!sessionToken || sessionToken !== attempt.session_token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const testRows = await sql<TestRow>("select * from tests where id = $1", [
    attempt.test_id,
  ]);
  const tasks = await getTasksForTest(attempt.test_id);
  const answers = await getAnswers(id);
  const events = teacher
    ? await sql(
        "select * from security_events where attempt_id = $1 order by created_at asc",
        [id],
      )
    : [];

  const isTeacher = Boolean(teacher);
  const visibleTasks =
    isTeacher || attempt.status !== "in_progress"
      ? tasks
      : redactTasksForStudent(tasks, attempt.current_task_index);

  const { session_token: _token, ...safeAttempt } = attempt;

  return NextResponse.json({
    attempt: safeAttempt,
    test: isTeacher ? testRows[0] : publicTestView(testRows[0]),
    tasks: visibleTasks,
    answers: Object.fromEntries(
      answers.map((a) => [a.task_id, normalizeAnswer(a).answer]),
    ),
    answerMeta: isTeacher ? answers : undefined,
    events,
  });
}
