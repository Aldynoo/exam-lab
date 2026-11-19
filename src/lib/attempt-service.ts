import { sql } from "./db";
import { generateId } from "./utils";
import type {
  AttemptRow,
  AttemptStatus,
  SecurityEventRow,
  TaskAnswerRow,
  TaskRow,
  TestRow,
} from "./types";

function parseJsonField<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  if (typeof value === "object") return value as T;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function normalizeTask(row: TaskRow): TaskRow {
  return {
    ...row,
    config: parseJsonField(row.config, {}),
    template: parseJsonField(row.template, {}),
    max_score: Number(row.max_score),
  };
}

export function normalizeAnswer(row: TaskAnswerRow): TaskAnswerRow {
  return {
    ...row,
    answer: parseJsonField(row.answer, {}),
    score: row.score == null ? null : Number(row.score),
  };
}

export async function getTestByCode(code: string): Promise<TestRow | null> {
  const rows = await sql<TestRow>(
    "select * from tests where upper(access_code) = upper($1)",
    [code],
  );
  return rows[0] ?? null;
}

export async function getTasksForTest(testId: string): Promise<TaskRow[]> {
  const rows = await sql<TaskRow>(
    "select * from tasks where test_id = $1 order by position asc",
    [testId],
  );
  return rows.map(normalizeTask);
}

/** Hide future task content from students still in progress. */
export function redactTasksForStudent(
  tasks: TaskRow[],
  currentTaskIndex: number,
): TaskRow[] {
  return tasks.map((t, index) =>
    index > currentTaskIndex
      ? {
          ...t,
          instructions: "Locked until previous tasks are completed.",
          template: {},
          config: {},
        }
      : t,
  );
}

export function publicTestView(test: TestRow) {
  return {
    id: test.id,
    title: test.title,
    description: test.description,
    access_code: test.access_code,
    time_limit_minutes: test.time_limit_minutes,
    require_seb: test.require_seb,
    terminate_on_focus_loss: test.terminate_on_focus_loss,
    require_roster: test.require_roster,
  };
}

export async function getAttempt(id: string): Promise<AttemptRow | null> {
  const rows = await sql<AttemptRow>("select * from attempts where id = $1", [
    id,
  ]);
  return rows[0] ?? null;
}

export async function getAnswers(
  attemptId: string,
): Promise<TaskAnswerRow[]> {
  const rows = await sql<TaskAnswerRow>(
    "select * from task_answers where attempt_id = $1",
    [attemptId],
  );
  return rows.map(normalizeAnswer);
}

export async function assertAttemptSession(
  attemptId: string,
  sessionToken: string,
): Promise<AttemptRow> {
  const attempt = await getAttempt(attemptId);
  if (!attempt || attempt.session_token !== sessionToken) {
    throw new Error("INVALID_SESSION");
  }
  return attempt;
}

export async function saveAnswer(params: {
  attemptId: string;
  taskId: string;
  answer: Record<string, unknown>;
  lock?: boolean;
}): Promise<TaskAnswerRow> {
  const existing = await sql<TaskAnswerRow>(
    "select * from task_answers where attempt_id = $1 and task_id = $2",
    [params.attemptId, params.taskId],
  );
  if (existing[0]?.locked) {
    throw new Error("ANSWER_LOCKED");
  }

  if (existing[0]) {
    const rows = await sql<TaskAnswerRow>(
      `update task_answers
       set answer = $1::jsonb,
           locked = coalesce($2, locked),
           saved_at = NOW()
       where id = $3
       returning *`,
      [
        JSON.stringify(params.answer),
        params.lock ?? null,
        existing[0].id,
      ],
    );
    return normalizeAnswer(rows[0]);
  }

  const rows = await sql<TaskAnswerRow>(
    `insert into task_answers (id, attempt_id, task_id, answer, locked)
     values ($1, $2, $3, $4::jsonb, $5)
     returning *`,
    [
      generateId("ans"),
      params.attemptId,
      params.taskId,
      JSON.stringify(params.answer),
      params.lock ?? false,
    ],
  );
  return normalizeAnswer(rows[0]);
}

export async function recordSecurityEvent(
  attemptId: string,
  eventType: string,
  details = "",
): Promise<SecurityEventRow> {
  const rows = await sql<SecurityEventRow>(
    `insert into security_events (id, attempt_id, event_type, details)
     values ($1, $2, $3, $4)
     returning *`,
    [generateId("sec"), attemptId, eventType, details],
  );
  return rows[0];
}

export async function setAttemptStatus(
  attemptId: string,
  status: AttemptStatus,
  extra: {
    termination_reason?: string;
    submitted_at?: boolean;
  } = {},
): Promise<AttemptRow> {
  const rows = await sql<AttemptRow>(
    `update attempts
     set status = $2,
         termination_reason = coalesce($3, termination_reason),
         submitted_at = case when $4 then NOW() else submitted_at end
     where id = $1
     returning *`,
    [
      attemptId,
      status,
      extra.termination_reason ?? null,
      extra.submitted_at ?? false,
    ],
  );
  return rows[0];
}
