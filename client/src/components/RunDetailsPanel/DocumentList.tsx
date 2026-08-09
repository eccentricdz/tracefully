import { useState } from "react";
import { JsonView } from "./JsonView";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Retrieval is where wrong answers usually start, so the source and the actual
 * retrieved text both need to be readable — a retriever returning three
 * documents about the wrong topic still returns HTTP 200.
 */
export function DocumentList({ value }: { value: unknown }) {
  if (!Array.isArray(value)) return <JsonView value={value} />;

  return (
    <ol className="space-y-3">
      {value.map((document, index) => (
        <li key={index}>
          <Document document={document} index={index} />
        </li>
      ))}
    </ol>
  );
}

function Document({ document, index }: { document: unknown; index: number }) {
  const [expanded, setExpanded] = useState(false);
  if (!isRecord(document)) return <JsonView value={document} />;

  const metadata = isRecord(document.metadata) ? document.metadata : {};
  const title =
    typeof metadata.title === "string" && metadata.title
      ? metadata.title
      : `Document ${index + 1}`;
  const source = typeof metadata.source === "string" ? metadata.source : null;
  const content =
    typeof document.page_content === "string" ? document.page_content : "";

  return (
    <div className="border-l-2 border-rule pl-3">
      <p className="font-sans text-xs">{title}</p>
      {source && (
        <a
          href={source}
          target="_blank"
          rel="noreferrer"
          className="block truncate font-mono text-[10px] text-ink-muted underline"
        >
          {source}
        </a>
      )}
      <p
        className={`mt-1 whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed ${
          expanded ? "" : "line-clamp-3"
        }`}
      >
        {content}
      </p>
      <button
        type="button"
        className="mt-1 font-sans text-[11px] underline"
        onClick={() => setExpanded((prev) => !prev)}
      >
        {expanded ? "collapse" : "expand"}
      </button>
    </div>
  );
}
