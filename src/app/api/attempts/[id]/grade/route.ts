import { NextResponse } from "next/server";
import { z } from "zod";
import { getTeacherSession } from "@/lib/auth";
import { ensureSeeded, sql } from "@/lib/db";
import { getAttempt } from "@/lib/attempt-service";
import type { TestRow } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

const schema = z.object({
  overall_score: z.number().nullable().optional(),
  overall_feedback: z.string().optional(),
  taskGrades: z
    .array(
      z.object({
        taskId: z.string(),
        score: z.number().nullable(),
        feedback: z.string().optional(),
      }),
    )
    .optional(),
});

export async function POST(request: Request, { params }: Params) {
  await ensureSeeded();
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const attempt = await getAttempt(id);
  if (!attempt) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const owned = await sql<TestRow>(
    "select * from tests where id = $1 and teacher_id = $2",
    [attempt.test_id, teacher.id],
  );
  if (!owned[0]) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (parsed.data.taskGrades) {
    for (const g of parsed.data.taskGrades) {
      await sql(
        `update task_answers
         set score = $3, feedback = coalesce($4, feedback)
         where attempt_id = $1 and task_id = $2`,
        [id, g.taskId, g.score, g.feedback ?? null],
      );
    }
  }

  const rows = await sql(
    `update attempts
     set overall_score = coalesce($2, overall_score),
         overall_feedback = coalesce($3, overall_feedback),
         graded_at = NOW()
     where id = $1
     returning *`,
    [
      id,
      parsed.data.overall_score === undefined
        ? null
        : parsed.data.overall_score,
      parsed.data.overall_feedback ?? null,
    ],
  );

  return NextResponse.json({ attempt: rows[0] });
}
