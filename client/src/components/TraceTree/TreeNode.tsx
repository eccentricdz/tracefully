import { ChevronRight } from "lucide-react";
import { cn } from "../../lib/cn";
import {
  formatCost,
  formatDuration,
  formatTokens,
  runDuration,
  type TimeEnvelope,
} from "../../lib/metrics";
import type { VisibleRow } from "../../types";
import { RunTypeBadge, StatusDot } from "./RunTypeBadge";
import { TimingBar } from "./TimingBar";

interface TreeNodeProps {
  row: VisibleRow;
  envelope: TimeEnvelope;
  isSelected: boolean;
  isUnderSelection: boolean;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
}

// Renders a row that was already resolved: filtering, ordering, depth and
// expansion are decided upstream, so nothing here traverses the tree.
export function TreeNode({
  row, envelope, isSelected, isUnderSelection, onSelect, onToggle,
}: TreeNodeProps) {
  const { run, depth, hasChildren, isCollapsed, isContextOnly } = row;

  return (
    <div
      role="treeitem"
      aria-level={depth + 1}
      aria-selected={isSelected}
      aria-expanded={hasChildren ? !isCollapsed : undefined}
      onClick={() => onSelect(run.id)}
      className={cn(
        "tv-grid tv-row",
        isSelected && "tv-row-selected",
        isUnderSelection && "tv-row-branch",
        isContextOnly && "tv-row-context",
      )}
      style={
        isSelected
          ? {
              ["--row-accent" as string]: `var(--type-${run.run_type}, var(--ink))`,
            }
          : undefined
      }
    >
      <div className="tv-name-cell">
        {/* One hairline guide per level, so nesting reads as a rule. */}
        {Array.from({ length: depth }, (_, level) => (
          <span key={level} className="tv-indent" aria-hidden="true" />
        ))}

        {hasChildren ? (
          <button
            type="button"
            className="tv-toggle"
            onClick={(e) => {
              e.stopPropagation();
              onToggle(run.id);
            }}
            aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${run.name}`}
          >
            <ChevronRight
              className={cn("size-4", !isCollapsed && "rotate-90")}
              strokeWidth={2}
              aria-hidden
            />
          </button>
        ) : (
          // Holds the toggle's width so leaf names stay on the depth grid.
          <span className="tv-toggle" aria-hidden="true" />
        )}

        <button type="button" className="tv-name">
          <StatusDot run={run} />
          <span className="tv-name-text font-mono text-xs">{run.name}</span>
          <RunTypeBadge runType={run.run_type} isSelected={isSelected} />
        </button>
      </div>

      <div className="tv-num font-mono">{formatDuration(runDuration(run))}</div>
      <div className="tv-num font-mono">{formatTokens(run.total_tokens)}</div>
      <div className="tv-num font-mono">{formatCost(run.total_cost)}</div>
      <TimingBar run={run} envelope={envelope} depth={depth} />
    </div>
  );
}
