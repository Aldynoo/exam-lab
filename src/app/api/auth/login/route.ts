import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createTeacherSession,
  getSessionSecretKey,
  teacherCount,
  verifyPassword,
} from "@/lib/auth";
import { ensureReady, sql } from "@/lib/db";

const bodySchema = z
  .object({
    identifier: z.string().min(1).max(200).optional(),
    email: z.string().min(1).max(200).optional(),
    password: z.string().min(1),
  })
  .refine((value) => Boolean(value.identifier?.trim() || value.email?.trim()));

export async function POST(request: Request) {
  await ensureReady();

  try {
    getSessionSecretKey();
  } catch {
    return NextResponse.json(
      {
        error:
          "Teacher session signing is not configured. Set TEACHER_SESSION_SECRET.",
      },
      { status: 503 },
    );
  }

  const count = await teacherCount();
  if (count === 0) {
    return NextResponse.json(
      { error: "No teacher account exists yet. Complete setup first.", setupRequired: true },
      { status: 403 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 400 });
  }

  const identifier = (parsed.data.identifier || parsed.data.email || "").trim();
  const rows = await sql<{
    id: string;
    email: string;
    name: string;
    role: "admin" | "professor" | "student";
    password_hash: string;
    created_at: string;
  }>(
    `select * from teachers
     where lower(email) = lower($1)
        or lower(username) = lower($1)`,
    [identifier],
  );
  const teacher = rows[0];
  if (
    !teacher ||
    !(await verifyPassword(parsed.data.password, teacher.password_hash))
  ) {
    return NextResponse.json(
      { error: "Invalid username or password" },
      { status: 401 },
    );
  }

  await createTeacherSession({
    id: teacher.id,
    email: teacher.email,
    name: teacher.name,
  });

  return NextResponse.json({
    teacher: {
      id: teacher.id,
      email: teacher.email,
      name: teacher.name,
      role: teacher.role,
    },
  });
}
