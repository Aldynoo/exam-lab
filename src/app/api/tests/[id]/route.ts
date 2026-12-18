import { NextResponse } from "next/server";
import { z } from "zod";
import { getTeacherSession, loadOwnedTest } from "@/lib/auth";
import { ensureReady, sql } from "@/lib/db";
import { getTasksForTest, normalizeTask } from "@/lib/attempt-service";
import type { TaskRow } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

async function ownedTest(
  id: string,
  teacher: NonNullable<Awaited<ReturnType<typeof getTeacherSession>>>,
) {
  return loadOwnedTest(teacher, id);
}

export async function GET(_request: Request, { params }: Params) {
  await ensureReady();
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const test = await ownedTest(id, teacher);
  if (!test) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const tasks = await getTasksForTest(id);
  const attempts = await sql(
    `select id, student_identifier, student_name, status, current_task_index,
            started_at, submitted_at, overall_score, termination_reason
     from attempts where test_id = $1 order by started_at desc`,
    [id],
  );
  const students = await sql(
    "select * from students where teacher_id = $1 order by display_name",
    [teacher.id],
  );
  return NextResponse.json({ test, tasks, attempts, students });
}

const updateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  time_limit_minutes: z.number().int().positive().nullable().optional(),
  require_seb: z.boolean().optional(),
  terminate_on_focus_loss: z.boolean().optional(),
  require_roster: z.boolean().optional(),
  subject: z.string().max(120).optional(),
  available_from: z.string().nullable().optional(),
  available_to: z.string().nullable().optional(),
});

export async function PATCH(request: Request, { params }: Params) {
  await ensureReady();
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const test = await ownedTest(id, teacher);
  if (!test) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  const d = parsed.data;
  const rows = await sql(
    `update tests set
      title = coalesce($2, title),
      description = coalesce($3, description),
      time_limit_minutes = coalesce($4, time_limit_minutes),
      require_seb = coalesce($5, require_seb),
      terminate_on_focus_loss = coalesce($6, terminate_on_focus_loss),
      require_roster = coalesce($7, require_roster),
      available_from = coalesce($8, available_from),
      available_to = coalesce($9, available_to),
      subject = coalesce($10, subject),
      updated_at = NOW()
     where id = $1
     returning *`,
    [
      id,
      d.title ?? null,
      d.description ?? null,
      d.time_limit_minutes === undefined ? null : d.time_limit_minutes,
      d.require_seb ?? null,
      d.terminate_on_focus_loss ?? null,
      d.require_roster ?? null,
      d.available_from === undefined ? null : d.available_from,
      d.available_to === undefined ? null : d.available_to,
      d.subject === undefined ? null : d.subject,
    ],
  );
  return NextResponse.json({ test: rows[0] });
}

export async function DELETE(_request: Request, { params }: Params) {
  await ensureReady();
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const test = await ownedTest(id, teacher);
  if (!test) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await sql("delete from tests where id = $1", [id]);
  return NextResponse.json({ ok: true });
}

export async function PUT(request: Request, { params }: Params) {
  // Replace task list
  await ensureReady();
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const test = await ownedTest(id, teacher);
  if (!test) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const tasks = Array.isArray(body?.tasks) ? body.tasks : null;
  if (!tasks) {
    return NextResponse.json({ error: "Invalid tasks" }, { status: 400 });
  }

  await sql("delete from tasks where test_id = $1", [id]);
  const { generateId } = await import("@/lib/utils");
  const saved: TaskRow[] = [];
  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    const rows = await sql<TaskRow>(
      `insert into tasks (
        id, test_id, position, type, title, instructions, max_score, config, template
      ) values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb)
      returning *`,
      [
        t.id || generateId("tsk"),
        id,
        i,
        t.type,
        t.title,
        t.instructions ?? "",
        t.max_score ?? 10,
        JSON.stringify(t.config ?? {}),
        JSON.stringify(t.template ?? {}),
      ],
    );
    saved.push(normalizeTask(rows[0]));
  }
  return NextResponse.json({ tasks: saved });
}
