import { NextResponse } from "next/server";
import { z } from "zod";
import {
  requireIdentity,
  requireTeamRole,
} from "../../../../../cursor/identity";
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

export async function GET(request: Request) {
  await ensureReady();
  const count = await teacherCount();
  const identity = await requireIdentity(request);
  const signedIn =
    !(identity instanceof Response) && identity.kind === "person";

  return NextResponse.json(
    {
      setupRequired: count === 0,
      teacherCount: count,
      signedIn,
      viewerName:
        signedIn && !(identity instanceof Response) ? identity.name : "",
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  await ensureReady();

  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    return NextResponse.json(
      {
        error:
          "Sign in to Cursor to create the teacher account. Open this app while signed in, then retry setup.",
      },
      { status: 401, headers: { "cache-control": "private, no-store" } },
    );
  }
  if (identity.kind !== "person") {
    return NextResponse.json(
      { error: "Only a signed-in person can create the teacher account." },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }

  // On team apps, only team admins may claim the teacher role.
  if (identity.appVisibility === "team") {
    const admin = requireTeamRole(identity, ["admin"]);
    if (admin instanceof Response) {
      return NextResponse.json(
        {
          error:
            "Only a Cursor team admin can create the teacher account for this app.",
        },
        { status: 403, headers: { "cache-control": "private, no-store" } },
      );
    }
  }

  const count = await teacherCount();
  if (count > 0) {
    return NextResponse.json(
      { error: "Setup is closed. Sign in with an existing teacher account." },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const { getSessionSecretKey } = await import("@/lib/auth");
    getSessionSecretKey();
  } catch {
    return NextResponse.json(
      {
        error:
          "Teacher session signing is not configured. Set TEACHER_SESSION_SECRET before creating an account.",
      },
      { status: 503, headers: { "cache-control": "private, no-store" } },
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          "Provide a valid email, name, and password (at least 10 characters).",
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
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
    `insert into teachers (id, email, name, password_hash, cursor_sub)
     values ($1, $2, $3, $4, $5)
     returning id, email, name, created_at`,
    [
      id,
      parsed.data.email.toLowerCase(),
      parsed.data.name.trim(),
      passwordHash,
      identity.sub,
    ],
  );

  const teacher = rows[0];
  let sample: { testId: string; accessCode: string } | null = null;
  if (parsed.data.loadSampleExam !== false) {
    sample = await createSampleExamForTeacher(teacher.id);
  }

  await createTeacherSession(teacher);

  return NextResponse.json(
    {
      teacher: {
        id: teacher.id,
        email: teacher.email,
        name: teacher.name,
      },
      sample,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
