# Dynamic Storage-Allocation Simulation: Design Spec

The agreed contract between the allocator code and the UI code. Build against this. If something here has to change, tell the group first: both halves depend on it.

Scope: ch9 slides 9.14–9.21 (contiguous allocation, holes, First/Best/Worst/Next-fit, merging on free, external/internal fragmentation, compaction, wait queue).

## Decisions

1. **Wait queue is strict FIFO.** Only the process at the head of the queue may be admitted. If it doesn't fit, everyone behind it waits too, even ones that would fit. A new request that arrives while the queue is not empty joins the back of the queue without searching.
2. **External fragmentation is shown as a percentage:** `(free − largestHole) / free × 100`, rounded. 0% means all free memory is one hole. When free is 0, show 0%. On-screen explanation: *"Share of free memory that is not in the largest hole, so it can't be used for one big request."*
3. **Comparison mode is required.** The same workload runs under all four algorithms, side by side.

## Files and owners

```
index.html            page layout; loads the scripts below in this order       (Maz)
css/style.css                                                                  (Member B)
js/allocator.js       pure logic, defines one global: Allocator                (Member A)
js/ui.js              drawing, step-through animation, comparison view         (Member B)
js/main.js            holds the current state, wires buttons to Allocator + UI (Maz)
js/theme.js           light / dark theme, loaded in <head>; toolbar button       (Maz)
js/i18n.js            all on-screen text in English and Arabic; the language switch (Maz)
js/help.js            quick guide tour and side documentation panel             (Maz)
js/docs-content.js    side documentation text, English and Arabic              (Maz)
tests/tests.html      open in a browser; runs tests/allocator.test.js          (Member A)
```

Use plain `<script>` tags, not `type="module"`. Chrome blocks ES modules on pages opened by double-click (`file://`).

## Data model

```js
// One state object. Blocks cover memory end to end, sorted by start, no gaps.
// pid === null means the block is a hole.
const state = {
  totalSize: 135,  // K
  unit: 1,         // allocation granularity in K; > 1 creates internal fragmentation
  blocks: [
    { start: 0,   size: 10, pid: 'OS', requested: 10 },
    { start: 10,  size: 8,  pid: null },
    { start: 18,  size: 6,  pid: 'P1', requested: 6 },
    { start: 24,  size: 16, pid: null },
    { start: 40,  size: 10, pid: 'P2', requested: 10 }, // last allocated block
    { start: 50,  size: 12, pid: null },
    { start: 62,  size: 6,  pid: 'P3', requested: 6 },
    { start: 68,  size: 20, pid: null },
    { start: 88,  size: 8,  pid: 'P4', requested: 8 },
    { start: 96,  size: 4,  pid: null },
    { start: 100, size: 6,  pid: 'P5', requested: 6 },
    { start: 106, size: 29, pid: null },                // runs to end of memory
  ],
  nextFitCursor: 50, // Next-fit starts searching here (end of last allocated block)
  waitQueue: [],     // [{ pid, size }], oldest first, strict FIFO
  failedCount: 0,    // requests that found no hole and had to wait
};
```

Only the hole sizes come from slide 9.18. The process sizes are invented, because the slide doesn't give them. Holes are not stored in a separate list: they are the blocks with `pid === null`.

## Allocator interface

Every function is pure: it never touches the DOM and never changes the state it was given. It always returns a new state.

```js
const Allocator = {
  create(totalSize, osSize, unit),       // -> state: OS at 0, one hole for the rest

  // What the UI calls when a process arrives. algorithm: 'first' | 'next' | 'best' | 'worst'
  // Validates, then: queue not empty -> joins the queue; else searches; no hole -> joins the queue.
  request(state, pid, size, algorithm),
  // -> { state,
  //      outcome,        // 'ALLOCATED' | 'QUEUED' | 'REJECTED'
  //      chosen,         // start address of the chosen hole, or null
  //      trace,          // [{ start, size, fits }] holes in the order examined ([] if it never searched)
  //      reason }        // null | 'QUEUE_NOT_EMPTY' | 'NO_HOLE' | 'INVALID_SIZE' | 'INVALID_PID' | 'DUPLICATE_PID' | 'TOO_LARGE'

  allocate(state, pid, size, algorithm), // the search itself, used by request() and by tests
  // -> { ok, state, chosen, trace, reason }

  free(state, pid),                      // -> { ok, state, mergedInto, reason }
                                         //    reason: null | 'NO_SUCH_PROCESS' | 'CANNOT_FREE_OS'
  admitWaiting(state, algorithm),        // strict FIFO: admit the head while it fits, stop at the first that doesn't
                                         // -> { state, admitted: [pid], traces: { [pid]: trace } }
                                         // main.js calls it after every free() and compact()
  compact(state),                        // -> { state, moved: [{ pid, from, to }] }
  stats(state),
  // -> { used, free, largestHole, holeCount, processCount,
  //      externalFragPct,   // decision 2
  //      internalFrag,      // sum of (size - requested) over processes, in K
  //      failedCount, queueLength }

  // Comparison mode (decision 3)
  randomWorkload(seed, count, maxSize),  // -> [{ op: 'request', pid, size } | { op: 'free', pid }]
                                         //    same seed -> same workload, so all 4 algorithms get identical input
  run(state, workload, algorithm),       // replays a workload; successful frees also run admitWaiting
                                         // -> { finalState, steps: [{ op, pid, outcome, state, stats }] }
                                         // Each step contains an independent state snapshot
                                         // after the operation and any waiting-process admissions.
};
```

`randomWorkload` uses a seeded generator (`s = s * 16807 % 2147483647`) so it stays pure and repeatable. It generates `free` operations only for previously requested PIDs that have not already received a `free` operation.

During `run()` replay, if a PID is queued or otherwise not currently allocated under a given algorithm, `free()` returns `NO_SUCH_PROCESS` without changing the memory layout or removing the process from the wait queue.

Each step returned by `run()` contains an independent snapshot of the memory state after the operation and any waiting-process admissions. These snapshots allow the UI to display the memory maps step by step in Comparison Mode without recalculating allocations. Snapshots must not share mutable references with each other or with `finalState`.

The UI never computes an allocation itself. It animates `trace` one entry at a time, then draws the returned `state`.

## Expected results (use as tests)

On the slide 9.18 state above, `allocate(state, 'P7', 14, algorithm)`:

| Algorithm | Chosen hole | Holes examined | Leftover hole |
|---|---|---|---|
| first | 24 (16K) | 8✗ 16✓ | start 38, size 2 |
| next | 68 (20K) | 12✗ 20✓ (starts at 50) | start 82, size 6 |
| best | 24 (16K) | all 6 | start 38, size 2 |
| worst | 106 (29K) | all 6 | start 120, size 15 |

`stats(state)` on the same starting state: free 89K, largest hole 29K, 6 holes, `externalFragPct` 67.

## Edge cases

- **Request larger than total memory minus the OS:** `REJECTED`, `TOO_LARGE`. Never queued, because it could never fit.
- **Size 0, negative, fractional (2.5) or not a number:** `REJECTED`, `INVALID_SIZE`. Sizes are whole numbers of K. The UI also blocks these in the form.
- **Empty process ID** (or only spaces): `REJECTED`, `INVALID_PID`. The form blocks it too.
- **Unknown algorithm name:** `allocate()`, `request()`, `admitWaiting()` and `run()` throw an `Error`, even when the request would only be queued. It is a programming mistake, not user input: the page only offers the four names.
- **Bad setup values:** `create()` doesn't check these; the form in `main.js` blocks them before calling the allocator.
- **Duplicate pid** (already allocated or already waiting): `REJECTED`, `DUPLICATE_PID`.
- **Freeing a pid that doesn't exist:** `ok: false`, `NO_SUCH_PROCESS`, state unchanged. Freeing the OS is `CANNOT_FREE_OS`. Removing a waiting process from the queue is out of scope.
- **Merging at the ends of memory:** check only neighbours that exist. The OS sits at address 0, so there's never a hole on the far left; a hole at the very end has no right neighbour.
- **Exact fit:** no 0K leftover hole is created.
- **Allocation unit:** round the request up to the unit first. A 13K request with a 4K unit takes 16K, and `requested` keeps 13.
- **Ties in Best/Worst-fit:** take the lowest address, i.e. the first one found.
- **Next-fit wrap-around:** search from the cursor to the end of memory, then from the start up to the cursor. A hole that contains the cursor (for example after `free()` merged holes around it) is searched first. After allocating, move the cursor to the end of the new block. After compaction, reset it to the end of the last process.
- **Strict FIFO blocking:** a large process at the head can hold up smaller ones behind it. That's intended (decision 1); the event log should say so when it happens.

## UI

| Control / display | Requirement it covers |
|---|---|
| Total memory, OS size, allocation unit, then Reset | User interaction (parameters) |
| Process ID + size + algorithm selector + Request | User interaction |
| Click a process block (or pick from a list) + Free | User interaction |
| Compact, Random workload | User interaction |
| Step mode: Next-step button walks through `trace` | Visually shows how the search works |
| Vertical memory map, holes dashed, addresses on the side | Visual demonstration |
| Hole table + wait queue list (head marked) | Shows the concept correctly (slide 9.15) |
| Stats: used/free, largest hole, external fragmentation %, internal fragmentation, failed searches, holes : processes ratio (≈ 0.5 means the 50-percent rule) | Shows the concept correctly |
| Event log in plain sentences ("P7 placed in 16K hole, 2K left") | Clarity for the demo |
| Comparison mode: one seed, four small memory maps side by side, stepped together, plus a final-stats table (external fragmentation %, failed searches, largest hole, holes) | Visual demonstration |
| Quick guide tour, side documentation (theory and differences from the slides), English / Arabic switch | Clarity for students |

## Colours and themes

Every colour in `css/style.css` is a CSS variable. The light values sit on `:root`, the dark ones on `:root[data-theme="dark"]`. `js/theme.js` is loaded in `<head>` so the saved theme is set before the page is drawn; with no saved choice it follows the system setting. Dark mode uses a blue-grey base (not black), off-white text and softened highlight colours, so the inspected / fits / best-so-far / chosen colours keep their meaning in both themes. Process colours come from a hue per process ID (`--hue`, set in `ui.js`); the theme sets the saturation and lightness.

## Text and languages

Every string the page shows lives in `js/i18n.js`, in English and Arabic, and is read with `I18N.t(key, params)`. Static text in `index.html` is marked `data-i18n="key"`. The event log stores each entry as a function that builds its sentence, so switching language rebuilds the whole log. Arabic switches the page to right-to-left; the CSS uses logical properties (`margin-inline-start`, `text-align: start`) so the layout mirrors. Algorithm names, process IDs and sizes (14K) stay in English in both languages, matching the slides. `allocator.js` has no text and is unchanged.
