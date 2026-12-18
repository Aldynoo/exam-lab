import { redirect } from "next/navigation";
import { getTeacherSession, loadOwnedTest } from "@/lib/auth";
import { ensureReady, sql } from "@/lib/db";
import { getTasksForTest } from "@/lib/attempt-service";
import TestEditor from "@/components/teacher/TestEditor";
import type { AttemptRow, TestRow } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function TeacherTestPage({ params }: Props) {
  await ensureReady();
  const teacher = await getTeacherSession();
  if (!teacher || teacher.role === "student") redirect("/");

  const { id } = await params;
  const test = await loadOwnedTest<TestRow>(teacher, id);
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
