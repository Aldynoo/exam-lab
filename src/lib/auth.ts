import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { sql, ensureSeeded } from "./db";
import type { Teacher } from "./types";

const COOKIE_NAME = "examlab_teacher";
const SESSION_HOURS = 12;

function secretKey() {
  const secret =
    process.env.TEACHER_SESSION_SECRET?.trim() ||
    "examlab-dev-secret-change-me";
  return new TextEncoder().encode(secret);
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

export async function createTeacherSession(teacher: Teacher): Promise<void> {
  const token = await new SignJWT({
    sub: teacher.id,
    email: teacher.email,
    name: teacher.name,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(secretKey());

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
  await ensureSeeded();
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    const id = String(payload.sub ?? "");
    if (!id) return null;
    const rows = await sql<Teacher>(
      "select id, email, name, created_at from teachers where id = $1",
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
