export function ErrorDisplay({ error }: { error: string }) {
  return (
    <div
      role="alert"
      className="border-l-2 p-3 font-mono text-[11px] leading-relaxed"
      style={{ borderColor: "var(--error)", color: "var(--error)" }}
    >
      <p className="tv-label mb-1" style={{ color: "inherit" }}>
        run error
      </p>
      <p className="whitespace-pre-wrap break-words">{error}</p>
    </div>
  );
}
