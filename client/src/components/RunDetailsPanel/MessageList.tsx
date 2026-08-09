/* eslint-disable react-refresh/only-export-components --
   Normalizers are co-located with the list that consumes them. */
import { JsonView } from "./JsonView";

interface NormalizedMessage {
  role: string;
  content: string;
  toolCalls: { name: string; args: unknown }[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function normalizeMessage(raw: unknown): NormalizedMessage | null {
  if (!isRecord(raw)) return null;

  // LangChain serialises messages as {lc, type: "constructor", kwargs: {...}}.
  // Unwrapping kwargs first matters: the outer `type` is "constructor" while the
  // real role ("system", "human", "ai") lives inside.
  const body = isRecord(raw.kwargs) ? raw.kwargs : raw;

  // Chain inputs use `role`; chain outputs and llm messages use `type`.
  const role =
    typeof body.type === "string"
      ? body.type
      : typeof body.role === "string"
        ? body.role
        : "message";

  const rawContent = body.content ?? body.text;
  const content =
    typeof rawContent === "string"
      ? rawContent
      : rawContent == null
        ? ""
        : JSON.stringify(rawContent, null, 2);

  const toolCalls = Array.isArray(body.tool_calls)
    ? body.tool_calls.filter(isRecord).map((call) => ({
        name: typeof call.name === "string" ? call.name : "tool",
        args: call.args ?? null,
      }))
    : [];

  return { role, content, toolCalls };
}

/**
 * `flat()` handles both nesting depths in one call: llm inputs are doubly nested
 * because the underlying batch API accepts multiple conversations, while chain
 * messages are a plain array, and flattening is a no-op on non-array elements.
 */
export function normalizeMessages(value: unknown): NormalizedMessage[] {
  if (!Array.isArray(value)) return [];
  return value
    .flat()
    .map(normalizeMessage)
    .filter((m): m is NormalizedMessage => m !== null);
}

/** Model output arrives as generations wrapping the message that matters. */
export function normalizeGenerations(value: unknown): NormalizedMessage[] {
  if (!Array.isArray(value)) return [];
  return value
    .flat()
    .filter(isRecord)
    .map((generation) => normalizeMessage(generation.message ?? generation))
    .filter((m): m is NormalizedMessage => m !== null);
}

export function MessageList({ messages }: { messages: NormalizedMessage[] }) {
  if (messages.length === 0)
    return <p className="text-xs text-ink-muted">No messages.</p>;

  return (
    <ol className="space-y-3">
      {messages.map((message, index) => (
        <li key={index} className="border-l-2 border-rule pl-3">
          <p className="tv-label">{message.role}</p>

          {message.content ? (
            <p className="mt-1 whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed">
              {message.content}
            </p>
          ) : (
            // A tool-calling model reply carries no prose at all.
            <p className="mt-1 font-sans text-[11px] italic text-ink-muted">
              No content — the model replied with a tool call.
            </p>
          )}

          {message.toolCalls.map((call, callIndex) => (
            <div key={callIndex} className="mt-2">
              <p className="font-mono text-[11px]">
                <span className="text-ink-muted">tool call </span>
                {call.name}
              </p>
              <JsonView value={call.args} />
            </div>
          ))}
        </li>
      ))}
    </ol>
  );
}
