import { NextResponse } from "next/server";
import { z } from "zod";
import { getTeacherSession, hashPassword } from "@/lib/auth";
import { ensureReady, sql } from "@/lib/db";
import { generateId } from "@/lib/utils";

export async function GET() {
  await ensureReady();
  const user = await getTeacherSession();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const users = await sql(
    `select u.id, u.name, u.username, u.email, u.role, u.professor_id,
            p.name as professor_name
     from teachers u
     left join teachers p on p.id = u.professor_id
     order by
       case u.role when 'admin' then 0 when 'professor' then 1 else 2 end,
       u.name`,
  );
  return NextResponse.json({ users });
}

const createSchema = z.object({
  name: z.string().min(1).max(120),
  username: z
    .string()
    .min(3)
    .max(32)
    .regex(/^[a-z0-9](?:[a-z0-9._-]{1,30}[a-z0-9])?$/),
  email: z.string().email().max(200),
  password: z.string().min(8).max(200),
  role: z.enum(["professor", "student"]),
  professorId: z.string().min(1).optional(),
});

export async function POST(request: Request) {
  await ensureReady();
  const user = await getTeacherSession();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Preveri ime, uporabniško ime, e-pošto in geslo (vsaj 8 znakov)." },
      { status: 400 },
    );
  }

  const data = parsed.data;
  if (data.role === "student" && !data.professorId) {
    return NextResponse.json(
      { error: "Dijak mora imeti profesorja." },
      { status: 400 },
    );
  }

  if (data.role === "student") {
    const professors = await sql<{ id: string }>(
      "select id from teachers where id = $1 and role = 'professor'",
      [data.professorId],
    );
    if (!professors[0]) {
      return NextResponse.json({ error: "Profesor ne obstaja." }, { status: 400 });
    }
  }

  const id = generateId(data.role === "professor" ? "tch" : "stu");
  try {
    const rows = await sql(
      `insert into teachers (id, email, name, username, password_hash, role, professor_id)
       values ($1, $2, $3, $4, $5, $6, $7)
       returning id, name, username, email, role, professor_id`,
      [
        id,
        data.email.toLowerCase(),
        data.name.trim(),
        data.username.toLowerCase(),
        await hashPassword(data.password),
        data.role,
        data.role === "student" ? data.professorId : null,
      ],
    );
    return NextResponse.json({ user: rows[0] });
  } catch {
    return NextResponse.json(
      { error: "Uporabniško ime ali e-pošta je že zasedena." },
      { status: 409 },
    );
  }
}
