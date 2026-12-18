import { randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { ensureReady, sql } from "./db";
import type { Teacher } from "./types";

const COOKIE_NAME = "examlab_teacher";
const SESSION_HOURS = 12;

type GlobalAuth = { localSessionSecret?: string };
const g = globalThis as typeof globalThis & { __examlabAuth?: GlobalAuth };
g.__examlabAuth ??= {};

function hasDatabaseUrl() {
  return Boolean(process.env.DATABASE_URL?.trim());
}

/** Signing key for teacher JWTs. No fixed fallback secret is shipped. */
export function getSessionSecretKey(): Uint8Array {
  const fromEnv = process.env.TEACHER_SESSION_SECRET?.trim();
  if (fromEnv) {
    return new TextEncoder().encode(fromEnv);
  }
  // Published/Postgres deployments must set TEACHER_SESSION_SECRET.
  if (hasDatabaseUrl() || process.env.NODE_ENV === "production") {
    throw new Error("TEACHER_SESSION_SECRET_MISSING");
  }
  // Local-only: ephemeral random secret for this process (not a shipped constant).
  g.__examlabAuth!.localSessionSecret ??= randomBytes(32).toString("hex");
  return new TextEncoder().encode(g.__examlabAuth!.localSessionSecret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createTeacherSession(
  teacher: Pick<Teacher, "id" | "email" | "name">,
): Promise<void> {
  const token = await new SignJWT({
    sub: teacher.id,
    email: teacher.email,
    name: teacher.name,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(getSessionSecretKey());

  const jar = await cookies();
  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_HOURS * 60 * 60,
  });
}

export async function clearTeacherSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}

export async function getTeacherSession(): Promise<Teacher | null> {
  await ensureReady();
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSessionSecretKey());
    const id = String(payload.sub ?? "");
    if (!id) return null;
    const rows = await sql<Teacher>(
      "select id, email, name, role, professor_id, created_at from teachers where id = $1",
      [id],
    );
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function requireTeacher(): Promise<Teacher> {
  const teacher = await getTeacherSession();
  if (!teacher) {
    throw new Error("UNAUTHORIZED");
  }
  return teacher;
}

export async function loadOwnedTest<T>(
  user: Teacher,
  testId: string,
): Promise<T | null> {
  if (user.role === "student") return null;
  const rows = await sql<T>(
    "select * from tests where id = $1 and ($2 = 'admin' or teacher_id = $3)",
    [testId, user.role, user.id],
  );
  return rows[0] ?? null;
}

export async function adminCount(): Promise<number> {
  await ensureReady();
  const rows = await sql<{ count: string }>(
    "select count(*)::text as count from teachers where role = 'admin'",
  );
  return Number(rows[0]?.count ?? 0);
}

export async function teacherCount(): Promise<number> {
  await ensureReady();
  const rows = await sql<{ count: string }>(
    "select count(*)::text as count from teachers",
  );
  return Number(rows[0]?.count ?? 0);
}
