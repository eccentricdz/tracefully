# tracefully

A viewer for a single LangSmith execution trace.

An LLM application is a pipeline of steps — plan the work, retrieve documents, call a model,
parse the result. When the answer is wrong, the failure is usually not an exception: it is a
step that succeeded and returned something plausible and incorrect. So this is essentially
distributed tracing for LLM pipelines, with one difference that shapes the whole interface —
tokens and cost matter as much as milliseconds, and reading the full payload at every step is
the primary use case rather than an edge case.

The design decisions behind it were written down before any code, in [`PRD.md`](./PRD.md),
which landed as the first commit on this branch. This document describes what actually
shipped.

---

## Screenshots

![The full viewer: trace summary, filter bar, indented run tree with a timing gutter, and the details panel](./docs/images/overview.png)

Nothing is selected yet. The timing gutter on the right is already doing work: the three
`retrieve_documents` bars in each group start at the same x, which is what parallelism looks
like, and the final `ChatOpenAI` bar dwarfs everything else, which is where the tokens went.

![The details panel showing a formatted system message for a selected ChatOpenAI run](./docs/images/details.png)

A selected `llm` run. The prompt is rendered as a message list by role rather than dumped as
JSON, because the prompt _is_ the thing you came to read. Keys the renderers do not recognize
fall through to a JSON view instead of being dropped.

![The tree filtered to VectorStore, showing nine matches in full colour with their ancestors greyed out](./docs/images/filter.png)

Filtering preserves lineage. Nine runs match; their ancestors are kept so the matches stay
located in the tree, and are greyed down to context so a breadcrumb is never mistaken for a
hit. The count reads `9 of 49 match`.

---

## Running it

Requires **Node 18+** and **yarn** (the repo ships yarn v1 lockfiles; the starter README
documented pnpm, but no pnpm lockfile exists).

```bash
# install
cd server && yarn
cd ../client && yarn

# run — two terminals
cd server && yarn dev     # API on http://localhost:3001
cd client && yarn dev     # app on http://localhost:3000
```

Open <http://localhost:3000>. The client proxies `/api` to the server, so both must be running.

### Checks

```bash
cd client
yarn test        # vitest, 37 tests
yarn lint        # eslint, zero warnings
yarn tsc --noEmit
yarn build       # tsc && vite build
```

All four pass on this branch. `yarn test:watch` runs vitest in watch mode.

---

## What it does

### The four required features

| #   | Requirement                                                               | How it works                                                                                                                                                                                        |
| --- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Tree visualization** — names, types, parent/child, status, cost, tokens | `buildTree` derives the hierarchy from `parent_run_id`. Every row carries a status dot, a run-type label, duration, tokens and cost.                                                                |
| 2   | **Interactive navigation** — expand/collapse, click to select             | Per-node collapse plus expand-all / collapse-all. The whole row is the click target, and the selected run is written to the URL as `?run=<id>`.                                                     |
| 3   | **Run details panel** — formatted inputs and outputs, error handling      | Payloads render by shape: documents for retrievers, messages and tool calls for model calls, graph state for chains, raw JSON for anything unrecognized. Run-level errors render above the payload. |
| 4   | **Search and filter** — by name, run type, status                         | One filter bar composing a text query with type and status toggles. Options and counts are derived from the data, so an empty result reads as data rather than as a broken control.                 |

### Two things beyond the requirements

**A timing gutter on every row.** A tree expresses nesting, and nesting cannot express
concurrency — two sibling rows look identical whether they ran one after another or at the
same time. This trace contains both patterns: the three `conduct_research` steps are
sequential, and the three retrievals inside each are genuinely parallel. A duration bar,
scaled against the whole trace and positioned by start time, makes the difference visible at
a glance.

Bars are scaled **absolutely**, not relative to their parent. Parent-relative scaling would
produce a more evenly filled, better-looking column and would destroy the cross-subtree
comparison that makes both the concurrency and the cost concentration visible. A 3px minimum
width keeps sub-second runs from rounding away; the exact figure is always in the duration
column and on hover.

**A trace summary header.** Run count, wall time, total tokens and total cost, stated up
front rather than left to be discovered by scrolling.

---

## Decisions worth spelling out

Most of the work here is in cases the fixture never produces.

**A 404 is an empty state, not an error.** Only three of the 49 runs have a payload; the rest
return 404 from the content endpoint. That means _no payload was recorded_, which is a
different fact from _something broke_, and the two get visibly different treatments — muted
explanatory copy with no retry, versus an error in the error colour with a working **Try
again**. Collapsing them into one message would throw away real information about the trace.

**Absent is not zero.** A run with no recorded cost renders `—`, never `$0`. Cost is only
recorded where a model was billed, so coercing it to zero would assert the work was free. The
same applies to tokens, and to a run with no `end_time`, whose duration reads `—` rather than
`0ms`.

**Status is derived, not read.** `status` and `end_time` can disagree. A recorded error wins
over whatever `status` claims, and a missing `end_time` means still running rather than bad
data. `effectiveStatus` is defined once and used by the row, the details header, the filter
and the status chips, so display and filtering can never disagree about what pending means.

**Sibling ordering compares raw timestamp strings, not `Date` objects.** The timestamps are
fixed-width with microsecond precision, which makes lexicographic order chronological.
`Date` holds only milliseconds, so parsing manufactures ties inside exactly the sibling groups
that matter — the parallel fan-outs, whose members start fractions of a millisecond apart.
There is a test that fails if this is ever changed.

**Filtering preserves lineage.** A match five levels deep is meaningless without its
ancestors, so matches come back with their ancestor chain and are auto-expanded. Ancestors
kept purely for context are visually de-emphasized, so a real match is never mistaken for a
breadcrumb.

**Payloads are fetched through a cache keyed by run id.** Revisiting a run you have already
opened is instant, with no refetch and no skeleton.

**Names are not identity.** `VectorStoreRetriever` appears nine times. React keys, selection
and the payload cache all key on `id`.

**Every state has a designed treatment**, including the ones the fixture cannot produce:

| Surface | State               | Treatment                                                      |
| ------- | ------------------- | -------------------------------------------------------------- |
| Tree    | Loading             | Skeleton rows — the API delays responses by a second by design |
| Tree    | Fetch failed        | Message with a working retry                                   |
| Tree    | No matches          | Empty state with a control to clear the filters                |
| Details | Nothing selected    | Prompt to select a run                                         |
| Details | Loading             | Skeleton; cached runs reopen with no flash                     |
| Details | No payload recorded | Explains that payloads exist for only a few runs               |
| Details | Request failed      | Error with retry, visually distinct from the above             |
| Details | Run has an error    | Error display above the payload                                |

---

## What the data actually does

Verified against the running API rather than taken from the types. Each of these changed an
implementation decision; the reasoning is in [`PRD.md`](./PRD.md) §4.

| What the data says                           | What is actually true                                                                                                                                                                                                                                               | Response                                                                                                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The root run spans 6.29s                     | Its children start up to 8.51s **before** it, and one child ends after it. The true span is **14.80s**. The root's start and end are byte-identical to the final `ChatOpenAI` run — the only exact collision in the trace, so its window was copied from that leaf. | The time envelope is `min(start)`/`max(end)` across every run. Deriving it from the root would give children negative offsets and bars running off the left edge. |
| The root reports 12,995 tokens and $0.005781 | Its descendants sum to **13,778** and **$0.006094**. Both figures are byte-identical to `respond`, the root's last child — so the root reports one branch's totals rather than all of them. See below.                                                              | Token and cost totals are summed from the `llm` runs, the only ones a model bills, rather than read off the parent.                                               |
| `RunContent` exists for every run            | Only **3 of 49** run ids resolve; the rest 404.                                                                                                                                                                                                                     | A 404 is an empty state; a 5xx or a network failure is an error. See above.                                                                                       |
| All 49 runs succeeded, none are pending      | True of this fixture — but `end_time` is nullable and `status` admits `error` and `pending`.                                                                                                                                                                        | Those paths are built to the type contract and verified against deliberately modified data. See below.                                                            |

### The root's numbers all came from one branch

The first two rows above look like two defects. They are one.

The root's `start_time` and `end_time` match the final `ChatOpenAI` run exactly. Its
`total_tokens` and `total_cost` match `respond` exactly — and `respond` is the branch that
final `ChatOpenAI` sits in. So the root did not under-report by an arbitrary amount: it
inherited its whole numeric identity, timestamps and totals alike, from its last child.

The arithmetic confirms it. The missing 783 tokens are precisely the work outside that branch:
`create_research_plan` at 620, plus the three `generate_queries` at 48, 57 and 58.

This also bounds how far the problem spreads. Every one of the other 24 parent runs aggregates
its subtree correctly — the root is the only one that does not.

### Why the root row and the summary disagree on screen

A consequence worth stating, because it looks like a bug and is not. The trace summary reports
14.80s, 13,778 tokens and $0.006094. The root row directly beneath it reports 6.29s, 12,995
and $0.005781. They are describing the same trace and they do not match.

**Rows report what the API returned for that run; the summary reports what the runs add up
to.** Overwriting the root's cells with the computed figures would make the screen consistent
and would mean the viewer was displaying numbers that appear nowhere in the response — in a
tool whose entire purpose is showing what actually happened. It would also erase the evidence:
the disagreement between those two lines is the finding above, made visible.

The honest fix is to mark the root's cells as disputed and put the computed figure on hover,
which is what `PRD.md` §4 promises. That did not fit the line budget, so it is disclosed here
instead and listed with the other deviations below.

**On ordering.** Production LangSmith ships a `dotted_order` field that makes correct ordering
a single lexicographic sort. This fixture omits it, so ordering is explicit: group by
`parent_run_id`, sort siblings by `start_time`, tiebreak on `id`. The tiebreak is
belt-and-braces for this data and is kept deliberately — ordering should not silently depend
on the absence of collisions, which is exactly why `dotted_order` embeds a UUID in every
segment.

---

## Where to look first

The interesting decisions are all in pure functions, none of which need a component mounted to
test.

| File                        | What lives there                                                         |
| --------------------------- | ------------------------------------------------------------------------ |
| `client/src/lib/tree.ts`    | `buildTree`, sibling ordering, `flattenVisible`                          |
| `client/src/lib/metrics.ts` | The time envelope, token and cost rollups, `effectiveStatus`, formatters |
| `client/src/lib/filter.ts`  | `matchRun` and ancestor-preserving filtering                             |

The tree is **flattened into an array of visible rows before render** rather than recursed
through in JSX. Depth, expansion and filtering all become properties of a row, which keeps the
row component free of traversal logic and makes ordering directly testable.

The tests import the real 49-run fixture straight from the server package, so the assertions
are made against the actual data rather than a copy that can drift. Contract-only states the
fixture never exercises use small synthetic runs.

---

## How the untested states were verified

Every run in this fixture succeeds, none is pending, and no payload request fails. Those paths
are therefore built to the type contract rather than to the sample, and verified by
deliberately breaking a run and then reverting it.

Start with the state the fixture _does_ produce, because it is the baseline the others have to
look different from:

![A run with no recorded payload, showing muted explanatory copy and no retry button](./docs/images/empty-state.png)

**No payload recorded — the real fixture.** 46 of the 49 runs 404 from the content endpoint.
That is a fact about the trace rather than a failure, so it gets muted explanatory copy and
deliberately no retry button: there is nothing to retry.

The next two are the same run with the fixture temporarily modified. **The fixture in this
repo is untouched** — see the guard below.

![The same run with an error injected: red status dot, the message above the payload area, and an error chip in the status filter](./docs/images/error-state.png)

**A run that failed.** The status dot turns red, the message is surfaced above the payload
area rather than buried inside it, and the status chips re-tally to `success 48` and
`error 1`, so the filter can isolate the failure together with its lineage. Set this beside
the empty state above: they look nothing alike, which is the whole point of separating them.

![The same run left pending: an em-dash duration and a hatched bar running to the right edge of the gutter](./docs/images/pending-state.png)

**A run still going.** With no `end_time` the duration reads `—` rather than `0ms`, and the
timing bar is hatched and runs to the right edge of the gutter, because the end is unknown
rather than now. The trace wall time is unchanged, since the envelope skips null end times.

Two further states were verified the same way but are not pictured, because both are a
full-pane message rather than something you can see in context:

| State                  | How it was produced                                  | Confirmed                                                                                                     |
| ---------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Payload request failed | Returned a 500 from the content route for one run id | The error treatment with a working retry, visually distinct from the 404 empty state                          |
| API unreachable        | Stopped the server and reloaded                      | "Could not load the trace" with a retry that recovers the tree after the server restarts, with no page reload |

**The guard that the revert actually stuck is a test.** The suite asserts that there are
exactly 49 runs and that every one of them is successful, so any leftover edit to the fixture
fails `yarn test`. It passes on this branch.

---

## Line count

The brief asks for submissions under ~1500 lines total, excluding autogenerated files and
documentation. **This is over that guide.** The measured figure, as net added lines under
`client/src` against the starter template:

| Area                                                                            |    Lines |
| ------------------------------------------------------------------------------- | -------: |
| `lib/` — tree, metrics, filter, api, helpers                                    |      355 |
| `components/RunDetailsPanel/` — the payload renderers and all five fetch states |      268 |
| `index.css` — design tokens and the house rules Tailwind expresses poorly       |      203 |
| `components/TraceTree/` — rows, timing bar, type and status indicators          |      193 |
| `components/FilterBar/`                                                         |      165 |
| `components/TraceViewer/` — composition root                                    |      151 |
| `components/TraceSummary/`                                                      |       35 |
| `types/`                                                                        |       30 |
| `hooks/` — fetching, payload cache, URL state                                   |       74 |
| `App.tsx` — replaces more starter markup than it adds                           |      −59 |
| **Implementation**                                                              | **1415** |
| Tests — three suites, 37 tests                                                  |      411 |
| **Total**                                                                       | **1826** |

Measured with `git diff --numstat main -- client/src`. The server fixture is untouched.

**Why it is over, and what I would cut.** The brief excludes autogenerated files and
documentation and nothing else, so tests count, and I am not going to argue otherwise —
1,826 against ~1,500 is roughly 22% over.

Two things account for almost all of it: the test suite, and the two features nobody asked
for. Getting to ~1,500 would mean dropping the timing gutter and the trace summary _and_ most
of the tests, and I decided that a viewer that cannot show concurrency, backed by no evidence
that its ordering is correct, is a worse submission than one that is over the line. If the
number were binding, that is also the order I would cut in: the trace summary first, then the
timing gutter — and the tests last, because they are what makes the ordering claim checkable.

---

## Deviations from the PRD

`PRD.md` is the design as committed before implementation, and it was not edited afterwards.
Six things diverged.

**The theme is dark; the PRD specifies a warm paper palette and lists dark mode as a
non-goal.** This is the largest deviation. The warm ladder used tint for every distinction —
masthead, column header, search field, hover, selection, details header — which collapsed
chrome and content into one visual language. Worse, the strongest paper tint sat next to the
retriever amber in hue space, so interface chrome competed with the colours that encode run
type. The dark palette keeps hue strictly categorical: chrome is neutral zinc, and colour only
ever means "this is a chain / an llm / a retriever / a parser / an error". It was a token-value
change with no net implementation lines.

**Filters are React state, not URL state.** PRD §6 says selection _and_ filters live in the
URL; only selection does, as `?run=<id>`. This was decided before the code was written rather
than deleted afterwards. Linking someone to the run that failed is the workflow people
actually have, while encoding filter lists costs comma-joined parsing and three more params
for a link nobody sends.

**Nothing in the UI marks where the computed figures disagree with the reported ones.** PRD §4
says the UI "notes where its figure differs from the one the API reports", and it does not —
the root row shows the API's numbers, the summary shows the computed ones, and only this
README explains why they differ. Marking the root's three cells and putting the computed value
on hover is the smallest honest fix, at roughly fifteen lines.

**The trace summary states the totals but not the concentration.** The PRD argued for the
summary on the grounds that one run of 49 accounts for 94% of all tokens, and that a viewer
should say so up front. The shipped summary reports run count, wall time, tokens and cost, and
stops there. The narrative copy was cut for budget, and the supporting metrics were removed
along with it rather than left computing on every render for nobody to read.

**The raw JSON view is a fallback, not a toggle.** PRD requirement 5 promises it is "always
available". In practice `JsonView` renders any key whose shape the dedicated renderers do not
recognize, so nothing is ever hidden — but there is no control to see the raw form of a
payload that _did_ render, which is what the PRD implied. This is the one deviation I would
undo first if given the lines back; it is a small component and a piece of local state.

**No `ui/Tooltip.tsx`.** The PRD's architecture includes a Radix tooltip primitive; the timing
bar uses a native `title` attribute instead. That was the first item on the budget cut list and
it bought about 45 lines for a hover affordance the browser already provides.

Two additions, for completeness: `lib/api.ts` holds the shared fetch helper behind both hooks,
and an `--ink-muted` token was added for secondary text. There is also a contrast fix — a
selected row's run-type label switches to ink, because two of the type colours fall below
WCAG AA against the selection wash. The colour survives as the status marker, which is a
non-text indicator and needs only 3:1.

---

## What I would add next

1. **Keyboard navigation** — arrow keys through the tree, `enter` to select. The single most
   valuable missing thing, and the reason it is first.
2. **Adopt `dotted_order`** if the API begins providing it, replacing the explicit sort with a
   single lexicographic comparison.
3. **Virtualized rows**, once traces grow past a few hundred runs. Unnecessary at 49, and
   adding it now would be performance theatre.
4. **Live updates for pending runs**, since real traces stream while they execute — which is
   also what would make the pending state more than a contract.
5. **Multi-trace navigation**, once more than one trace exists to navigate between.
