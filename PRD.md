# Trace Viewer — Product & Design Document

A viewer for LangSmith execution traces, built against the provided Express fixture.

---

## 1. The problem

An LLM application is a pipeline of steps — build a prompt, retrieve documents, call a
model, parse the result, maybe loop. When the final answer is wrong, the failure is
usually not an exception. It is a step that succeeded and returned something plausible
and incorrect. A retriever fetches three documents about the wrong topic, returns HTTP
200, and the model dutifully writes a confident wrong answer.

That makes this a different debugging problem than most software. You cannot reason from
inputs to outputs, because the function is non-deterministic and its input is a large
blob of text your own code assembled at runtime. You have to read the actual prompt that
was sent and the actual text that came back, at every step.

So the job of this UI is narrow and specific:

1. **Show the shape of the execution** — what ran, in what order, nested under what.
2. **Show where the time and money went** — latency and tokens, per step and in aggregate.
3. **Show the complete payloads** — because the input _is_ the bug.

The closest familiar analogue is a browser performance panel: nested bars, click one for
detail. The differences are that tokens and cost matter as much as milliseconds, and
that full payload inspection is the primary use case rather than an edge case.

## 2. Requirements

| #   | Requirement                                                 | Approach                                                                                                              |
| --- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 1   | Render the trace tree: names, types, parent-child structure | `buildTree` derives hierarchy from `parent_run_id`; depth shown by indentation with connector rules                   |
| 2   | Show status, cost, and token counts per run                 | Status indicator plus token and cost columns on every row                                                             |
| 3   | Expand and collapse nodes                                   | Per-node expansion, with expand-all / collapse-all                                                                    |
| 4   | Select a node to view its details                           | Row selection drives the details panel; selection is reflected in the URL                                             |
| 5   | Format inputs and outputs, especially for LLM calls         | Payload shape is detected per `run_type` and rendered by a dedicated component, with a raw JSON view always available |
| 6   | Handle errors                                               | Run-level errors surface in the details panel; fetch failures are distinguished from empty results                    |
| 7   | Search and filter by name, run type, and status             | A single filter bar composing a text query with run-type and status toggles                                           |

### Beyond the requirements

Two additions, each earning its place:

**A timing gutter on every row.** This trace contains three retrievals that begin within
the same millisecond and end at different times. They run genuinely in parallel. A tree
expresses _nesting_, and nesting cannot express concurrency — two sibling rows look
identical whether they ran one after another or simultaneously. A proportional duration
bar, positioned by start time, makes the overlap visible immediately. Without it, a real
and important property of the execution is simply not representable.

**A trace summary header.** One run of forty-nine accounts for 94% of all tokens spent.
That is the single most important fact about this trace — it is the economics of
retrieval-augmented generation made concrete, since the final call is the one that stuffs
every retrieved document into the prompt. A viewer that leaves this to be discovered by
scrolling is decorative; one that states it up front is a tool.

## 3. Non-goals

- **Multiple traces.** The API serves one trace. Building a trace list would be
  speculative scaffolding.
- **Virtualized scrolling.** Forty-nine rows do not need it. Adding it would be
  performance theatre.
- **A separate waterfall view.** The inline gutter conveys the same timing insight
  without a second visualization to maintain.
- **Keyboard navigation.** Genuinely valuable and the first thing I would add next.
- **Dark mode.**

---

## 4. What the data is actually like

Verified against the running API rather than assumed.

**Shape.** 49 runs, one root (`RetrievalGraph`), nested five levels deep, arriving
**unordered**. By type: 31 `chain`, 9 `retriever`, 5 `llm`, 4 `parser`.

**The pipeline.** Plan the research, conduct it once per plan step, fan out three
parallel retrievals within each step, then answer. The three `conduct_research` steps run
sequentially; the three `retrieve_documents` inside each run concurrently. Those are two
different kinds of concurrency and the UI should not conflate them.

**Names are not identity.** `VectorStoreRetriever` appears nine times and
`conduct_research` three. Everything keys on `id` — React keys, selection, caching.

### Four defects in the data, and the response to each

These are not hypothetical. Each one changes an implementation decision.

**1. The root run's timestamps are wrong.** The root reports a 6.29 second window, but all
five of its direct children start _before_ it — the earliest by 8.51 seconds — and
`respond` ends 1.07ms _after_ it. The true span across all runs is **14.80 seconds**.

The cause is demonstrable rather than merely suspected. The root's `start_time` and
`end_time` are byte-identical to those of the final `ChatOpenAI` run
(`2025-06-26T14:47:47.675128` → `2025-06-26T14:47:53.965517`). That is the only exact
timestamp collision anywhere in the trace, and the two runs are not siblings. The root's
window was copied from that leaf.

→ The time envelope is computed as `min(start_time)`/`max(end_time)` across every run.
Deriving it from the root would produce negative offsets and bars extending past the left
edge of the gutter.

**2. Token totals do not roll up.** The root reports 12,995 tokens. Its descendants sum
to **13,778**, which is also exactly the sum of all five `llm` runs. The root
under-reports by the 783 tokens spent on planning and query generation. Every other
subtree aggregates correctly.

→ Rollups are computed from the `llm` leaves rather than trusted from the parent, and the
UI notes where its figure differs from the one the API reports.

**3. Most runs have no payload.** Only three run IDs exist in the details endpoint — the
root, one retriever, one model call. The other forty-six return HTTP 404.

→ A 404 from this endpoint means _no payload was recorded_, which is an empty state. A
network failure or a 5xx means _something broke_, which is an error. These get different
treatments. Collapsing them into one message loses real information.

**4. Every run succeeded.** All 49 are `status: "success"`, every `error` is `null`, none
are pending. But `end_time` is nullable and `status` admits `error` and `pending`, so
those states exist in reality even though the fixture never exercises them.

→ Error and pending handling are built to the type contract rather than to the fixture,
and verified against locally modified runs. A missing `end_time` is treated as "still
running," not as bad data.

### A note on ordering

Production LangSmith includes a `dotted_order` field: one sortable string per run, built
from `<start_time>Z<uuid>` segments joined by dots, one segment per ancestor. Sorting a
flat array lexicographically by that single string yields the tree in correct execution
order, with the embedded UUID acting as a tiebreaker for runs starting in the same
millisecond.

This fixture omits it, so ordering is explicit: group by `parent_run_id`, sort siblings by
`start_time`, and tiebreak on `id`.

**Siblings are sorted by comparing the raw timestamp strings, not by parsing them into
`Date` objects.** Every timestamp here is the same fixed-width 26-character format
(`YYYY-MM-DDTHH:MM:SS.ffffff`), which makes lexicographic order identical to chronological
order while preserving all six fractional digits. `Date` holds only milliseconds, so
parsing discards the last three: across this trace it collapses 48 distinct timestamps to
46, and it manufactures ties inside exactly two sets of real siblings — the parallel
`retrieve_documents` fan-outs, whose start times are 1.16ms apart and therefore genuinely
distinct. Sorting the strings keeps sibling order deterministic with zero ties; sorting
parsed dates would not.

The `id` tiebreak is therefore belt-and-braces rather than load-bearing for this fixture,
and it is kept deliberately: ordering should not silently depend on the absence of
collisions, which is precisely why `dotted_order` embeds a UUID in every segment.

These timestamps also carry **no timezone designator**. They are treated as UTC. Durations
and ordering are unaffected either way, since the interpretation is uniform, but any
absolute wall-clock display would inherit the ambiguity.

---

## 5. Design direction

The reference points are technical drawings and well-set documents rather than
dashboards. Restrained layout, hairline rules instead of boxes, a warm paper ground
instead of white, and desaturated colour used to encode meaning rather than to decorate.

**The governing typographic rule: monospace for identifiers and numbers, sans-serif for
interface.** Run names like `create_research_plan` and `VectorStoreRetriever` genuinely
_are_ code, so setting them in mono is honest rather than stylistic. Prose and labels stay
in a sans face, because monospace paragraphs are harder to read.

| Token       | Value                    | Rationale                                     |
| ----------- | ------------------------ | --------------------------------------------- |
| Ground      | `#fbfaf7`                | Warm off-white; less clinical than pure white |
| Ink         | `#1c1b19`                | Warm near-black                               |
| Rule        | `#e5e2dc`                | Hairlines instead of containers               |
| Radius      | 2–3px                    | Drawn, not rounded                            |
| `chain`     | `#3f6d8f`                | Slate                                         |
| `llm`       | `#6b4f9e`                | Muted violet                                  |
| `retriever` | `#8a6d1f`                | Olive                                         |
| `parser`    | `#5f7a5f`                | Sage                                          |
| Error       | `#a03a2e`                | Brick                                         |
| Selection   | 2px ink rule + `#f4f1e8` | Ink and tint, not a blue wash                 |

**Run type is always a text label, never colour alone.** Colour is a redundant
reinforcement, so the interface stays legible without it.

**All numerals are tabular**, so metric columns align digit-for-digit and become
scannable down the page.

### The timing gutter

Bars are scaled **absolutely** against the 14.80s trace envelope and positioned by start
time, with a **3px minimum width** so that sub-second runs remain visible, and exact
start and end times on hover.

Absolute scaling is a deliberate choice. It makes the final model call look enormous and
the retrievals look tiny — which is true, and is the point. Scaling each bar relative to
its own parent would produce a more evenly filled, better-looking column while destroying
the cross-subtree comparison that makes both the concurrency and the cost concentration
visible. The minimum width exists because roughly 1.4% of the envelope would otherwise
round to nothing; the precise number is always available in the duration column and on
hover, so the floor distorts geometry without misreporting data.

---

## 6. Architecture

```
client/src/
├── App.tsx                      shell + layout
├── index.css                    design tokens as CSS custom properties
├── types/index.ts               RunNode, RunContent, derived view types
├── lib/
│   ├── cn.ts                    class name helper
│   ├── tree.ts                  buildTree, sortSiblings, flattenVisible
│   ├── metrics.ts               timeEnvelope, rollups, formatters
│   └── filter.ts                matchRun, filterWithAncestors
├── hooks/
│   ├── useTraceTree.ts          GET /api/traces
│   ├── useRunContent.ts         GET /api/traces/:runId, cached by run id
│   └── useUrlState.ts           selection + filters ↔ URLSearchParams
├── components/
│   ├── TraceViewer/index.tsx    composition root
│   ├── TraceSummary/index.tsx   envelope, rollups, concentration
│   ├── FilterBar/index.tsx      query, run type, status
│   ├── TraceTree/
│   │   ├── index.tsx            renders visible rows
│   │   ├── TreeNode.tsx         one row
│   │   ├── TimingBar.tsx        scaled bar + tooltip
│   │   └── RunTypeBadge.tsx     type and status indicators
│   ├── RunDetailsPanel/
│   │   ├── index.tsx            header, tabs, fetch states
│   │   ├── InputsOutputs.tsx    dispatches on run_type
│   │   ├── DocumentList.tsx     retriever payloads
│   │   ├── MessageList.tsx      llm messages and tool calls
│   │   ├── JsonView.tsx         raw view and fallback
│   │   └── ErrorDisplay.tsx     run-level errors
│   └── ui/
│       └── Tooltip.tsx          tooltip primitive
└── __tests__/                   tree, metrics, filter
```

**Data flow.** The 49 runs are fetched once. Three pure, memoized transforms sit between
raw data and render — `buildTree`, `timeEnvelope`, and `filterWithAncestors` — so every
non-trivial decision is testable without mounting a component. Selection and filters live
in the URL, making any view shareable and reload-safe. The details panel fetches on
selection change through a cache keyed by run id, so revisiting a run is instant.

**The tree is flattened before render** rather than recursed through in JSX. Filtering,
expansion state, and depth all become properties of a flat array of visible rows, which
keeps the row component free of traversal logic and makes ordering directly testable.

**Filtering preserves hierarchy.** A match five levels deep is meaningless without its
ancestors, so matches are returned together with their ancestor chain, auto-expanded.
Ancestors retained purely for context are visually de-emphasized, so a genuine match is
never confused with a breadcrumb.

**Payload rendering dispatches on `run_type`,** because there is no single payload schema —
retrievers return documents, model calls return messages and tool calls, chains return
graph state. The typed shape is `Record<string, any>`, which is honest rather than lazy.
Known shapes are narrowed defensively and rendered properly; anything unrecognized falls
through to the JSON view. Note that LLM `messages` is doubly nested, since the underlying
batch API accepts multiple conversations.

**Data fetching is hand-written** rather than delegated to a query library. There are two
endpoints and a `Map`. The one genuinely interesting decision — that a 404 means empty
rather than broken — deserves to be explicit in readable code rather than expressed as
library configuration.

---

## 7. Interface states

| Surface | State                     | Treatment                                                       |
| ------- | ------------------------- | --------------------------------------------------------------- |
| Tree    | Loading                   | Skeleton rows; the API delays responses by one second by design |
| Tree    | Fetch failed              | Message with retry                                              |
| Tree    | No matches                | Empty state with a control to clear filters                     |
| Details | Nothing selected          | Prompt to select a run                                          |
| Details | Loading                   | Skeleton; previously viewed runs reopen instantly from cache    |
| Details | No payload recorded (404) | Explains that payloads exist for only a subset of runs          |
| Details | Request failed            | Error with retry, visually distinct from the empty state above  |
| Details | Run has an error          | Error display above the payload                                 |

## 8. Testing

Vitest covers the pure logic — the places where being wrong is silent and a component
test would not help.

- **`tree.test.ts`** — hierarchy assembled correctly from unordered input; siblings ordered
  by `start_time` with `id` as tiebreak; sub-millisecond siblings ordered correctly, which
  fails if timestamps are parsed to `Date` instead of compared as strings; repeated names
  remain distinct; a run whose parent is missing does not throw.
- **`metrics.test.ts`** — the envelope resolves to 14.80s rather than the root's reported
  6.29s; token rollups reach 13,778 rather than the root's 12,995; null cost never becomes
  zero.
- **`filter.test.ts`** — matching by name, type, and status; ancestors retained for deep
  matches and flagged as context rather than matches.

Each test pins one of the data defects from §4, so the suite documents what the data
actually does rather than what its types promise.

## 9. Future work

- Keyboard navigation through the tree.
- Adopt `dotted_order` if the API begins providing it, replacing the explicit sort.
- Virtualized rows, once traces grow past a few hundred runs.
- Live updates for `pending` runs, since traces stream while executing.
- Multi-trace navigation, once more than one trace exists.
