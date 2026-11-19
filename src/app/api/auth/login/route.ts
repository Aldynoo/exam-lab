import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createTeacherSession,
  verifyPassword,
} from "@/lib/auth";
import { ensureSeeded, sql } from "@/lib/db";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  await ensureSeeded();
  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 400 });
  }

  const rows = await sql<{
    id: string;
    email: string;
    name: string;
    password_hash: string;
    created_at: string;
  }>("select * from teachers where lower(email) = lower($1)", [
    parsed.data.email,
  ]);
  const teacher = rows[0];
  if (!teacher || !(await verifyPassword(parsed.data.password, teacher.password_hash))) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  await createTeacherSession({
    id: teacher.id,
    email: teacher.email,
    name: teacher.name,
    created_at: teacher.created_at,
  });

  return NextResponse.json({
    teacher: {
      id: teacher.id,
      email: teacher.email,
      name: teacher.name,
    },
  });
}
