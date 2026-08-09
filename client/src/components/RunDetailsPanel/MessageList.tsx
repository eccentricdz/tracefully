import type { NormalizedMessage } from "../../lib/normalizeMessages";
import { JsonView } from "./JsonView";

export function MessageList({ messages }: { messages: NormalizedMessage[] }) {
  if (messages.length === 0)
    return <p className="text-xs text-ink-muted">No messages.</p>;

  return (
    <ol className="space-y-2">
      {messages.map((message, index) => (
        <li
          key={index}
          className="tv-msg"
          data-role={message.role.toLowerCase()}
        >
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
