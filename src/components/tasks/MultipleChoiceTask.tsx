"use client";

type Question = {
  id: string;
  prompt: string;
  options: { id: string; text: string }[];
  allowMultiple?: boolean;
};

type Props = {
  questions: Question[];
  value: Record<string, string | string[]>;
  onChange: (value: Record<string, string | string[]>) => void;
  readOnly?: boolean;
};

export default function MultipleChoiceTask({
  questions,
  value,
  onChange,
  readOnly,
}: Props) {
  return (
    <div className="space-y-6 p-4">
      {questions.map((q, index) => {
        const selected = value[q.id];
        return (
          <div key={q.id} className="space-y-3">
            <p className="font-medium text-slate-900">
              {index + 1}. {q.prompt}
            </p>
            <div className="space-y-2">
              {q.options.map((opt) => {
                const checked = q.allowMultiple
                  ? Array.isArray(selected) && selected.includes(opt.id)
                  : selected === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-sm ${
                      checked
                        ? "border-excel-500 bg-excel-50"
                        : "border-slate-200 bg-white"
                    } ${readOnly ? "opacity-80" : "cursor-pointer hover:border-excel-400"}`}
                  >
                    <input
                      type={q.allowMultiple ? "checkbox" : "radio"}
                      name={q.id}
                      disabled={readOnly}
                      checked={!!checked}
                      onChange={() => {
                        if (readOnly) return;
                        if (q.allowMultiple) {
                          const current = Array.isArray(selected)
                            ? selected
                            : [];
                          const next = current.includes(opt.id)
                            ? current.filter((id) => id !== opt.id)
                            : [...current, opt.id];
                          onChange({ ...value, [q.id]: next });
                        } else {
                          onChange({ ...value, [q.id]: opt.id });
                        }
                      }}
                    />
                    <span>{opt.text}</span>
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
