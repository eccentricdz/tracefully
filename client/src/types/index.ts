// Mirrors the server's run shape. `total_tokens` and `total_cost` are optional and
// nullable because cost is only recorded where a model was billed — never for
// retrievers or parsers, and for chains only when a metered call ran beneath them.
// Absent must render as "—"; coercing to 0 would assert the work was free.
export interface RunNode {
  name: string;
  run_type: string;
  start_time: string;
  end_time: string | null;
  error: string | null;
  parent_run_id: string | null;
  trace_id: string;
  parent_run_ids: string[];
  total_tokens?: number | null;
  total_cost?: number | null;
  id: string;
  status: string;
}

// Payloads have no single schema — retrievers return documents, model calls return
// messages, chains return graph state. `any` is honest here; narrowing happens at render.
export interface RunContent {
  id: string;
  inputs: Record<string, any>;
  outputs: Record<string, any>;
}

export type RunStatus = "success" | "error" | "pending";

/** A node in the tree assembled from the flat, unordered run array. */
export interface RunTreeNode {
  run: RunNode;
  children: RunTreeNode[];
  depth: number;
}

/** One row of the flattened, filtered, expansion-aware render list. */
export interface VisibleRow {
  run: RunNode;
  depth: number;
  hasChildren: boolean;
  isCollapsed: boolean;
  /** Retained as a filter match's ancestor rather than matching itself. */
  isContextOnly: boolean;
}

export interface FilterState {
  query: string;
  /** Empty means no constraint, not "none selected". */
  runTypes: string[];
  statuses: string[];
}

/**
 * `empty` is distinct from `error` on purpose: a 404 from the run-content endpoint
 * means no payload was recorded for that run, which is the common case, not a failure.
 */
export type FetchState<T> =
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "empty" }
  | { status: "error"; message: string };
