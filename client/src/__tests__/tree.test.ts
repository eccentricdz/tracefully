import { describe, expect, it } from "vitest";
import { buildTree, collapsibleIds, flattenVisible } from "../lib/tree";
import type { RunNode } from "../types";
import { real, run } from "./fixtures";

const NONE = new Set<string>();
const realRoots = buildTree(real);

describe("buildTree", () => {
  it("assembles the hierarchy from unordered input", () => {
    const roots = buildTree([
      run({ id: "grandchild", parent_run_id: "child" }),
      run({ id: "root" }),
      run({ id: "child", parent_run_id: "root" }),
    ]);
    const child = roots[0].children[0];

    expect(roots).toHaveLength(1);
    expect(roots[0].run.id).toBe("root");
    expect(roots[0].depth).toBe(0);
    expect(child.run.id).toBe("child");
    expect(child.depth).toBe(1);
    expect(child.children[0].run.id).toBe("grandchild");
    expect(child.children[0].depth).toBe(2);
  });

  // The load-bearing test. These two timestamps are 353 microseconds apart and
  // land in the same millisecond, so Date.parse makes them equal: fed in reverse,
  // a Date comparator returns 0 and a stable sort preserves the wrong order.
  it("orders sub-millisecond siblings correctly", () => {
    const roots = buildTree([
      run({ id: "root" }),
      run({
        id: "later",
        parent_run_id: "root",
        start_time: "2025-06-26T14:47:41.064999",
      }),
      run({
        id: "earlier",
        parent_run_id: "root",
        start_time: "2025-06-26T14:47:41.064646",
      }),
    ]);

    expect(roots[0].children.map((c) => c.run.id)).toEqual(["earlier", "later"]);
  });

  it("breaks ties on id so ordering never depends on timestamp uniqueness", () => {
    const at = "2025-06-26T14:47:41.064646";
    const roots = buildTree([
      run({ id: "root" }),
      run({ id: "bbb", parent_run_id: "root", start_time: at }),
      run({ id: "aaa", parent_run_id: "root", start_time: at }),
    ]);

    expect(roots[0].children.map((c) => c.run.id)).toEqual(["aaa", "bbb"]);
  });

  it("treats a run whose parent is absent as a root instead of throwing", () => {
    const roots = buildTree([run({ id: "orphan", parent_run_id: "missing" })]);

    expect(roots.map((r) => r.run.id)).toEqual(["orphan"]);
  });

  it("keeps repeated names distinct because identity is the id", () => {
    const rows = flattenVisible(realRoots, NONE);
    const retrievers = rows.filter(
      (r) => r.run.name === "VectorStoreRetriever",
    );

    expect(retrievers).toHaveLength(9);
    expect(new Set(retrievers.map((r) => r.run.id)).size).toBe(9);
  });
});

describe("buildTree against the real trace", () => {
  it("finds exactly one root and six levels", () => {
    const rows = flattenVisible(realRoots, NONE);

    expect(realRoots).toHaveLength(1);
    expect(realRoots[0].run.name).toBe("RetrievalGraph");
    expect(rows).toHaveLength(49);
    expect(Math.max(...rows.map((r) => r.depth))).toBe(5);
  });

  it("orders every sibling group by raw start_time string", () => {
    const check = (nodes: typeof realRoots): void => {
      const times = nodes.map((n) => n.run.start_time);
      expect([...times].sort()).toEqual(times);
      nodes.forEach((n) => check(n.children));
    };
    check(realRoots);
  });

  // Documents the hazard rather than merely avoiding it: the trace really does
  // contain sibling groups that Date parsing collapses into ties.
  it("contains exactly two sibling groups that Date parsing would collapse", () => {
    const groups = new Map<string, RunNode[]>();
    for (const r of real) {
      const key = r.parent_run_id ?? "ROOT";
      groups.set(key, [...(groups.get(key) ?? []), r]);
    }

    const collapsing = [...groups.values()].filter(
      (g) =>
        new Set(g.map((r) => Date.parse(`${r.start_time}Z`))).size < g.length,
    );

    expect(collapsing).toHaveLength(2);
  });
});

describe("flattenVisible", () => {
  it("hides descendants of a collapsed node", () => {
    const rows = flattenVisible(realRoots, new Set([realRoots[0].run.id]));

    expect(rows).toHaveLength(1);
    expect(rows[0].isCollapsed).toBe(true);
    expect(rows[0].hasChildren).toBe(true);
  });

  it("flags context-only rows so a real match is never mistaken for a breadcrumb", () => {
    const rootId = realRoots[0].run.id;
    const rows = flattenVisible(realRoots, NONE, new Set([rootId]));

    expect(rows.find((r) => r.run.id === rootId)?.isContextOnly).toBe(true);
    expect(rows.filter((r) => r.isContextOnly)).toHaveLength(1);
  });

  it("reports only nodes that actually have children as collapsible", () => {
    const ids = collapsibleIds(realRoots);

    expect(ids).toContain(realRoots[0].run.id);
    expect(ids.length).toBeLessThan(49);
    expect(flattenVisible(realRoots, new Set(ids))).toHaveLength(1);
  });
});
