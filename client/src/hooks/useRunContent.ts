import { useCallback, useEffect, useState } from "react";
import { getRunContent } from "../lib/api";
import type { FetchState, RunContent } from "../types";

type ContentState = FetchState<RunContent>;

/** Fetches a run's payload, cached by run id so revisiting a run costs nothing. */
export function useRunContent(runId: string | null) {
  const [cache, setCache] = useState<Record<string, ContentState>>({});

  const load = useCallback(async (id: string) => {
    setCache((prev) => ({ ...prev, [id]: { status: "loading" } }));
    const next = await getRunContent(id);
    setCache((prev) => ({ ...prev, [id]: next }));
  }, []);

  useEffect(() => {
    if (runId && !cache[runId]) load(runId);
  }, [runId, cache, load]);

  const retry = useCallback(() => {
    if (runId) load(runId);
  }, [runId, load]);

  // The fallback is load-bearing despite the index signature promising a hit: the first
  // render of a new selection happens before the effect writes the loading entry.
  const state: ContentState | null = runId
    ? (cache[runId] ?? { status: "loading" })
    : null;

  return { state, retry };
}
