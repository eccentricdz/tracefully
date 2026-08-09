import { TraceViewer } from "./components/TraceViewer";

export default function App() {
  return (
    <div className="flex h-full flex-col px-6 pt-6">
      <header className="mb-4 shrink-0 border-b border-rule pb-4">
        <h1 className="font-mono text-base">trace viewer</h1>
        <p className="mt-1 font-sans text-xs text-ink-muted">
          One LangSmith execution trace: what ran, in what order, and what it
          cost.
        </p>
      </header>
      <main className="min-h-0 flex-1">
        <TraceViewer />
      </main>
    </div>
  );
}
