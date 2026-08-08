import { describe, expect, it } from "vitest";
import { traceTree } from "../../../server/src/data/traceTree";
import {
  clockTime,
  effectiveStatus,
  formatCost,
  formatDuration,
  formatPercent,
  formatTokens,
  parseTimestamp,
  rollup,
  runDuration,
  timeEnvelope,
} from "../lib/metrics";
import type { RunNode } from "../types";

const real: RunNode[] = traceTree;
const root = real.find((r) => r.parent_run_id === null)!;

function run(partial: Partial<RunNode> & Pick<RunNode, "id">): RunNode {
  return {
    name: "run",
    run_type: "chain",
    start_time: "2025-06-26T14:47:39.164120",
    end_time: "2025-06-26T14:47:39.264120",
    error: null,
    parent_run_id: null,
    trace_id: "trace",
    parent_run_ids: [],
    total_tokens: 0,
    total_cost: null,
    status: "success",
    ...partial,
  };
}

describe("timeEnvelope", () => {
  // The root reports a 6.29s window, but all five of its children start before
  // it and `respond` ends 1.07ms after it. Its start and end are byte-identical
  // to the final ChatOpenAI run — the only exact collision in the trace — so the
  // window was copied from that leaf. Deriving the envelope from the root would
  // produce negative offsets and bars running off the left edge of the gutter.
  it("spans every run rather than trusting the root's window", () => {
    const envelope = timeEnvelope(real);
    const rootWindow =
      parseTimestamp(root.end_time!) - parseTimestamp(root.start_time);

    expect(rootWindow).toBe(6290);
    expect(envelope.durationMs).toBe(14802);
    expect(envelope.startMs).toBeLessThan(parseTimestamp(root.start_time));
  });

  it("survives an empty trace without producing NaN", () => {
    expect(timeEnvelope([])).toEqual({ startMs: 0, endMs: 0, durationMs: 0 });
  });

  it("treats a still-running run as extending to the envelope end", () => {
    const envelope = timeEnvelope([
      run({ id: "done", end_time: "2025-06-26T14:47:41.000000" }),
      run({ id: "running", end_time: null }),
    ]);

    expect(envelope.endMs).toBe(parseTimestamp("2025-06-26T14:47:41.000000"));
  });
});

describe("rollup", () => {
  // The root reports 12,995 tokens; the five llm runs sum to 13,778. The root
  // under-reports by the 783 tokens spent on planning and query generation.
  it("computes tokens from the llm leaves instead of trusting the root", () => {
    const totals = rollup(real);

    expect(totals.reportedTokens).toBe(12995);
    expect(totals.tokens).toBe(13778);
    expect(totals.llmCount).toBe(5);
    expect(totals.runCount).toBe(49);
  });

  it("identifies the run that dominates the token spend", () => {
    const totals = rollup(real);

    expect(totals.topTokenRun?.name).toBe("ChatOpenAI");
    expect(totals.topTokenRun?.total_tokens).toBe(12995);
    expect(formatPercent(totals.topTokenShare)).toBe("94%");
  });

  it("keeps cost null rather than zero when nothing reports a cost", () => {
    const totals = rollup([
      run({ id: "a", run_type: "llm", total_cost: null }),
    ]);

    expect(totals.cost).toBeNull();
  });

  it("sums cost only across runs that report one", () => {
    const totals = rollup([
      run({ id: "a", run_type: "llm", total_cost: 0.001 }),
      run({ id: "b", run_type: "llm", total_cost: null }),
    ]);

    expect(totals.cost).toBeCloseTo(0.001, 10);
  });
});

describe("runDuration and effectiveStatus", () => {
  it("returns null for a run that has not ended", () => {
    expect(runDuration(run({ id: "a", end_time: null }))).toBeNull();
  });

  it("reads a missing end_time as still running, not as bad data", () => {
    expect(effectiveStatus(run({ id: "a", end_time: null }))).toBe("pending");
  });

  it("reports an error whenever one is recorded, whatever the status says", () => {
    expect(
      effectiveStatus(run({ id: "a", error: "boom", status: "success" })),
    ).toBe("error");
    expect(effectiveStatus(run({ id: "b", status: "error" }))).toBe("error");
  });

  it("finds every run in the fixture successful", () => {
    expect(real.every((r) => effectiveStatus(r) === "success")).toBe(true);
  });
});

describe("formatters", () => {
  it("never renders a null cost as zero", () => {
    expect(formatCost(null)).toBe("—");
    expect(formatCost(undefined)).toBe("—");
    expect(formatCost(0)).toBe("$0");
    expect(formatCost(0.0057812)).toBe("$0.005781");
  });

  it("never renders missing tokens as zero", () => {
    expect(formatTokens(null)).toBe("—");
    expect(formatTokens(0)).toBe("0");
    expect(formatTokens(13778)).toBe("13,778");
  });

  it("switches from milliseconds to seconds at one second", () => {
    expect(formatDuration(null)).toBe("—");
    expect(formatDuration(734)).toBe("734ms");
    expect(formatDuration(14802)).toBe("14.80s");
  });

  // Money and time are grouped and bounded to two decimals at scale rather than
  // padded to the six a single model call needs, so a long trace or a whole-run
  // total stays scannable.
  it("keeps large magnitudes readable instead of padding fractions", () => {
    expect(formatCost(1234.5)).toBe("$1,234.50");
    expect(formatDuration(1234567)).toBe("1,234.57s");
    expect(formatTokens(12995)).toBe("12,995");
  });

  // Timestamps carry no timezone designator. Slicing avoids inventing one.
  it("shows wall-clock time without converting timezones", () => {
    expect(clockTime("2025-06-26T14:47:41.065810")).toBe("14:47:41.065");
  });
});
