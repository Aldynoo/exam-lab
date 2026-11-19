import { redirect } from "next/navigation";
import { getTeacherSession } from "@/lib/auth";
import { ensureSeeded, sql } from "@/lib/db";
import { getTasksForTest } from "@/lib/attempt-service";
import TestEditor from "@/components/teacher/TestEditor";
import type { AttemptRow, TestRow } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function TeacherTestPage({ params }: Props) {
  await ensureSeeded();
  const teacher = await getTeacherSession();
  if (!teacher) redirect("/teacher/login");

  const { id } = await params;
  const tests = await sql<TestRow>(
    "select * from tests where id = $1 and teacher_id = $2",
    [id, teacher.id],
  );
  const test = tests[0];
  if (!test) redirect("/teacher");

  const tasks = await getTasksForTest(id);
  const attempts = await sql<AttemptRow>(
    "select * from attempts where test_id = $1 order by started_at desc",
    [id],
  );
  const students = await sql<{
    id: string;
    identifier: string;
    display_name: string;
  }>("select id, identifier, display_name from students where teacher_id = $1 order by display_name", [
    teacher.id,
  ]);

  return (
    <TestEditor
      initialTest={test}
      initialTasks={tasks}
      initialAttempts={attempts}
      initialStudents={students}
    />
  );
}
