import { redirect } from "next/navigation";
import { getTeacherSession, loadOwnedTest } from "@/lib/auth";
import { ensureReady, sql } from "@/lib/db";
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
  await ensureReady();
  const teacher = await getTeacherSession();
  if (!teacher || teacher.role === "student") redirect("/");

  const { id, attemptId } = await params;
  const test = await loadOwnedTest<TestRow>(teacher, id);
  if (!test) redirect("/teacher");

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
      test={test}
      attempt={attempt}
      tasks={tasks}
      answers={Object.fromEntries(answerRows.map((a) => [a.task_id, a.answer]))}
      answerMeta={answerRows}
      events={events}
    />
  );
}
