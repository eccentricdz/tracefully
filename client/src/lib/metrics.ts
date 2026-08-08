import type { RunNode, RunStatus } from "../types";

/**
 * Timestamps arrive as `YYYY-MM-DDTHH:MM:SS.ffffff` with no timezone
 * designator, so they are read as UTC. Durations and ordering are unaffected by
 * the choice since the interpretation is uniform.
 */
export function parseTimestamp(timestamp: string): number {
  return Date.parse(timestamp.endsWith("Z") ? timestamp : `${timestamp}Z`);
}

/**
 * Wall-clock portion, sliced rather than reformatted. Without a designator there
 * is no zone to convert from, so `Intl.DateTimeFormat` would have to assume one
 * and would silently shift every timestamp by the viewer's offset.
 */
export function clockTime(timestamp: string): string {
  return timestamp.slice(11, 23);
}

export interface TimeEnvelope {
  startMs: number;
  endMs: number;
  durationMs: number;
}

/**
 * The envelope spans min(start) to max(end) across every run rather than the
 * root's own window. A parent's timestamps are written by the tracer when it
 * opens and closes, which need not bracket the work beneath it; here the root's
 * window is narrower than its subtree, so scaling bars against it would yield
 * negative offsets and rows running off the left edge of the gutter.
 */
export function timeEnvelope(runs: RunNode[]): TimeEnvelope {
  let startMs = Number.POSITIVE_INFINITY;
  let endMs = Number.NEGATIVE_INFINITY;

  for (const run of runs) {
    startMs = Math.min(startMs, parseTimestamp(run.start_time));
    if (run.end_time) endMs = Math.max(endMs, parseTimestamp(run.end_time));
  }

  if (!Number.isFinite(startMs)) return { startMs: 0, endMs: 0, durationMs: 0 };
  if (!Number.isFinite(endMs)) endMs = startMs;

  return { startMs, endMs, durationMs: endMs - startMs };
}

/** Null while a run is still going, so callers cannot mistake it for instant. */
export function runDuration(run: RunNode): number | null {
  if (!run.end_time) return null;
  return parseTimestamp(run.end_time) - parseTimestamp(run.start_time);
}

/**
 * `status` and `end_time` can disagree. A recorded error wins; otherwise a
 * missing end_time means still running. Built to the type contract, since the
 * fixture only ever reports success.
 */
export function effectiveStatus(run: RunNode): RunStatus {
  if (run.error || run.status === "error") return "error";
  if (!run.end_time || run.status === "pending") return "pending";
  return "success";
}

export interface TraceRollup {
  runCount: number;
  llmCount: number;
  tokens: number;
  cost: number | null;
  /** What the root claims, kept so the UI can disclose the discrepancy. */
  reportedTokens: number | null;
  topTokenRun: RunNode | null;
  topTokenShare: number;
}

/**
 * Totals are summed from the llm runs, the only ones a model bills, rather than
 * read off the root. A parent's reported total is whatever the tracer recorded
 * when it closed and can undercount its own subtree, so the root's figure is
 * surfaced separately as `reportedTokens` to be disclosed, not trusted.
 */
export function rollup(runs: RunNode[]): TraceRollup {
  const llmRuns = runs.filter((run) => run.run_type === "llm");
  const tokens = llmRuns.reduce((sum, run) => sum + (run.total_tokens ?? 0), 0);

  const costed = llmRuns.filter((run) => run.total_cost != null);
  const cost = costed.length
    ? costed.reduce((sum, run) => sum + (run.total_cost ?? 0), 0)
    : null;

  const topTokenRun = llmRuns.reduce<RunNode | null>(
    (best, run) =>
      (run.total_tokens ?? 0) > (best?.total_tokens ?? 0) ? run : best,
    null,
  );

  return {
    runCount: runs.length,
    llmCount: llmRuns.length,
    tokens,
    cost,
    reportedTokens:
      runs.find((run) => run.parent_run_id === null)?.total_tokens ?? null,
    topTokenRun,
    topTokenShare: tokens > 0 ? (topTokenRun?.total_tokens ?? 0) / tokens : 0,
  };
}

// Formatters are built once at module scope, not per call: every one of them
// runs on each visible row. `Intl` also carries the grouping, currency symbol
// and percent scaling that string concatenation would otherwise hand-roll.
const integerFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});
const secondsFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
// Two decimals is the floor a dollar amount reads at, six the ceiling a single
// model call needs. `Intl.DurationFormat` is deliberately unused: it renders
// "14s 802ms" rather than a single scaled figure, and is absent from the Node
// version the tests run under.
const costFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 6,
});
const percentFormat = new Intl.NumberFormat("en-US", { style: "percent" });

/** One unit, chosen per value: sub-second work reads in ms, the rest in s. */
export function formatDuration(ms: number | null): string {
  if (ms == null) return "—";
  return ms < 1000
    ? `${integerFormat.format(ms)}ms`
    : `${secondsFormat.format(ms / 1000)}s`;
}

export function formatTokens(tokens: number | null | undefined): string {
  return tokens == null ? "—" : integerFormat.format(tokens);
}

/** A null cost is unknown, not free, so it never renders as $0. */
export function formatCost(cost: number | null | undefined): string {
  if (cost == null) return "—";
  // An explicit zero is exact, and "$0.00" would imply rounding hid something.
  if (cost === 0) return "$0";
  return costFormat.format(cost);
}

export function formatPercent(fraction: number): string {
  return percentFormat.format(fraction);
}
