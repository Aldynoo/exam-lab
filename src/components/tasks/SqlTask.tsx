"use client";

import { useMemo, useState } from "react";
import Editor from "@monaco-editor/react";
import { Button } from "@/components/ui/button";

type Props = {
  schemaSql: string;
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
};

type QueryResult = {
  columns: string[];
  values: unknown[][];
  error?: string;
};

export default function SqlTask({
  schemaSql,
  value,
  onChange,
  readOnly,
}: Props) {
  const [result, setResult] = useState<QueryResult | null>(null);
  const [running, setRunning] = useState(false);

  const schemaPreview = useMemo(
    () =>
      schemaSql
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .join("\n"),
    [schemaSql],
  );

  async function runQuery() {
    setRunning(true);
    try {
      const initSqlJs = (await import("sql.js")).default;
      const SQL = await initSqlJs({
        locateFile: (file) => `https://sql.js.org/dist/${file}`,
      });
      const db = new SQL.Database();
      db.run(schemaSql);
      const rows = db.exec(value);
      if (!rows.length) {
        setResult({ columns: [], values: [] });
      } else {
        setResult({
          columns: rows[0].columns,
          values: rows[0].values as unknown[][],
        });
      }
      db.close();
    } catch (error) {
      setResult({
        columns: [],
        values: [],
        error: error instanceof Error ? error.message : "Query failed",
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="grid h-full min-h-[420px] grid-cols-1 gap-3 p-3 lg:grid-cols-2">
      <div className="flex flex-col overflow-hidden rounded-lg border border-slate-200">
        <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium uppercase tracking-wide text-slate-500">
          Your SQL
        </div>
        <div className="min-h-[240px] flex-1">
          <Editor
            height="100%"
            defaultLanguage="sql"
            theme="vs"
            value={value}
            options={{
              readOnly,
              minimap: { enabled: false },
              fontSize: 14,
              automaticLayout: true,
            }}
            onChange={(v) => onChange(v ?? "")}
          />
        </div>
        {!readOnly && (
          <div className="border-t border-slate-200 p-2">
            <Button size="sm" onClick={runQuery} disabled={running}>
              {running ? "Running…" : "Run query"}
            </Button>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-3 overflow-auto">
        <div className="rounded-lg border border-slate-200 bg-slate-950 p-3 text-xs text-emerald-300">
          <div className="mb-2 text-[10px] uppercase tracking-wide text-slate-400">
            Provided schema
          </div>
          <pre className="whitespace-pre-wrap font-mono">{schemaPreview}</pre>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
            Result
          </div>
          {result?.error ? (
            <p className="text-sm text-red-600">{result.error}</p>
          ) : result ? (
            result.columns.length === 0 ? (
              <p className="text-sm text-slate-500">Query returned no rows.</p>
            ) : (
              <div className="overflow-auto">
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr>
                      {result.columns.map((c) => (
                        <th
                          key={c}
                          className="border-b border-slate-200 px-2 py-1 font-semibold text-slate-700"
                        >
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.values.map((row, i) => (
                      <tr key={i}>
                        {row.map((cell, j) => (
                          <td
                            key={j}
                            className="border-b border-slate-100 px-2 py-1 text-slate-800"
                          >
                            {String(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <p className="text-sm text-slate-500">
              Run your query to preview results. Answers are saved automatically.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
