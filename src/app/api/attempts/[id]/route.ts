import { NextResponse } from "next/server";
import { getTeacherSession } from "@/lib/auth";
import { ensureSeeded, sql } from "@/lib/db";
import {
  getAnswers,
  getAttempt,
  getTasksForTest,
  normalizeAnswer,
} from "@/lib/attempt-service";
import type { TestRow } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  await ensureSeeded();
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
  const events = await sql(
    "select * from security_events where attempt_id = $1 order by created_at asc",
    [id],
  );

  // Students only see current + previous locked answers, not future templates details beyond current
  const visibleTasks =
    teacher || attempt.status !== "in_progress"
      ? tasks
      : tasks.map((t, index) =>
          index > attempt.current_task_index
            ? {
                ...t,
                instructions: "Locked until previous tasks are completed.",
                template: {},
                config: {},
              }
            : t,
        );

  return NextResponse.json({
    attempt,
    test: testRows[0],
    tasks: visibleTasks,
    answers: Object.fromEntries(
      answers.map((a) => [a.task_id, normalizeAnswer(a).answer]),
    ),
    answerMeta: answers,
    events,
  });
}
