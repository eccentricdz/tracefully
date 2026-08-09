import {
  formatCost,
  formatDuration,
  formatPercent,
  formatTokens,
  rollup,
  timeEnvelope,
} from "../../lib/metrics";
import type { RunNode } from "../../types";

export function TraceSummary({ runs }: { runs: RunNode[] }) {
  if (runs.length === 0) return null;

  const envelope = timeEnvelope(runs);
  const totals = rollup(runs);
  // The root reports fewer tokens than its llm descendants spend. Disclosing
  // the gap is more useful than silently preferring either number.
  const discrepancy =
    totals.reportedTokens != null && totals.reportedTokens !== totals.tokens
      ? totals.reportedTokens
      : null;

  return (
    <section className="shrink-0 border-b border-rule pb-4 pt-5">
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        <Stat label="runs" value={String(totals.runCount)} />
        <Stat label="wall time" value={formatDuration(envelope.durationMs)} />
        <Stat
          label="tokens"
          value={formatTokens(totals.tokens)}
          note={
            discrepancy != null
              ? `summed from ${totals.llmCount} model calls; the root reports ${formatTokens(discrepancy)}`
              : undefined
          }
        />
        <Stat label="cost" value={formatCost(totals.cost)} />
      </dl>

      {totals.topTokenRun && (
        <p className="mt-3 font-sans text-[11px] text-ink-muted">
          <span className="font-mono text-ink">{totals.topTokenRun.name}</span>{" "}
          alone accounts for {formatPercent(totals.topTokenShare)} of the token
          spend — it is the call that stuffs every retrieved document into the
          prompt.
        </p>
      )}
    </section>
  );
}

function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="tv-label">{label}</dt>
      <dd className="font-mono text-lg leading-tight">{value}</dd>
      {note && (
        <p className="mt-0.5 max-w-[22rem] font-sans text-[10px] text-ink-muted">
          {note}
        </p>
      )}
    </div>
  );
}
