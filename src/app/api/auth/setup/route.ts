import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getIdentity,
  requireTeamRole,
} from "../../../../../cursor/identity";
import {
  adminCount,
  createTeacherSession,
  hashPassword,
} from "@/lib/auth";
import { ensureReady, sql } from "@/lib/db";
import { isCursorHosted } from "@/lib/hosting";
import { MailConfigError, sendRegistrationEmail } from "@/lib/mail";
import { createSampleExamForTeacher } from "@/lib/seed";
import { generateId } from "@/lib/utils";

const schema = z.object({
  email: z.string().email().max(200),
  name: z.string().min(1).max(120),
  username: z
    .string()
    .min(3)
    .max(32)
    .regex(/^[a-z0-9](?:[a-z0-9._-]{1,30}[a-z0-9])?$/),
  password: z.string().min(10).max(200),
  loadSampleExam: z.boolean().optional(),
});

export async function GET(request: Request) {
  await ensureReady();
  const count = await adminCount();
  const identity = await getIdentity(request);
  const signedIn = identity.verified && identity.kind === "person";
  const cursorHosted = isCursorHosted();

  return NextResponse.json(
    {
      setupRequired: count === 0,
      teacherCount: count,
      signedIn,
      viewerName: signedIn ? identity.name : "",
      cursorHosted,
      localMode: !cursorHosted,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  await ensureReady();
  const cursorHosted = isCursorHosted();
  const identity = await getIdentity(request);

  let cursorSub: string | null = null;

  if (cursorHosted) {
    // Cursor private/team apps: bind setup to the signed-in Cursor person.
    if (!identity.verified || identity.kind !== "person") {
      return NextResponse.json(
        {
          error:
            "Sign in to Cursor to create the teacher account, then open setup again.",
        },
        { status: 401, headers: { "cache-control": "private, no-store" } },
      );
    }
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
    cursorSub = identity.sub;
  }
  // Local / self-hosted: no Cursor gate — first visitor who completes setup
  // becomes the teacher with their chosen password (no default credentials).

  const count = await adminCount();
  if (count > 0) {
    return NextResponse.json(
      { error: "An administrator already exists. Sign in instead." },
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
          "Provide a valid email, name, username (letters, numbers, . _ -), and password (at least 10 characters).",
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  const id = generateId("tch");
  const email = parsed.data.email.toLowerCase();
  const username = parsed.data.username.toLowerCase();
  const name = parsed.data.name.trim();
  const passwordHash = await hashPassword(parsed.data.password);
  const rows = await sql<{
    id: string;
    email: string;
    name: string;
    username: string;
    created_at: string;
  }>(
    `insert into teachers (id, email, name, username, password_hash, cursor_sub, role)
     values ($1, $2, $3, $4, $5, $6, 'admin')
     returning id, email, name, username, created_at`,
    [id, email, name, username, passwordHash, cursorSub],
  );

  const teacher = rows[0];
  const loginUrl = new URL("/", request.url).toString();
  let emailSent = true;
  try {
    await sendRegistrationEmail({
      to: teacher.email,
      name: teacher.name,
      username: teacher.username,
      password: parsed.data.password,
      loginUrl,
    });
  } catch (error) {
    if (error instanceof MailConfigError) {
      emailSent = false;
    } else {
      await sql("delete from teachers where id = $1", [teacher.id]);
      const message =
        error instanceof Error
          ? `Registracijskega sporočila ni bilo mogoče poslati: ${error.message}`
          : "Registracijskega sporočila ni bilo mogoče poslati.";
      return NextResponse.json(
        { error: message },
        { status: 502, headers: { "cache-control": "private, no-store" } },
      );
    }
  }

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
        username: teacher.username,
        role: "admin",
      },
      emailSent,
      emailedTo: emailSent ? teacher.email : null,
      sample,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
