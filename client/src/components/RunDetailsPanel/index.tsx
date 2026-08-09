import type { FetchState, RunContent, RunNode } from "../../types";

interface RunDetailsPanelProps {
  run: RunNode | null;
  content: FetchState<RunContent> | null;
  onRetry: () => void;
}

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
