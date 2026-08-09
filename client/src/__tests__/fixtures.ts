import { traceTree } from "../../../server/src/data/traceTree";
import type { RunNode } from "../types";

/** The real 49-run trace, imported rather than copied so assertions stay authentic. */
export const real: RunNode[] = traceTree;

/**
 * A minimal valid run, for the contract-only states the real trace never
 * reaches: errors, runs still in flight, a parent id pointing at nothing.
 */
export function run(partial: Partial<RunNode> & Pick<RunNode, "id">): RunNode {
  return {
    name: "run",
    run_type: "chain",
    start_time: "2025-06-26T14:47:39.164120",
    end_time: "2025-06-26T14:47:39.264120",
    error: null,
    parent_run_id: null,
    trace_id: "trace",
    parent_run_ids: [],
    status: "success",
    ...partial,
  };
}
