import { describe, expect, it } from "vitest";
import {
  EMPTY_FILTERS,
  filterWithAncestors,
  isFilterActive,
  matchRun,
} from "../lib/filter";
import { buildTree, flattenVisible } from "../lib/tree";
import type { FilterState } from "../types";
import { real, run } from "./fixtures";

const roots = buildTree(real);

const filters = (patch: Partial<FilterState>): FilterState => ({
  ...EMPTY_FILTERS,
  ...patch,
});

describe("matchRun", () => {
  it("matches names case-insensitively on a substring", () => {
    const target = run({ id: "a", name: "VectorStoreRetriever" });

    expect(matchRun(target, filters({ query: "store" }))).toBe(true);
    expect(matchRun(target, filters({ query: "STORE" }))).toBe(true);
    expect(matchRun(target, filters({ query: "parser" }))).toBe(false);
  });

  it("treats an empty list as no constraint rather than none selected", () => {
    expect(matchRun(run({ id: "a" }), EMPTY_FILTERS)).toBe(true);
  });

  it("matches run type and status", () => {
    const target = run({ id: "a", run_type: "llm" });

    expect(matchRun(target, filters({ runTypes: ["llm"] }))).toBe(true);
    expect(matchRun(target, filters({ runTypes: ["retriever"] }))).toBe(false);
    expect(matchRun(target, filters({ statuses: ["success"] }))).toBe(true);
  });

  it("matches on derived status, so a run with no end_time is findable as pending", () => {
    const target = run({ id: "a", end_time: null });

    expect(matchRun(target, filters({ statuses: ["pending"] }))).toBe(true);
    expect(matchRun(target, filters({ statuses: ["success"] }))).toBe(false);
  });

  it("composes constraints conjunctively", () => {
    const target = run({ id: "a", name: "ChatOpenAI", run_type: "llm" });

    expect(
      matchRun(target, filters({ query: "chat", runTypes: ["llm"] })),
    ).toBe(true);
    expect(
      matchRun(target, filters({ query: "chat", runTypes: ["parser"] })),
    ).toBe(false);
  });
});

describe("filterWithAncestors", () => {
  it("keeps the ancestors of a deep match and flags them as context", () => {
    const result = filterWithAncestors(roots, filters({ runTypes: ["llm"] }));
    const rows = flattenVisible(result.roots, new Set(), result.contextOnlyIds);

    expect(result.matchedIds.size).toBe(5);
    expect(result.contextOnlyIds.size).toBe(16);
    expect(rows).toHaveLength(21);
    expect(rows.filter((r) => !r.isContextOnly)).toHaveLength(5);
    expect(rows.every((r) => r.isContextOnly || r.run.run_type === "llm")).toBe(
      true,
    );
    expect(rows[0].run.name).toBe("RetrievalGraph");
    expect(result.contextOnlyIds.has(rows[0].run.id)).toBe(true);
  });

  it("matches a substring across differently named runs", () => {
    const result = filterWithAncestors(roots, filters({ query: "retrieve" }));
    const rows = flattenVisible(result.roots, new Set(), result.contextOnlyIds);

    expect(result.matchedIds.size).toBe(21);
    expect(
      new Set(rows.filter((r) => !r.isContextOnly).map((r) => r.run.name)),
    ).toEqual(
      new Set([
        "VectorStoreRetriever",
        "retrieve_documents",
        "retrieve_in_parallel",
      ]),
    );
    expect(rows.some((r) => r.isContextOnly)).toBe(true);
  });

  it("preserves depth so indentation survives filtering", () => {
    const result = filterWithAncestors(roots, filters({ runTypes: ["llm"] }));
    const rows = flattenVisible(result.roots, new Set(), result.contextOnlyIds);

    expect(Math.max(...rows.map((r) => r.depth))).toBeGreaterThan(1);
    expect(rows[0].depth).toBe(0);
  });

  it("returns nothing when nothing matches", () => {
    const result = filterWithAncestors(
      roots,
      filters({ query: "nonexistent-run-name" }),
    );

    expect(result.roots).toHaveLength(0);
    expect(result.matchedIds.size).toBe(0);
  });

  it("returns the whole tree when no filter is active", () => {
    const result = filterWithAncestors(roots, EMPTY_FILTERS);

    expect(flattenVisible(result.roots, new Set())).toHaveLength(49);
    expect(result.contextOnlyIds.size).toBe(0);
  });
});

describe("isFilterActive", () => {
  it("ignores whitespace-only queries", () => {
    expect(isFilterActive(EMPTY_FILTERS)).toBe(false);
    expect(isFilterActive(filters({ query: "   " }))).toBe(false);
    expect(isFilterActive(filters({ query: "chat" }))).toBe(true);
    expect(isFilterActive(filters({ runTypes: ["llm"] }))).toBe(true);
  });
});
