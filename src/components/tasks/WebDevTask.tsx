"use client";

import { useMemo, useState } from "react";
import Editor from "@monaco-editor/react";

type Props = {
  html: string;
  css: string;
  js: string;
  onChange: (next: { html: string; css: string; js: string }) => void;
  readOnly?: boolean;
};

type Tab = "html" | "css" | "js";

export default function WebDevTask({
  html,
  css,
  js,
  onChange,
  readOnly,
}: Props) {
  const [tab, setTab] = useState<Tab>("html");

  const srcDoc = useMemo(
    () => `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>${css}</style>
</head>
<body>
${html}
<script>
try { ${js} } catch (e) { console.error(e); }
</script>
</body>
</html>`,
    [html, css, js],
  );

  const value = tab === "html" ? html : tab === "css" ? css : js;
  const language = tab === "html" ? "html" : tab === "css" ? "css" : "javascript";

  return (
    <div className="grid h-full min-h-[420px] grid-cols-1 gap-3 p-3 lg:grid-cols-2">
      <div className="flex flex-col overflow-hidden rounded-lg border border-slate-200">
        <div className="flex gap-1 border-b border-slate-200 bg-slate-50 p-1">
          {(["html", "css", "js"] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded px-3 py-1.5 text-xs font-semibold uppercase ${
                tab === t
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="min-h-[280px] flex-1">
          <Editor
            height="100%"
            language={language}
            theme="vs"
            value={value}
            options={{
              readOnly,
              minimap: { enabled: false },
              fontSize: 14,
              automaticLayout: true,
            }}
            onChange={(v) => {
              const next = v ?? "";
              if (tab === "html") onChange({ html: next, css, js });
              else if (tab === "css") onChange({ html, css: next, js });
              else onChange({ html, css, js: next });
            }}
          />
        </div>
      </div>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium uppercase tracking-wide text-slate-500">
          Live preview
        </div>
        <iframe
          title="Web preview"
          className="h-[calc(100%-36px)] min-h-[320px] w-full bg-white"
          sandbox="allow-scripts"
          srcDoc={srcDoc}
        />
      </div>
    </div>
  );
}
