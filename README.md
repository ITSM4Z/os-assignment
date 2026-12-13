# Dynamic Storage-Allocation Simulator

CS3608 Operating Systems, Assignment 2. An interactive, visual simulation of contiguous memory allocation
(Operating System Concepts, ch. 9, slides 9.14–9.21): First-fit, Next-fit, Best-fit and Worst-fit,
merging holes on free, external and internal fragmentation, compaction, and a strict-FIFO wait queue.

## Run it

Open `index.html` in a browser (double-click works; no server or install needed).

- **Simulator tab:** request and free processes, compact memory, or replay a random workload. With *Step mode* on,
  each request walks through the search one hole at a time before it is applied.
- **Compare algorithms tab:** the same random workload runs under all four algorithms, side by side, with a
  final-results table.
- **Quick guide:** a 10-step tour of the page. It opens on the first visit and again from the *Quick guide* button.
- **Learn the concepts:** a side panel that explains the problem, the four algorithms, freeing and merging,
  fragmentation, compaction, and where this simulator differs from the slides, with an English–Arabic glossary.
  Each algorithm has a *Try it* button that runs the slide 9.18 example with it.
- **Dark mode / Light mode:** a dark theme with a soft blue-grey base. It follows the system setting until you pick one,
  and remembers your choice.
- **العربية / English:** switches every label, message and the side panel between English and Arabic
  (right-to-left). The choice is remembered. Algorithm names and sizes stay in English, as in the slides.

## Run the tests

- **Allocator unit tests:** open `tests/tests.html` in a browser. It runs `tests/allocator.test.js` against `js/allocator.js`.
- **Requirements (QA) tests, allocator:** `node tests/qa-allocator.test.js`. Checks the slide 9.18 results, the
  DESIGN.md edge cases, and compares all four algorithms with an independent reference version on
  thousands of random operations.
- **Requirements (QA) tests, page:** open `tests/qa-ui.html` in a browser. It loads `index.html` in a frame and
  uses it like a student would: typing, clicking, stepping, comparing.

## Files

| File | What it does | Owner |
|---|---|---|
| `index.html` | Page layout; loads the scripts in order | Maz |
| `css/style.css` | Styling | Member B |
| `js/allocator.js` | Pure allocation logic (the global `Allocator`) | Member A |
| `js/ui.js` | Drawing: memory map, step-through, tables, comparison view (the global `MemoryUI`) | Member B |
| `js/main.js` | Holds the current state and wires the controls to `Allocator` and `MemoryUI` | Maz |
| `js/theme.js` | Light / dark mode: applies the saved or system theme and wires the toolbar button | Maz |
| `js/i18n.js` | Every on-screen string in English and Arabic, and the language switch (the global `I18N`) | Maz |
| `js/help.js` | Quick guide tour and the side documentation panel (the global `Help`) | Maz |
| `js/docs-content.js` | Text of the side documentation, in English and Arabic | Maz |
| `tests/tests.html`, `tests/allocator.test.js` | Allocator unit tests | Member A |
| `tests/qa-allocator.test.js`, `tests/qa-ui.html` | Tests written from the requirements (QA review) | Maz |
| `DESIGN.md` | The agreed design contract | Group |
| `PROMPT_LOG.md` | Prompts used with the LLM | Group |
