import type { FetchState, RunContent, RunNode } from "../../types";

interface RunDetailsPanelProps {
  run: RunNode | null;
  content: FetchState<RunContent> | null;
  onRetry: () => void;
}

// `onRetry` is declared but not destructured: Task 7 owns the retry affordance,
// and a parameter accepted only to be voided is a line the compiler writes, not
// the design.
export function RunDetailsPanel({ run, content }: RunDetailsPanelProps) {
  if (!run)
    return (
      <p className="text-sm text-ink-muted">Select a run to inspect it.</p>
    );
  return (
    <div className="text-sm">
      <p className="font-mono">{run.name}</p>
      <p className="text-ink-muted">{content?.status}</p>
    </div>
  );
}
