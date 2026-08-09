import { cn } from "../../lib/cn";
import { effectiveStatus } from "../../lib/metrics";
import type { RunNode } from "../../types";

export function RunTypeBadge({
  runType,
  isSelected,
}: {
  runType: string;
  isSelected: boolean;
}) {
  return (
    <span
      className="flex-none font-sans text-[10px] uppercase tracking-wide"
      style={{
        color: isSelected
          ? "var(--ink)"
          : `var(--type-${runType}, var(--ink-muted))`,
      }}
    >
      {runType}
    </span>
  );
}

export function StatusDot({ run }: { run: RunNode }) {
  const status = effectiveStatus(run);

  return (
    <span
      className={cn("tv-status", `tv-status-${status}`)}
      role="img"
      aria-label={`Status: ${status}`}
      title={status}
    />
  );
}
