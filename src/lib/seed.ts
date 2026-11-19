import { sql } from "./db";
import { generateAccessCode, generateId } from "./utils";

function sampleWorkbook() {
  return {
    id: "workbook-demo",
    name: "Sales Data",
    sheetOrder: ["sheet-1"],
    sheets: {
      "sheet-1": {
        id: "sheet-1",
        name: "Sheet1",
        rowCount: 100,
        columnCount: 20,
        cellData: {
          "0": {
            "0": { v: "Product", t: 1 },
            "1": { v: "Q1", t: 1 },
            "2": { v: "Q2", t: 1 },
            "3": { v: "Q3", t: 1 },
            "4": { v: "Q4", t: 1 },
            "5": { v: "Total", t: 1 },
          },
          "1": {
            "0": { v: "Laptops", t: 1 },
            "1": { v: 120, t: 2 },
            "2": { v: 145, t: 2 },
            "3": { v: 132, t: 2 },
            "4": { v: 160, t: 2 },
          },
          "2": {
            "0": { v: "Phones", t: 1 },
            "1": { v: 200, t: 2 },
            "2": { v: 210, t: 2 },
            "3": { v: 195, t: 2 },
            "4": { v: 230, t: 2 },
          },
          "3": {
            "0": { v: "Tablets", t: 1 },
            "1": { v: 80, t: 2 },
            "2": { v: 95, t: 2 },
            "3": { v: 88, t: 2 },
            "4": { v: 102, t: 2 },
          },
        },
      },
    },
  };
}

/** Creates a sample multi-mode exam for a newly registered teacher. No passwords. */
export async function createSampleExamForTeacher(
  teacherId: string,
): Promise<{ testId: string; accessCode: string }> {
  const existing = await sql<{ count: string }>(
    "select count(*)::text as count from tests where teacher_id = $1",
    [teacherId],
  );
  if (Number(existing[0]?.count ?? 0) > 0) {
    const row = await sql<{ id: string; access_code: string }>(
      "select id, access_code from tests where teacher_id = $1 order by created_at asc limit 1",
      [teacherId],
    );
    return { testId: row[0].id, accessCode: row[0].access_code };
  }

  const students = [
    ["moodle.alice", "Alice Novak"],
    ["moodle.bob", "Bob Horvat"],
    ["moodle.cara", "Cara Kovač"],
  ];
  for (const [identifier, displayName] of students) {
    await sql(
      `insert into students (id, teacher_id, identifier, display_name)
       values ($1, $2, $3, $4)
       on conflict (teacher_id, identifier) do nothing`,
      [generateId("stu"), teacherId, identifier, displayName],
    );
  }

  const testId = generateId("tst");
  const accessCode = generateAccessCode();
  await sql(
    `insert into tests (
      id, teacher_id, title, description, access_code,
      time_limit_minutes, require_seb, terminate_on_focus_loss, require_roster
    ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      testId,
      teacherId,
      "Practical Skills Midterm",
      "Complete each task in order. You cannot return to previous tasks. Stay in the exam window until you submit.",
      accessCode,
      60,
      false,
      false,
      true,
    ],
  );

  const tasks = [
    {
      type: "spreadsheet",
      title: "Enter and format sales data",
      instructions:
        "Review the sample sales table. In column F, add a Total formula for each product using SUM. Bold the header row and set a light green background on F1.",
      max_score: 20,
      config: {},
      template: { workbook: sampleWorkbook() },
    },
    {
      type: "multiple_choice",
      title: "Spreadsheet concepts quiz",
      instructions: "Choose the best answer for each question below.",
      max_score: 10,
      config: {
        questions: [
          {
            id: "q1",
            prompt: "Which Excel function returns the arithmetic mean?",
            options: [
              { id: "a", text: "SUM" },
              { id: "b", text: "AVERAGE" },
              { id: "c", text: "COUNT" },
              { id: "d", text: "MAX" },
            ],
            allowMultiple: false,
          },
          {
            id: "q2",
            prompt: "What does an absolute cell reference look like?",
            options: [
              { id: "a", text: "A1" },
              { id: "b", text: "$A$1" },
              { id: "c", text: "A$1:A10" },
              { id: "d", text: "#REF!" },
            ],
            allowMultiple: false,
          },
        ],
      },
      template: {},
    },
    {
      type: "short_answer",
      title: "Explain relative references",
      instructions:
        "In 2–4 sentences, explain the difference between relative and absolute cell references and when you would use each.",
      max_score: 10,
      config: { multiline: true, placeholder: "Write your answer here..." },
      template: {},
    },
    {
      type: "sql",
      title: "Query student grades",
      instructions:
        "Write a SQL query that returns each student's name and average grade, ordered by average descending. Use the provided schema.",
      max_score: 20,
      config: {
        schemaSql: `
CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE grades (student_id INTEGER, score REAL);
INSERT INTO students VALUES (1, 'Ana'), (2, 'Mark'), (3, 'Lea');
INSERT INTO grades VALUES (1, 90), (1, 80), (2, 70), (2, 75), (3, 95), (3, 85);
        `.trim(),
        starterQuery: "SELECT ...",
      },
      template: {},
    },
    {
      type: "web_dev",
      title: "Build a simple profile card",
      instructions:
        "Using HTML and CSS (JS optional), create a profile card with a name, role, and a primary button. Preview updates live on the right.",
      max_score: 20,
      config: {
        starterHtml:
          '<div class="card">\n  <h1>Your Name</h1>\n  <p>Student</p>\n  <button>Contact</button>\n</div>',
        starterCss:
          "body { font-family: system-ui; display: grid; place-items: center; min-height: 100vh; background: #f3f4f6; }\n.card { background: white; padding: 24px; border-radius: 12px; width: 280px; box-shadow: 0 8px 24px rgba(0,0,0,.08); }\nh1 { margin: 0 0 8px; font-size: 22px; }\nbutton { margin-top: 12px; background: #217346; color: white; border: 0; padding: 8px 14px; border-radius: 8px; }",
        starterJs: "",
      },
      template: {},
    },
  ];

  for (let i = 0; i < tasks.length; i++) {
    const task = tasks[i];
    await sql(
      `insert into tasks (
        id, test_id, position, type, title, instructions, max_score, config, template
      ) values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb)`,
      [
        generateId("tsk"),
        testId,
        i,
        task.type,
        task.title,
        task.instructions,
        task.max_score,
        JSON.stringify(task.config),
        JSON.stringify(task.template),
      ],
    );
  }

  return { testId, accessCode };
}
