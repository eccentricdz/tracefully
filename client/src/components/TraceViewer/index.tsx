import { useMemo, useState } from "react";
import { useRunContent } from "../../hooks/useRunContent";
import { useTraceTree } from "../../hooks/useTraceTree";
import { useUrlState } from "../../hooks/useUrlState";
import { buildTree, collapsibleIds, flattenVisible } from "../../lib/tree";
import { timeEnvelope } from "../../lib/metrics";
import type { RunNode } from "../../types";
import { RunDetailsPanel } from "../RunDetailsPanel";
import { TraceTree } from "../TraceTree";

// Hoisted so the pre-success identity is stable and the memos below run once.
const NO_RUNS: RunNode[] = [];

export function TraceViewer() {
  const { state, reload } = useTraceTree();
  const { selectedId, setSelectedId } = useUrlState();
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(
    new Set(),
  );

  const runs = state.status === "success" ? state.data : NO_RUNS;
  const roots = useMemo(() => buildTree(runs), [runs]);
  const envelope = useMemo(() => timeEnvelope(runs), [runs]);
  const rows = useMemo(
    () => flattenVisible(roots, collapsedIds),
    [roots, collapsedIds],
  );

  const selectedRun = useMemo(
    () => runs.find((run) => run.id === selectedId) ?? null,
    [runs, selectedId],
  );
  const content = useRunContent(selectedRun ? selectedRun.id : null);

  const toggle = (id: string) =>
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  if (state.status === "loading") {
    return <SkeletonRows />;
  }

  if (state.status === "error" || state.status === "empty") {
    return (
      <div className="border border-rule p-6 text-sm">
        <p className="mb-3">
          Could not load the trace
          {state.status === "error" ? `: ${state.message}` : "."}
        </p>
        <button
          type="button"
          className="underline"
          onClick={() => void reload()}
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden pl-3 pt-3">
        <div className="mb-2 flex shrink-0 gap-3 font-sans text-[11px] text-ink-muted">
          <button
            type="button"
            className="underline"
            onClick={() => setCollapsedIds(new Set())}
          >
            expand all
          </button>
          <button
            type="button"
            className="underline"
            onClick={() => setCollapsedIds(new Set(collapsibleIds(roots)))}
          >
            collapse all
          </button>
        </div>
        <TraceTree
          rows={rows}
          envelope={envelope}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onToggle={toggle}
        />
      </section>

      <aside className="tv-pane w-[26rem] shrink-0 overflow-auto border-l border-rule px-6 pt-3 pb-6">
        <RunDetailsPanel
          run={selectedRun}
          content={content.state}
          onRetry={content.retry}
        />
      </aside>
    </div>
  );
}

/** The API delays every response by a second, so the skeleton is always seen. */
function SkeletonRows() {
  return (
    <div className="space-y-1" aria-busy="true" aria-label="Loading trace">
      {Array.from({ length: 12 }, (_, row) => (
        <div
          key={row}
          className="h-[var(--row-height)] animate-pulse border-b border-rule bg-tint"
          style={{ width: `${92 - row * 3}%` }}
        />
      ))}
    </div>
  );
}
