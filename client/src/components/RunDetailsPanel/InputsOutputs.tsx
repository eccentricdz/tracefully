import { DocumentList } from "./DocumentList";
import { JsonView } from "./JsonView";
import {
  MessageList,
  normalizeGenerations,
  normalizeMessages,
} from "./MessageList";

/**
 * There is no single payload schema, so run type decides which keys lead and in
 * what order, while each section picks its renderer from the key's known shape.
 * Anything unrecognised falls through to JSON rather than being dropped.
 */
const LEADING_KEYS: Record<string, string[]> = {
  llm: ["messages", "generations"],
  retriever: ["query", "documents"],
  chain: ["messages", "documents", "answer", "query"],
  parser: ["messages", "generations"],
};

function orderKeys(
  payload: Record<string, unknown>,
  runType: string,
): string[] {
  const leading = LEADING_KEYS[runType] ?? [];
  const present = Object.keys(payload);
  return [
    ...leading.filter((key) => present.includes(key)),
    ...present.filter((key) => !leading.includes(key)),
  ];
}

function Section({ name, value }: { name: string; value: unknown }) {
  if (name === "messages")
    return <MessageList messages={normalizeMessages(value)} />;
  if (name === "generations")
    return <MessageList messages={normalizeGenerations(value)} />;
  if (name === "documents") return <DocumentList value={value} />;
  if (typeof value === "string") {
    return (
      <p className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed">
        {value}
      </p>
    );
  }
  return <JsonView value={value} />;
}

export function InputsOutputs({
  label,
  payload,
  runType,
}: {
  label: string;
  payload: Record<string, unknown>;
  runType: string;
}) {
  const keys = orderKeys(payload, runType);

  return (
    <section>
      <h3 className="tv-label mb-2 border-b border-rule pb-1">{label}</h3>
      {keys.length === 0 ? (
        <p className="text-xs text-ink-muted">Empty.</p>
      ) : (
        <div className="space-y-4">
          {keys.map((key) => (
            <div key={key}>
              <p className="mb-1 font-mono text-[10px] text-ink-muted">{key}</p>
              <Section name={key} value={payload[key]} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
