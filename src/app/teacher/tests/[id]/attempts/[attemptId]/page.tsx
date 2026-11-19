import { redirect } from "next/navigation";
import { getTeacherSession } from "@/lib/auth";
import { ensureSeeded, sql } from "@/lib/db";
import {
  getAnswers,
  getAttempt,
  getTasksForTest,
} from "@/lib/attempt-service";
import AttemptReview from "@/components/teacher/AttemptReview";
import type { SecurityEventRow, TestRow } from "@/lib/types";

type Props = {
  params: Promise<{ id: string; attemptId: string }>;
};

export default async function AttemptReviewPage({ params }: Props) {
  await ensureSeeded();
  const teacher = await getTeacherSession();
  if (!teacher) redirect("/teacher/login");

  const { id, attemptId } = await params;
  const tests = await sql<TestRow>(
    "select * from tests where id = $1 and teacher_id = $2",
    [id, teacher.id],
  );
  if (!tests[0]) redirect("/teacher");

  const attempt = await getAttempt(attemptId);
  if (!attempt || attempt.test_id !== id) redirect(`/teacher/tests/${id}`);

  const tasks = await getTasksForTest(id);
  const answerRows = await getAnswers(attemptId);
  const events = await sql<SecurityEventRow>(
    "select * from security_events where attempt_id = $1 order by created_at",
    [attemptId],
  );

  return (
    <AttemptReview
      test={tests[0]}
      attempt={attempt}
      tasks={tasks}
      answers={Object.fromEntries(answerRows.map((a) => [a.task_id, a.answer]))}
      answerMeta={answerRows}
      events={events}
    />
  );
}
