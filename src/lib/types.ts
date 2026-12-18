export type TaskType =
  | "spreadsheet"
  | "multiple_choice"
  | "short_answer"
  | "sql"
  | "web_dev";

export type AttemptStatus =
  | "in_progress"
  | "submitted"
  | "terminated"
  | "interrupted";

export interface Teacher {
  id: string;
  email: string;
  name: string;
  role: "admin" | "professor" | "student";
  professor_id: string | null;
  created_at: string;
}

export interface TestRow {
  id: string;
  teacher_id: string;
  title: string;
  subject: string;
  description: string;
  access_code: string;
  time_limit_minutes: number | null;
  available_from: string | null;
  available_to: string | null;
  require_seb: boolean;
  terminate_on_focus_loss: boolean;
  require_roster: boolean;
  created_at: string;
  updated_at: string;
}

export interface TaskRow {
  id: string;
  test_id: string;
  position: number;
  type: TaskType;
  title: string;
  instructions: string;
  max_score: number;
  config: Record<string, unknown>;
  template: Record<string, unknown>;
  created_at: string;
}

export interface AttemptRow {
  id: string;
  test_id: string;
  student_identifier: string;
  student_name: string;
  status: AttemptStatus;
  current_task_index: number;
  session_token: string;
  started_at: string;
  submitted_at: string | null;
  ends_at: string | null;
  termination_reason: string | null;
  overall_score: number | null;
  overall_feedback: string | null;
  graded_at: string | null;
}

export interface TaskAnswerRow {
  id: string;
  attempt_id: string;
  task_id: string;
  answer: Record<string, unknown>;
  locked: boolean;
  score: number | null;
  feedback: string | null;
  saved_at: string;
}

export interface SecurityEventRow {
  id: string;
  attempt_id: string;
  event_type: string;
  details: string;
  created_at: string;
}

export interface MultipleChoiceConfig {
  options: { id: string; text: string }[];
  allowMultiple?: boolean;
}

export interface SqlConfig {
  schemaSql: string;
  starterQuery?: string;
}

export interface WebDevConfig {
  starterHtml?: string;
  starterCss?: string;
  starterJs?: string;
}

export interface ShortAnswerConfig {
  placeholder?: string;
  multiline?: boolean;
}
