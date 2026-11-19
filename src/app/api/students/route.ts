import { NextResponse } from "next/server";
import { z } from "zod";
import { getTeacherSession } from "@/lib/auth";
import { ensureSeeded, sql } from "@/lib/db";
import { generateId } from "@/lib/utils";

export async function GET() {
  await ensureSeeded();
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const students = await sql(
    "select * from students where teacher_id = $1 order by display_name",
    [teacher.id],
  );
  return NextResponse.json({ students });
}

const schema = z.object({
  students: z.array(
    z.object({
      identifier: z.string().min(1),
      display_name: z.string().min(1),
    }),
  ),
});

export async function POST(request: Request) {
  await ensureSeeded();
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  for (const s of parsed.data.students) {
    await sql(
      `insert into students (id, teacher_id, identifier, display_name)
       values ($1, $2, $3, $4)
       on conflict (teacher_id, identifier)
       do update set display_name = excluded.display_name`,
      [generateId("stu"), teacher.id, s.identifier.trim(), s.display_name.trim()],
    );
  }

  const students = await sql(
    "select * from students where teacher_id = $1 order by display_name",
    [teacher.id],
  );
  return NextResponse.json({ students });
}
