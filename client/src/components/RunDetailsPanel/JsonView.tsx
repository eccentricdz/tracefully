import { useState } from "react";

const CLAMP = 2000;

export function JsonView({ value }: { value: unknown }) {
  const [expanded, setExpanded] = useState(false);
  const text = JSON.stringify(value, null, 2) ?? "undefined";
  const isLong = text.length > CLAMP;

  return (
    <div>
      <pre className="overflow-x-auto whitespace-pre-wrap break-words border border-rule bg-tint/40 p-3 font-mono text-[11px] leading-relaxed">
        {expanded || !isLong ? text : `${text.slice(0, CLAMP)}…`}
      </pre>
      {isLong && (
        <button
          type="button"
          className="mt-1 font-sans text-[11px] underline"
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded
            ? "show less"
            : `show all ${text.length.toLocaleString("en-US")} characters`}
        </button>
      )}
    </div>
  );
}
