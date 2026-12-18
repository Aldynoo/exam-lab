import { NextResponse } from "next/server";
import { getTeacherSession } from "@/lib/auth";
import { ensureReady, sql } from "@/lib/db";

export async function GET() {
  await ensureReady();
  const user = await getTeacherSession();
  if (!user || user.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await sql<{
    professor_name: string | null;
    subject: string | null;
    title: string | null;
    access_code: string | null;
  }>(
    `select p.name as professor_name,
            t.subject,
            t.title,
            t.access_code
     from teachers s
     left join teachers p on p.id = s.professor_id
     left join lateral (
       select subject, title, access_code
       from tests
       where teacher_id = s.professor_id
       order by
         case
           when (available_from is null or available_from <= now())
            and (available_to is null or available_to >= now())
           then 0 else 1
         end,
         updated_at desc
       limit 1
     ) t on true
     where s.id = $1`,
    [user.id],
  );

  const row = rows[0];
  return NextResponse.json({
    student: user.name,
    professor: row?.professor_name ?? null,
    subject: row?.subject || null,
    test: row?.title ?? null,
    accessCode: row?.access_code ?? null,
  });
}
