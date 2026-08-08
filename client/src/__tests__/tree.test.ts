import { describe, expect, it } from "vitest";
import { traceTree } from "../../../server/src/data/traceTree";
import { buildTree, collapsibleIds, flattenVisible } from "../lib/tree";
import type { RunNode } from "../types";

const real: RunNode[] = traceTree;
const NONE = new Set<string>();

function run(partial: Partial<RunNode> & Pick<RunNode, "id">): RunNode {
  return {
    name: "run",
    run_type: "chain",
    start_time: "2025-06-26T14:47:39.164120",
    end_time: "2025-06-26T14:47:39.264120",
    error: null,
    parent_run_id: null,
    trace_id: "trace",
    parent_run_ids: [],
    total_tokens: 0,
    total_cost: null,
    status: "success",
    ...partial,
  };
}

describe("buildTree", () => {
  it("assembles the hierarchy from unordered input", () => {
    const roots = buildTree([
      run({ id: "grandchild", parent_run_id: "child" }),
      run({ id: "root" }),
      run({ id: "child", parent_run_id: "root" }),
    ]);

    expect(roots).toHaveLength(1);
    expect(roots[0].run.id).toBe("root");
    expect(roots[0].depth).toBe(0);
    expect(roots[0].children[0].run.id).toBe("child");
    expect(roots[0].children[0].depth).toBe(1);
    expect(roots[0].children[0].children[0].run.id).toBe("grandchild");
    expect(roots[0].children[0].children[0].depth).toBe(2);
  });

  // The load-bearing test. These two timestamps are 353 microseconds apart and
  // land in the same millisecond, so Date.parse() makes them equal. Fed in
  // reverse, a Date-based comparator returns 0 and a stable sort preserves the
  // wrong order. Comparing the raw strings keeps all six fractional digits.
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

    expect(roots[0].children.map((c) => c.run.id)).toEqual([
      "earlier",
      "later",
    ]);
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
    const roots = buildTree(real);
    const rows = flattenVisible(roots, NONE);
    const retrievers = rows.filter(
      (r) => r.run.name === "VectorStoreRetriever",
    );

    expect(retrievers).toHaveLength(9);
    expect(new Set(retrievers.map((r) => r.run.id)).size).toBe(9);
  });
});

describe("buildTree against the real trace", () => {
  it("finds exactly one root and six levels", () => {
    const roots = buildTree(real);
    const rows = flattenVisible(roots, NONE);

    expect(roots).toHaveLength(1);
    expect(roots[0].run.name).toBe("RetrievalGraph");
    expect(rows).toHaveLength(49);
    expect(Math.max(...rows.map((r) => r.depth))).toBe(5);
  });

  it("orders every sibling group by raw start_time string", () => {
    const roots = buildTree(real);
    const check = (nodes: typeof roots): void => {
      const times = nodes.map((n) => n.run.start_time);
      expect([...times].sort()).toEqual(times);
      nodes.forEach((n) => check(n.children));
    };
    check(roots);
  });

  // Documents the hazard rather than merely avoiding it: the fixture really does
  // contain sibling groups that Date parsing would collapse into ties.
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
    const roots = buildTree(real);
    const rows = flattenVisible(roots, new Set([roots[0].run.id]));

    expect(rows).toHaveLength(1);
    expect(rows[0].isCollapsed).toBe(true);
    expect(rows[0].hasChildren).toBe(true);
  });

  it("flags context-only rows so a real match is never mistaken for a breadcrumb", () => {
    const roots = buildTree(real);
    const rootId = roots[0].run.id;
    const rows = flattenVisible(roots, NONE, new Set([rootId]));

    expect(rows.find((r) => r.run.id === rootId)?.isContextOnly).toBe(true);
    expect(rows.filter((r) => r.isContextOnly)).toHaveLength(1);
  });

  it("reports only nodes that actually have children as collapsible", () => {
    const roots = buildTree(real);
    const ids = collapsibleIds(roots);

    expect(ids).toContain(roots[0].run.id);
    expect(ids.length).toBeLessThan(49);
    expect(flattenVisible(roots, new Set(ids))).toHaveLength(1);
  });
});
