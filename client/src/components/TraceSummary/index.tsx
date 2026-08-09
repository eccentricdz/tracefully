import {
  formatCost,
  formatDuration,
  formatTokens,
  rollup,
  timeEnvelope,
} from "../../lib/metrics";
import type { RunNode } from "../../types";

export function TraceSummary({ runs }: { runs: RunNode[] }) {
  if (runs.length === 0) return null;

  const envelope = timeEnvelope(runs);
  const totals = rollup(runs);

  return (
    <section className="shrink-0 border-b border-rule bg-ground pb-4 pt-5">
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        <Stat label="runs" value={String(totals.runCount)} />
        <Stat label="wall time" value={formatDuration(envelope.durationMs)} />
        <Stat label="tokens" value={formatTokens(totals.tokens)} />
        <Stat label="cost" value={formatCost(totals.cost)} />
      </dl>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="tv-label">{label}</dt>
      <dd className="font-mono text-lg leading-tight">{value}</dd>
    </div>
  );
}
