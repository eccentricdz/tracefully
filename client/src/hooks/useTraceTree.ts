import { useCallback, useEffect, useState } from "react";
import { getTrace } from "../lib/api";
import type { FetchState, RunNode } from "../types";

/** Fetches the trace once, with `reload` so a failure need not cost a page refresh. */
export function useTraceTree() {
  const [state, setState] = useState<FetchState<RunNode[]>>({
    status: "loading",
  });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    setState(await getTrace());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { state, reload: load };
}
