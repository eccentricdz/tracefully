import { TraceViewer } from "./components/TraceViewer";

export default function App() {
  return (
    <div className="flex h-full flex-col">
      <header className="tv-masthead">
        <h1>trace viewer</h1>
      </header>
      <main className="min-h-0 flex-1 px-6">
        <TraceViewer />
      </main>
    </div>
  );
}
