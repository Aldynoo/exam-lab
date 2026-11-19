import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createTeacherSession,
  hashPassword,
  teacherCount,
} from "@/lib/auth";
import { ensureReady, sql } from "@/lib/db";
import { createSampleExamForTeacher } from "@/lib/seed";
import { generateId } from "@/lib/utils";

const schema = z.object({
  email: z.string().email().max(200),
  name: z.string().min(1).max(120),
  password: z.string().min(10).max(200),
  loadSampleExam: z.boolean().optional(),
});

export async function GET() {
  await ensureReady();
  const count = await teacherCount();
  return NextResponse.json({
    setupRequired: count === 0,
    teacherCount: count,
  });
}

export async function POST(request: Request) {
  await ensureReady();
  const count = await teacherCount();
  if (count > 0) {
    return NextResponse.json(
      { error: "Setup is closed. Sign in with an existing teacher account." },
      { status: 403 },
    );
  }

  let secretOk = true;
  try {
    const { getSessionSecretKey } = await import("@/lib/auth");
    getSessionSecretKey();
  } catch {
    secretOk = false;
  }
  if (!secretOk) {
    return NextResponse.json(
      {
        error:
          "Teacher session signing is not configured. Set TEACHER_SESSION_SECRET before creating an account.",
      },
      { status: 503 },
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          "Provide a valid email, name, and password (at least 10 characters).",
      },
      { status: 400 },
    );
  }

  const id = generateId("tch");
  const passwordHash = await hashPassword(parsed.data.password);
  const rows = await sql<{
    id: string;
    email: string;
    name: string;
    created_at: string;
  }>(
    `insert into teachers (id, email, name, password_hash)
     values ($1, $2, $3, $4)
     returning id, email, name, created_at`,
    [id, parsed.data.email.toLowerCase(), parsed.data.name.trim(), passwordHash],
  );

  const teacher = rows[0];
  let sample: { testId: string; accessCode: string } | null = null;
  if (parsed.data.loadSampleExam !== false) {
    sample = await createSampleExamForTeacher(teacher.id);
  }

  await createTeacherSession(teacher);

  return NextResponse.json({
    teacher: {
      id: teacher.id,
      email: teacher.email,
      name: teacher.name,
    },
    sample,
  });
}
