import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureSeeded } from "@/lib/db";
import {
  assertAttemptSession,
  recordSecurityEvent,
  saveAnswer,
  setAttemptStatus,
} from "@/lib/attempt-service";

type Params = { params: Promise<{ id: string }> };

const schema = z.object({
  reason: z.string().min(1),
  details: z.string().optional(),
  currentTaskId: z.string().optional(),
  answer: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: Request, { params }: Params) {
  await ensureSeeded();
  const { id } = await params;
  const token = request.headers.get("x-session-token") || "";

  let attempt;
  try {
    attempt = await assertAttemptSession(id, token);
  } catch {
    return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (attempt.status === "in_progress") {
    if (parsed.data.currentTaskId && parsed.data.answer) {
      try {
        await saveAnswer({
          attemptId: id,
          taskId: parsed.data.currentTaskId,
          answer: parsed.data.answer,
          lock: true,
        });
      } catch {
        /* already locked or missing */
      }
    }
    await recordSecurityEvent(
      id,
      parsed.data.reason,
      parsed.data.details || "",
    );
    attempt = await setAttemptStatus(id, "terminated", {
      termination_reason: parsed.data.reason,
      submitted_at: true,
    });
  }

  return NextResponse.json({ attempt });
}
