export interface NormalizedMessage {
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
