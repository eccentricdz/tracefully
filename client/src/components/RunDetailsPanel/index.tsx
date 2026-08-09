import { useState } from "react";
import {
  effectiveStatus,
  formatCost,
  formatDuration,
  formatTokens,
  runDuration,
} from "../../lib/metrics";
import type { FetchState, RunContent, RunNode } from "../../types";
import { ErrorDisplay } from "./ErrorDisplay";
import { InputsOutputs } from "./InputsOutputs";
import { JsonView } from "./JsonView";

interface RunDetailsPanelProps {
  run: RunNode | null;
  content: FetchState<RunContent> | null;
  onRetry: () => void;
}

export function RunDetailsPanel({
  run,
  content,
  onRetry,
}: RunDetailsPanelProps) {
  const [showRaw, setShowRaw] = useState(false);

  if (!run || !content) {
    return (
      <div className="tv-details p-6">
        <p className="font-sans text-sm text-ink-muted">
          Select a run to read its inputs and outputs.
        </p>
      </div>
    );
  }

  return (
    <div
      className="tv-details"
      style={{
        ["--details-accent" as string]: `var(--type-${run.run_type}, var(--ink))`,
      }}
    >
      <header className="tv-details-header">
        <p className="tv-details-title">{run.name}</p>
        <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-sans text-[11px] text-ink-muted">
          <Field label="type" value={run.run_type} accent />
          <Field label="status" value={effectiveStatus(run)} />
          <Field label="duration" value={formatDuration(runDuration(run))} />
          <Field label="tokens" value={formatTokens(run.total_tokens)} />
          <Field label="cost" value={formatCost(run.total_cost)} />
          <Field label="id" value={run.id} />
        </dl>
      </header>

      <div className="tv-details-body">
        {run.error && <ErrorDisplay error={run.error} />}

        {content.status === "loading" && (
          <div className="space-y-2" aria-busy="true">
            {[80, 95, 60].map((width) => (
              <div
                key={width}
                className="h-3 animate-pulse bg-tint"
                style={{ width: `${width}%` }}
              />
            ))}
          </div>
        )}

        {content.status === "empty" && (
          <p className="font-sans text-xs text-ink-muted">
            No payload was recorded for this run. This trace stores inputs and
            outputs for only three of its 49 runs.
          </p>
        )}

        {content.status === "error" && (
          <div className="font-sans text-xs" style={{ color: "var(--error)" }}>
            <p className="mb-2">
              Could not load this payload: {content.message}
            </p>
            <button type="button" className="underline" onClick={onRetry}>
              Try again
            </button>
          </div>
        )}

        {content.status === "success" && (
          <>
            <div className="tv-view-toggle">
              {[false, true].map((raw) => (
                <button
                  key={String(raw)}
                  type="button"
                  aria-pressed={showRaw === raw}
                  onClick={() => setShowRaw(raw)}
                >
                  {raw ? "raw json" : "formatted"}
                </button>
              ))}
            </div>

            {showRaw ? (
              <JsonView value={content.data} />
            ) : (
              <>
                <InputsOutputs
                  label="inputs"
                  payload={content.data.inputs}
                  runType={run.run_type}
                />
                <InputsOutputs
                  label="outputs"
                  payload={content.data.outputs}
                  runType={run.run_type}
                />
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="min-w-0 basis-[calc(50%-0.5rem)]">
      <dt className="tv-label">{label}</dt>
      <dd
        className={
          accent
            ? "truncate font-mono tv-details-type"
            : "truncate font-mono text-ink"
        }
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}
