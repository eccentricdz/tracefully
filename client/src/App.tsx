import { TraceViewer } from "./components/TraceViewer";

export default function App() {
  return (
    <div className="flex h-full flex-col px-6 pt-5">
      <header className="mb-0 shrink-0 border-b border-rule pb-4 pt-1">
        <h1 className="font-mono text-lg leading-none">trace viewer</h1>
        <p className="mt-2 font-sans text-xs text-ink-muted">
          One execution: what ran, in what order, and what it cost.
        </p>
      </header>
      <main className="min-h-0 flex-1">
        <TraceViewer />
      </main>
    </div>
  );
}
