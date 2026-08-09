import { cn } from "../../lib/cn";
import {
  clockTime,
  formatDuration,
  parseTimestamp,
  type TimeEnvelope,
} from "../../lib/metrics";
import type { RunNode } from "../../types";

// Scaled against the whole envelope, not the parent: parent-relative bars fill
// the column evenly but erase the cross-subtree concurrency the gutter exists to show.
export function TimingBar({
  run,
  envelope,
}: {
  run: RunNode;
  envelope: TimeEnvelope;
}) {
  const total = envelope.durationMs || 1;
  const startMs = parseTimestamp(run.start_time);
  // A run with no end_time is still going, so its bar runs to the envelope edge.
  const endMs = run.end_time ? parseTimestamp(run.end_time) : envelope.endMs;

  const left = ((startMs - envelope.startMs) / total) * 100;
  const width = (Math.max(endMs - startMs, 0) / total) * 100;

  const title = [
    formatDuration(endMs - startMs),
    `${clockTime(run.start_time)} → ${
      run.end_time ? clockTime(run.end_time) : "running"
    }`,
  ].join(" · ");

  return (
    <div className="tv-gutter" title={title}>
      <span
        className={cn("tv-bar", !run.end_time && "tv-bar-pending")}
        style={{
          left: `${left}%`,
          width: `${width}%`,
          ["--bar" as string]: `var(--type-${run.run_type}, var(--ink-muted))`,
        }}
      />
    </div>
  );
}
