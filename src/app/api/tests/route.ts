import { NextResponse } from "next/server";
import { z } from "zod";
import { getTeacherSession } from "@/lib/auth";
import { ensureReady, sql } from "@/lib/db";
import { generateAccessCode, generateId } from "@/lib/utils";

export async function GET() {
  await ensureReady();
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (teacher.role === "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const tests = await sql(
    `select t.*,
      (select count(*)::int from tasks where test_id = t.id) as task_count,
      (select count(*)::int from attempts where test_id = t.id) as attempt_count,
      (select count(*)::int from attempts where test_id = t.id and status = 'submitted') as submitted_count
     from tests t
     where ($2 = 'admin' or t.teacher_id = $1)
     order by created_at desc`,
    [teacher.id, teacher.role],
  );
  return NextResponse.json({ tests });
}

const createSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  time_limit_minutes: z.number().int().positive().nullable().optional(),
  require_seb: z.boolean().optional(),
  terminate_on_focus_loss: z.boolean().optional(),
  require_roster: z.boolean().optional(),
  available_from: z.string().nullable().optional(),
  available_to: z.string().nullable().optional(),
});

export async function POST(request: Request) {
  await ensureReady();
  const teacher = await getTeacherSession();
  if (!teacher || teacher.role !== "professor") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const id = generateId("tst");
  const accessCode = generateAccessCode();
  const rows = await sql(
    `insert into tests (
      id, teacher_id, title, description, access_code,
      time_limit_minutes, available_from, available_to,
      require_seb, terminate_on_focus_loss, require_roster
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
    returning *`,
    [
      id,
      teacher.id,
      parsed.data.title,
      parsed.data.description ?? "",
      accessCode,
      parsed.data.time_limit_minutes ?? null,
      parsed.data.available_from ?? null,
      parsed.data.available_to ?? null,
      parsed.data.require_seb ?? false,
      parsed.data.terminate_on_focus_loss ?? true,
      parsed.data.require_roster ?? true,
    ],
  );

  return NextResponse.json({ test: rows[0] });
}
