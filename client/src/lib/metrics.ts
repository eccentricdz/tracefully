import type { RunNode, RunStatus } from "../types";

// Timestamps carry no timezone designator, so they are read as UTC. Every one is
// read the same way, which leaves durations and ordering unaffected.
export function parseTimestamp(timestamp: string): number {
  return Date.parse(timestamp.endsWith("Z") ? timestamp : `${timestamp}Z`);
}

// Sliced, not reformatted: with no designator there is no zone to convert from,
// so Intl.DateTimeFormat would assume one and shift every time it displays.
export function clockTime(timestamp: string): string {
  return timestamp.slice(11, 23);
}

export interface TimeEnvelope {
  startMs: number;
  endMs: number;
  durationMs: number;
}

// min(start) to max(end) across every run, not the root's own window. A parent's
// timestamps are written as it opens and closes and need not bracket the work
// beneath it; scaling against a window narrower than its subtree would give
// children negative offsets, off the left edge of the gutter.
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

// `status` and `end_time` can disagree: a recorded error wins, and otherwise a
// missing end_time means still running. Built to the type, not to the sample.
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

// Summed from the llm runs, the only ones a model bills, rather than read off the
// root, whose reported total can undercount its own subtree. That figure is kept
// as `reportedTokens` so the UI can disclose the gap instead of hiding it.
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

// Built once, because each of these runs on every visible row, and delegated to
// Intl so grouping, the currency symbol and percent scaling are not hand-rolled.
// Cost spans two decimals to six: the floor a dollar reads at, the ceiling a
// single model call needs. Intl.DurationFormat cannot stand in for formatDuration
// below: it renders a duration as a list of units, "14s 802ms", never as one
// figure scaled to a chosen unit, which is what a dense column of rows needs.
const nf = (options: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat("en-US", options);
const integerFormat = nf({ maximumFractionDigits: 0 });
const secondsFormat = nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percentFormat = nf({ style: "percent" });
const costFormat = nf({
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 6,
});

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
