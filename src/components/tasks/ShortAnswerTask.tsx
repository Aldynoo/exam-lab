"use client";

import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";

type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  readOnly?: boolean;
};

export default function ShortAnswerTask({
  value,
  onChange,
  placeholder,
  multiline = true,
  readOnly,
}: Props) {
  if (multiline) {
    return (
      <div className="p-4">
        <Textarea
          value={value}
          readOnly={readOnly}
          placeholder={placeholder || "Type your answer..."}
          className="min-h-[220px]"
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    );
  }
  return (
    <div className="p-4">
      <Input
        value={value}
        readOnly={readOnly}
        placeholder={placeholder || "Type your answer..."}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
