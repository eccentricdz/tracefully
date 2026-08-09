import { TreeNode } from "./TreeNode";
import type { TimeEnvelope } from "../../lib/metrics";
import type { VisibleRow } from "../../types";

interface TraceTreeProps {
  rows: VisibleRow[];
  envelope: TimeEnvelope;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
}

const COLUMNS = [
  { key: "run", label: "run", className: "tv-name-cell" },
  { key: "duration", label: "duration", className: "tv-num" },
  { key: "tokens", label: "tokens", className: "tv-num" },
  { key: "cost", label: "cost", className: "tv-num" },
  { key: "timeline", label: "timeline", className: "tv-gutter" },
] as const;

export function TraceTree({
  rows,
  envelope,
  selectedId,
  onSelect,
  onToggle,
}: TraceTreeProps) {
  // Header sits outside the scrollport so rows cannot paint through it —
  // sticky + bg was still bleeding under the labels on scroll.
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="tv-grid shrink-0 border-b border-rule pb-2 font-sans text-[10px] uppercase tracking-wide text-ink-muted">
        {COLUMNS.map((column) => (
          <div
            key={column.key}
            className={
              column.key === "run" || column.key === "timeline"
                ? column.className
                : `${column.className} justify-end`
            }
          >
            {column.label}
          </div>
        ))}
      </div>

      <div
        role="tree"
        aria-label="Trace runs"
        className="tv-pane min-h-0 flex-1 overflow-auto pb-6"
      >
        {rows.map((row) => (
          <TreeNode
            key={row.run.id}
            row={row}
            envelope={envelope}
            isSelected={row.run.id === selectedId}
            onSelect={onSelect}
            onToggle={onToggle}
          />
        ))}
      </div>
    </div>
  );
}
