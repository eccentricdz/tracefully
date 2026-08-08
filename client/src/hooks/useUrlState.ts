import { useCallback, useState } from "react";

/** The selected run lives in the URL, so a link to one run survives reload and sharing. */
export function useUrlState() {
  const [selectedId, setSelectedId] = useState(() =>
    new URLSearchParams(window.location.search).get("run"),
  );

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    // replaceState, not push: selecting a row is not a navigation, and pushing would
    // make Back undo clicks one at a time before it left the app.
    window.history.replaceState(
      null,
      "",
      id ? `?run=${encodeURIComponent(id)}` : window.location.pathname,
    );
  }, []);

  return { selectedId, setSelectedId: select };
}
