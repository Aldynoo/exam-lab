import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db";
import { getTasksForTest, getTestByCode } from "@/lib/attempt-service";

type Params = { params: Promise<{ code: string }> };

export async function GET(_request: Request, { params }: Params) {
  await ensureSeeded();
  const { code } = await params;
  const test = await getTestByCode(code);
  if (!test) {
    return NextResponse.json({ error: "Test not found" }, { status: 404 });
  }

  const now = Date.now();
  if (test.available_from && new Date(test.available_from).getTime() > now) {
    return NextResponse.json({ error: "Test is not available yet" }, { status: 403 });
  }
  if (test.available_to && new Date(test.available_to).getTime() < now) {
    return NextResponse.json({ error: "Test availability has ended" }, { status: 403 });
  }

  const tasks = await getTasksForTest(test.id);
  return NextResponse.json({
    test: {
      id: test.id,
      title: test.title,
      description: test.description,
      access_code: test.access_code,
      time_limit_minutes: test.time_limit_minutes,
      require_seb: test.require_seb,
      terminate_on_focus_loss: test.terminate_on_focus_loss,
      task_count: tasks.length,
    },
  });
}
