import type { FetchState, RunContent, RunNode } from "../types";

/** Fetches JSON as a `FetchState`, so every caller reports failure the same way. */
async function fetchState<T>(
  url: string,
  { emptyOn404 = false } = {},
): Promise<FetchState<T>> {
  try {
    const response = await fetch(url);
    if (emptyOn404 && response.status === 404) return { status: "empty" };
    if (!response.ok)
      return { status: "error", message: `Request failed (${response.status})` };
    return { status: "success", data: (await response.json()) as T };
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error ? error.message : "Could not reach the API",
    };
  }
}

/** The trace itself, where a 404 is a failure: nothing can render without it. */
export const getTrace = () => fetchState<RunNode[]>("/api/traces");

/** One run's payload, where a 404 means none was recorded rather than a failure. */
export const getRunContent = (id: string) =>
  fetchState<RunContent>(`/api/traces/${id}`, { emptyOn404: true });
