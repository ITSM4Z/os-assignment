/**
 * Complete unit test suite for Allocator:
 * create, allocate (first/best/next/worst), free, request, admitWaiting, compact,
 * stats, randomWorkload, and run.
 * Designed to run directly in a browser via tests/tests.html without external libraries.
 */
(function () {
  const resultsEl = document.getElementById('results');
  const summaryEl = document.getElementById('summary');
  let passed = 0;
  let failed = 0;

  /**
   * Throws an error if condition is falsy.
   */
  function assert(condition, message) {
    if (!condition) {
      throw new Error(message || 'Assertion failed');
    }
  }

  /**
   * Compares two JSON-serializable values for deep equality.
   */
  function assertDeepEqual(actual, expected, label) {
    const a = JSON.stringify(actual);
    const e = JSON.stringify(expected);
    if (a !== e) {
      throw new Error((label ? label + ': ' : '') + 'expected ' + e + ', got ' + a);
    }
  }

  /**
   * Verifies structural invariants of a memory state:
   * - Blocks cover [0, totalSize] contiguously with no gaps or overlaps.
   * - No block has size <= 0.
   * - No two adjacent blocks are free holes (all adjacent holes are merged).
   * - stats().used + stats().free === state.totalSize.
   */
  function assertValidMemoryLayout(state, label) {
    const prefix = label ? label + ': ' : '';
    assert(Array.isArray(state.blocks) && state.blocks.length > 0, prefix + 'blocks must be non-empty');

    let expectedStart = 0;
    for (let i = 0; i < state.blocks.length; i++) {
      const block = state.blocks[i];
      assert(block.size > 0, prefix + 'block at ' + block.start + ' has non-positive size ' + block.size);
      assert(
        block.start === expectedStart,
        prefix + 'expected block start ' + expectedStart + ', got ' + block.start
      );
      if (i > 0 && block.pid === null) {
        assert(
          state.blocks[i - 1].pid !== null,
          prefix + 'adjacent unmerged holes at ' + state.blocks[i - 1].start + ' and ' + block.start
        );
      }
      expectedStart += block.size;
    }

    assert(
      expectedStart === state.totalSize,
      prefix + 'blocks end at ' + expectedStart + ', expected totalSize ' + state.totalSize
    );

    const s = Allocator.stats(state);
    assert(
      s.used + s.free === state.totalSize,
      prefix + 'used (' + s.used + ') + free (' + s.free + ') != totalSize (' + state.totalSize + ')'
    );
  }

  /**
   * Runs one test case and renders its result in the HTML list and console.
   */
  function test(name, fn) {
    const li = document.createElement('li');
    try {
      fn();
      passed++;
      li.className = 'pass';
      li.textContent = name;
      console.log('PASS:', name);
    } catch (err) {
      failed++;
      li.className = 'fail';
      li.textContent = name + ' -> ' + err.message;
      console.error('FAIL:', name, err);
    }
    resultsEl.appendChild(li);
  }

  /**
   * Returns a fresh copy of the Slide 9.18 starting state from DESIGN.md.
   */
  function makeSlide918State() {
    return {
      totalSize: 135,
      unit: 1,
      blocks: [
        { start: 0,   size: 10, pid: 'OS', requested: 10 },
        { start: 10,  size: 8,  pid: null },
        { start: 18,  size: 6,  pid: 'P1', requested: 6 },
        { start: 24,  size: 16, pid: null },
        { start: 40,  size: 10, pid: 'P2', requested: 10 },
        { start: 50,  size: 12, pid: null },
        { start: 62,  size: 6,  pid: 'P3', requested: 6 },
        { start: 68,  size: 20, pid: null },
        { start: 88,  size: 8,  pid: 'P4', requested: 8 },
        { start: 96,  size: 4,  pid: null },
        { start: 100, size: 6,  pid: 'P5', requested: 6 },
        { start: 106, size: 29, pid: null },
      ],
      nextFitCursor: 50,
      waitQueue: [],
      failedCount: 0,
    };
  }

  // =========================================================================
  // 1. Step 1 & Step 2 Tests (Preserved)
  // =========================================================================

  test('create() initializes OS at 0 and one hole for the rest of memory', function () {
    const state = Allocator.create(135, 10, 1);
    assert(state.totalSize === 135, 'totalSize should be 135');
    assert(state.unit === 1, 'unit should be 1');
    assert(state.nextFitCursor === 10, 'nextFitCursor should start after OS');
    assertDeepEqual(state.waitQueue, [], 'waitQueue should be empty');
    assert(state.failedCount === 0, 'failedCount should be 0');
    assertDeepEqual(
      state.blocks,
      [
        { start: 0, size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 125, pid: null },
      ],
      'blocks'
    );
  });

  test('Slide 9.18 First-fit: allocate P7 (14K) chooses hole at 24 (16K), leaves 2K hole at 38', function () {
    const initial = makeSlide918State();
    const res = Allocator.allocate(initial, 'P7', 14, 'first');

    assert(res.ok === true, 'ok should be true');
    assert(res.reason === null, 'reason should be null');
    assert(res.chosen === 24, 'chosen start should be 24');

    assertDeepEqual(
      res.trace,
      [
        { start: 10, size: 8, fits: false },
        { start: 24, size: 16, fits: true },
      ],
      'first-fit trace'
    );

    const p7 = res.state.blocks.find((b) => b.pid === 'P7');
    const leftover = res.state.blocks.find((b) => b.start === 38);
    assertDeepEqual(p7, { start: 24, size: 14, pid: 'P7', requested: 14 }, 'P7 block');
    assertDeepEqual(leftover, { start: 38, size: 2, pid: null }, 'leftover hole');
  });

  test('Slide 9.18 Best-fit: allocate P7 (14K) inspects all 6 holes, chooses 24 (16K), leaves 2K hole at 38', function () {
    const initial = makeSlide918State();
    const res = Allocator.allocate(initial, 'P7', 14, 'best');

    assert(res.ok === true, 'ok should be true');
    assert(res.reason === null, 'reason should be null');
    assert(res.chosen === 24, 'chosen start should be 24');

    assertDeepEqual(
      res.trace,
      [
        { start: 10, size: 8, fits: false },
        { start: 24, size: 16, fits: true },
        { start: 50, size: 12, fits: false },
        { start: 68, size: 20, fits: true },
        { start: 96, size: 4, fits: false },
        { start: 106, size: 29, fits: true },
      ],
      'best-fit trace'
    );

    const p7 = res.state.blocks.find((b) => b.pid === 'P7');
    const leftover = res.state.blocks.find((b) => b.start === 38);
    assertDeepEqual(p7, { start: 24, size: 14, pid: 'P7', requested: 14 }, 'P7 block');
    assertDeepEqual(leftover, { start: 38, size: 2, pid: null }, 'leftover hole');
  });

  test('First-fit and Best-fit select different holes for a 10K request on Slide 9.18 state', function () {
    const initial = makeSlide918State();

    const firstRes = Allocator.allocate(initial, 'P7', 10, 'first');
    assert(firstRes.ok === true, 'first-fit should succeed');
    assert(firstRes.chosen === 24, 'first-fit should choose hole at 24 (16K)');
    assert(firstRes.trace.length === 2, 'first-fit should stop after 2 holes');
    assertDeepEqual(
      firstRes.state.blocks.find((b) => b.start === 34),
      { start: 34, size: 6, pid: null },
      'first-fit leftover hole'
    );

    const bestRes = Allocator.allocate(initial, 'P7', 10, 'best');
    assert(bestRes.ok === true, 'best-fit should succeed');
    assert(bestRes.chosen === 50, 'best-fit should choose hole at 50 (12K)');
    assert(bestRes.trace.length === 6, 'best-fit should inspect all 6 holes');
    assertDeepEqual(
      bestRes.state.blocks.find((b) => b.start === 60),
      { start: 60, size: 2, pid: null },
      'best-fit leftover hole'
    );

    assert(firstRes.chosen !== bestRes.chosen, 'first-fit and best-fit must pick different holes');
  });

  test('allocate() is pure and does not mutate the input state', function () {
    const initial = makeSlide918State();
    const snapshot = JSON.stringify(initial);

    Allocator.allocate(initial, 'P7', 14, 'first');
    Allocator.allocate(initial, 'P7', 14, 'best');

    assert(JSON.stringify(initial) === snapshot, 'input state was mutated');
  });

  test('Failure cases always return a brand-new state object without altering values', function () {
    const initial = makeSlide918State();
    const cases = [
      { label: 'INVALID_SIZE', res: Allocator.allocate(initial, 'P7', 0, 'first') },
      { label: 'DUPLICATE_PID', res: Allocator.allocate(initial, 'P1', 4, 'first') },
      { label: 'TOO_LARGE', res: Allocator.allocate(initial, 'P7', 126, 'first') },
      { label: 'NO_HOLE', res: Allocator.allocate(initial, 'P7', 40, 'best') },
    ];

    cases.forEach(function (entry) {
      assert(entry.res.ok === false, entry.label + ': ok should be false');
      assert(entry.res.reason === entry.label, entry.label + ': unexpected reason');
      assert(entry.res.state !== initial, entry.label + ': must return a new state reference');
      assert(
        entry.res.state.blocks !== initial.blocks,
        entry.label + ': must return a new blocks array'
      );
      assert(
        entry.res.state.waitQueue !== initial.waitQueue,
        entry.label + ': must return a new waitQueue array'
      );
      assertDeepEqual(entry.res.state, initial, entry.label + ': state contents should match');
    });
  });

  test('Exact fit does not leave a 0K hole', function () {
    const initial = makeSlide918State();
    const res = Allocator.allocate(initial, 'P7', 16, 'first');

    assert(res.ok === true, 'ok should be true');
    assert(res.chosen === 24, 'chosen should be 24');
    assert(
      !res.state.blocks.some((b) => b.size === 0),
      'blocks should not contain a 0K hole'
    );
  });

  test('Allocation unit > 1 rounds allocated size up while preserving requested size', function () {
    const state = Allocator.create(100, 10, 4);
    const res = Allocator.allocate(state, 'P1', 13, 'first');

    assert(res.ok === true, 'ok should be true');
    const p1 = res.state.blocks.find((b) => b.pid === 'P1');
    assertDeepEqual(p1, { start: 10, size: 16, pid: 'P1', requested: 13 }, 'aligned P1 block');
  });

  test('Rejects with TOO_LARGE when rounding up to allocation unit exceeds user memory', function () {
    const state = Allocator.create(135, 10, 4);
    const res = Allocator.allocate(state, 'P1', 125, 'first');

    assert(res.ok === false, 'ok should be false');
    assert(res.reason === 'TOO_LARGE', 'reason should be TOO_LARGE');
    assert(res.chosen === null, 'chosen should be null');
    assertDeepEqual(res.trace, [], 'trace should be empty');
    assert(res.state !== state, 'must return a new state object');
  });

  test('Best-fit breaks ties by choosing the lowest starting address', function () {
    const state = {
      totalSize: 50,
      unit: 1,
      blocks: [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 10, pid: null },
        { start: 20, size: 10, pid: 'P1', requested: 10 },
        { start: 30, size: 10, pid: null },
        { start: 40, size: 10, pid: 'P2', requested: 10 },
      ],
      nextFitCursor: 10,
      waitQueue: [],
      failedCount: 0,
    };

    const res = Allocator.allocate(state, 'P3', 8, 'best');
    assert(res.ok === true, 'ok should be true');
    assert(res.chosen === 10, 'should pick first 10K hole at address 10');
  });

  test('Returns NO_HOLE when no free hole is large enough', function () {
    const initial = makeSlide918State();
    const res = Allocator.allocate(initial, 'P7', 40, 'best');

    assert(res.ok === false, 'ok should be false');
    assert(res.chosen === null, 'chosen should be null');
    assert(res.reason === 'NO_HOLE', 'reason should be NO_HOLE');
    assert(res.trace.length === 6, 'best-fit should still record all 6 checked holes');
  });

  test('Rejects invalid sizes, duplicate PIDs, and requests larger than user memory', function () {
    const initial = makeSlide918State();

    const badSize = Allocator.allocate(initial, 'P7', 0, 'first');
    assert(badSize.ok === false && badSize.reason === 'INVALID_SIZE', 'size 0 -> INVALID_SIZE');

    const negSize = Allocator.allocate(initial, 'P7', -5, 'best');
    assert(negSize.ok === false && negSize.reason === 'INVALID_SIZE', 'negative -> INVALID_SIZE');

    const dupPid = Allocator.allocate(initial, 'P1', 4, 'first');
    assert(dupPid.ok === false && dupPid.reason === 'DUPLICATE_PID', 'existing PID -> DUPLICATE_PID');

    const tooBig = Allocator.allocate(initial, 'P7', 126, 'first');
    assert(tooBig.ok === false && tooBig.reason === 'TOO_LARGE', '> 135 - 10 -> TOO_LARGE');
  });

  test('Slide 9.18 Next-fit: allocate P7 (14K) starts at 50, chooses 68 (20K), leaves 6K hole at 82', function () {
    const initial = makeSlide918State();
    const res = Allocator.allocate(initial, 'P7', 14, 'next');

    assert(res.ok === true, 'ok should be true');
    assert(res.reason === null, 'reason should be null');
    assert(res.chosen === 68, 'chosen start should be 68');
    assert(res.state.nextFitCursor === 82, 'nextFitCursor should update to end of P7 (82)');

    assertDeepEqual(
      res.trace,
      [
        { start: 50, size: 12, fits: false },
        { start: 68, size: 20, fits: true },
      ],
      'next-fit trace'
    );

    const p7 = res.state.blocks.find((b) => b.pid === 'P7');
    const leftover = res.state.blocks.find((b) => b.start === 82);
    assertDeepEqual(p7, { start: 68, size: 14, pid: 'P7', requested: 14 }, 'P7 block');
    assertDeepEqual(leftover, { start: 82, size: 6, pid: null }, 'leftover hole');
  });

  test('Slide 9.18 Worst-fit: allocate P7 (14K) inspects all 6 holes, chooses 106 (29K), leaves 15K hole at 120', function () {
    const initial = makeSlide918State();
    const res = Allocator.allocate(initial, 'P7', 14, 'worst');

    assert(res.ok === true, 'ok should be true');
    assert(res.reason === null, 'reason should be null');
    assert(res.chosen === 106, 'chosen start should be 106');
    assert(res.state.nextFitCursor === 120, 'nextFitCursor should update to end of P7 (120)');

    assertDeepEqual(
      res.trace,
      [
        { start: 10, size: 8, fits: false },
        { start: 24, size: 16, fits: true },
        { start: 50, size: 12, fits: false },
        { start: 68, size: 20, fits: true },
        { start: 96, size: 4, fits: false },
        { start: 106, size: 29, fits: true },
      ],
      'worst-fit trace'
    );

    const p7 = res.state.blocks.find((b) => b.pid === 'P7');
    const leftover = res.state.blocks.find((b) => b.start === 120);
    assertDeepEqual(p7, { start: 106, size: 14, pid: 'P7', requested: 14 }, 'P7 block');
    assertDeepEqual(leftover, { start: 120, size: 15, pid: null }, 'leftover hole');
  });

  test('Next-fit wraps around to the start of memory when holes after cursor are too small', function () {
    const state = {
      totalSize: 90,
      unit: 1,
      blocks: [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 6,  pid: null },
        { start: 16, size: 8,  pid: 'P1', requested: 8 },
        { start: 24, size: 20, pid: null },
        { start: 44, size: 6,  pid: 'P2', requested: 6 },
        { start: 50, size: 12, pid: null },
        { start: 62, size: 8,  pid: 'P3', requested: 8 },
        { start: 70, size: 10, pid: null },
        { start: 80, size: 10, pid: 'P4', requested: 10 },
      ],
      nextFitCursor: 50,
      waitQueue: [],
      failedCount: 0,
    };

    const res = Allocator.allocate(state, 'P5', 18, 'next');

    assert(res.ok === true, 'ok should be true');
    assert(res.chosen === 24, 'should wrap around and choose hole at 24');
    assert(res.state.nextFitCursor === 42, 'nextFitCursor should update to 24 + 18 = 42');
    assertDeepEqual(
      res.trace,
      [
        { start: 50, size: 12, fits: false },
        { start: 70, size: 10, fits: false },
        { start: 10, size: 6,  fits: false },
        { start: 24, size: 20, fits: true },
      ],
      'next-fit wrap-around trace'
    );
  });

  test('Next-fit updates nextFitCursor across consecutive allocations', function () {
    const state = Allocator.create(100, 10, 1);

    const r1 = Allocator.allocate(state, 'P1', 15, 'next');
    assert(r1.ok === true && r1.chosen === 10, 'P1 placed at 10');
    assert(r1.state.nextFitCursor === 25, 'cursor moves to 25 after P1');

    const r2 = Allocator.allocate(r1.state, 'P2', 20, 'next');
    assert(r2.ok === true && r2.chosen === 25, 'P2 placed at 25');
    assert(r2.state.nextFitCursor === 45, 'cursor moves to 45 after P2');

    const r3 = Allocator.allocate(r2.state, 'P3', 10, 'next');
    assert(r3.ok === true && r3.chosen === 45, 'P3 placed at 45');
    assert(r3.state.nextFitCursor === 55, 'cursor moves to 55 after P3');
  });

  test('Next-fit wraps cleanly to the beginning when nextFitCursor reaches the end of memory', function () {
    const state = {
      totalSize: 100,
      unit: 1,
      blocks: [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 30, pid: null },
        { start: 40, size: 60, pid: 'P1', requested: 60 },
      ],
      nextFitCursor: 100,
      waitQueue: [],
      failedCount: 0,
    };

    const res = Allocator.allocate(state, 'P2', 12, 'next');
    assert(res.ok === true, 'ok should be true');
    assert(res.chosen === 10, 'should wrap to hole at 10');
    assert(res.state.nextFitCursor === 22, 'cursor should advance to 22');
    assertDeepEqual(
      res.trace,
      [{ start: 10, size: 30, fits: true }],
      'trace should check hole at 10 after wrapping'
    );
  });

  test('Worst-fit breaks ties by choosing the lowest starting address', function () {
    const state = {
      totalSize: 70,
      unit: 1,
      blocks: [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 20, pid: null },
        { start: 30, size: 10, pid: 'P1', requested: 10 },
        { start: 40, size: 20, pid: null },
        { start: 60, size: 10, pid: 'P2', requested: 10 },
      ],
      nextFitCursor: 10,
      waitQueue: [],
      failedCount: 0,
    };

    const res = Allocator.allocate(state, 'P3', 12, 'worst');
    assert(res.ok === true, 'ok should be true');
    assert(res.chosen === 10, 'should pick first 20K hole at address 10 over second 20K hole at 40');
    assert(res.trace.length === 2, 'worst-fit should examine both 20K holes');
  });

  test('Exact fit does not leave a 0K hole for Next-fit and Worst-fit', function () {
    const initial = makeSlide918State();

    const nextRes = Allocator.allocate(initial, 'P7', 20, 'next');
    assert(nextRes.ok === true && nextRes.chosen === 68, 'next-fit exact fit at 68');
    assert(nextRes.state.nextFitCursor === 88, 'next-fit cursor should advance to 88');
    assert(!nextRes.state.blocks.some((b) => b.size === 0), 'next-fit: no 0K hole');

    const worstRes = Allocator.allocate(initial, 'P7', 29, 'worst');
    assert(worstRes.ok === true && worstRes.chosen === 106, 'worst-fit exact fit at 106');
    assert(worstRes.state.nextFitCursor === 135, 'worst-fit cursor should advance to 135');
    assert(!worstRes.state.blocks.some((b) => b.size === 0), 'worst-fit: no 0K hole');
  });

  test('Returns NO_HOLE and new state references for Next-fit and Worst-fit when no hole fits', function () {
    const initial = makeSlide918State();

    const nextRes = Allocator.allocate(initial, 'P7', 40, 'next');
    assert(nextRes.ok === false, 'next-fit: ok should be false');
    assert(nextRes.chosen === null, 'next-fit: chosen should be null');
    assert(nextRes.reason === 'NO_HOLE', 'next-fit: reason should be NO_HOLE');
    assert(nextRes.state !== initial, 'next-fit: must return a new state on failure');
    assert(nextRes.state.blocks !== initial.blocks, 'next-fit: must clone blocks on failure');
    assertDeepEqual(
      nextRes.trace,
      [
        { start: 50,  size: 12, fits: false },
        { start: 68,  size: 20, fits: false },
        { start: 96,  size: 4,  fits: false },
        { start: 106, size: 29, fits: false },
        { start: 10,  size: 8,  fits: false },
        { start: 24,  size: 16, fits: false },
      ],
      'next-fit full wrap-around failure trace'
    );

    const worstRes = Allocator.allocate(initial, 'P7', 40, 'worst');
    assert(worstRes.ok === false, 'worst-fit: ok should be false');
    assert(worstRes.chosen === null, 'worst-fit: chosen should be null');
    assert(worstRes.reason === 'NO_HOLE', 'worst-fit: reason should be NO_HOLE');
    assert(worstRes.state !== initial, 'worst-fit: must return a new state on failure');
    assert(worstRes.state.blocks !== initial.blocks, 'worst-fit: must clone blocks on failure');
    assert(worstRes.trace.length === 6, 'worst-fit: should inspect all 6 holes');
  });

  test('Next-fit and Worst-fit preserve input state immutability and apply unit rounding', function () {
    const initial = makeSlide918State();
    const snapshot = JSON.stringify(initial);

    const nextOk = Allocator.allocate(initial, 'P7', 14, 'next');
    const worstOk = Allocator.allocate(initial, 'P7', 14, 'worst');
    assert(nextOk.state !== initial && worstOk.state !== initial, 'must return new state objects');
    assert(JSON.stringify(initial) === snapshot, 'input state was mutated');

    const unitState = Allocator.create(100, 10, 4);
    const alignedRes = Allocator.allocate(unitState, 'P1', 13, 'next');
    assert(alignedRes.ok === true, 'aligned next-fit allocation should succeed');
    assert(alignedRes.state.nextFitCursor === 26, 'cursor should advance by aligned size (10 + 16 = 26)');
    assertDeepEqual(
      alignedRes.state.blocks.find((b) => b.pid === 'P1'),
      { start: 10, size: 16, pid: 'P1', requested: 13 },
      'aligned P1 block'
    );
  });

  // =========================================================================
  // 2. Step 3 Tests: free, request, admitWaiting, compact, stats (Preserved)
  // =========================================================================

  test('free() merges holes on the left, right, both sides, and without neighbours', function () {
    const state = {
      totalSize: 40,
      unit: 1,
      blocks: [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 5,  pid: 'P1', requested: 5 },
        { start: 15, size: 10, pid: 'P2', requested: 10 },
        { start: 25, size: 5,  pid: 'P3', requested: 5 },
        { start: 30, size: 10, pid: null },
      ],
      nextFitCursor: 10,
      waitQueue: [],
      failedCount: 0,
    };

    const r1 = Allocator.free(state, 'P1');
    assert(r1.ok === true && r1.reason === null, 'free P1 should succeed');
    assertDeepEqual(r1.mergedInto, { start: 10, size: 5 }, 'P1 standalone hole');

    const r2 = Allocator.free(r1.state, 'P3');
    assert(r2.ok === true, 'free P3 should succeed');
    assertDeepEqual(r2.mergedInto, { start: 25, size: 15 }, 'P3 merges right');

    const r3 = Allocator.free(r2.state, 'P2');
    assert(r3.ok === true, 'free P2 should succeed');
    assertDeepEqual(r3.mergedInto, { start: 10, size: 30 }, 'P2 merges left and right');
    assertDeepEqual(
      r3.state.blocks,
      [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 30, pid: null },
      ],
      'all free space coalesced into one 30K hole'
    );

    const leftOnlyState = {
      totalSize: 30,
      unit: 1,
      blocks: [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 5,  pid: null },
        { start: 15, size: 5,  pid: 'P1', requested: 5 },
        { start: 20, size: 10, pid: 'P2', requested: 10 },
      ],
      nextFitCursor: 10,
      waitQueue: [],
      failedCount: 0,
    };
    const leftOnlyRes = Allocator.free(leftOnlyState, 'P1');
    assert(leftOnlyRes.ok === true, 'left-only merge should succeed');
    assertDeepEqual(leftOnlyRes.mergedInto, { start: 10, size: 10 }, 'P1 merges left into 10..20');
  });

  test('free() at end of memory handles missing right neighbour cleanly', function () {
    const state = {
      totalSize: 30,
      unit: 1,
      blocks: [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 10, pid: null },
        { start: 20, size: 10, pid: 'P1', requested: 10 },
      ],
      nextFitCursor: 10,
      waitQueue: [],
      failedCount: 0,
    };

    const res = Allocator.free(state, 'P1');
    assert(res.ok === true, 'freeing process at end of memory should succeed');
    assertDeepEqual(res.mergedInto, { start: 10, size: 20 }, 'merges with left hole to end of memory');
    assertDeepEqual(
      res.state.blocks,
      [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 20, pid: null },
      ],
      'blocks after freeing end process'
    );
  });

  test('free() rejects nonexistent PIDs, queued PIDs, and OS while preserving immutability', function () {
    const initial = makeSlide918State();
    initial.waitQueue = [{ pid: 'P9', size: 10 }];
    const snapshot = JSON.stringify(initial);

    const noSuch = Allocator.free(initial, 'P99');
    assert(noSuch.ok === false, 'nonexistent PID: ok should be false');
    assert(noSuch.reason === 'NO_SUCH_PROCESS', 'nonexistent PID: reason should be NO_SUCH_PROCESS');
    assert(noSuch.mergedInto === null, 'nonexistent PID: mergedInto should be null');
    assert(noSuch.state !== initial, 'nonexistent PID: must return a new state reference');

    const queuedPid = Allocator.free(initial, 'P9');
    assert(queuedPid.ok === false && queuedPid.reason === 'NO_SUCH_PROCESS', 'queued PID is not in memory');

    const osRes = Allocator.free(initial, 'OS');
    assert(osRes.ok === false, 'free OS: ok should be false');
    assert(osRes.reason === 'CANNOT_FREE_OS', 'free OS: reason should be CANNOT_FREE_OS');
    assert(osRes.mergedInto === null, 'free OS: mergedInto should be null');
    assert(osRes.state !== initial, 'free OS: must return a new state reference');

    assert(JSON.stringify(initial) === snapshot, 'input state must not be mutated');
  });

  test('request() handles ALLOCATED, QUEUED (NO_HOLE and QUEUE_NOT_EMPTY), and REJECTED outcomes', function () {
    const initial = makeSlide918State();

    const allocRes = Allocator.request(initial, 'P7', 14, 'first');
    assert(allocRes.outcome === 'ALLOCATED', 'outcome should be ALLOCATED');
    assert(allocRes.chosen === 24, 'chosen hole should be 24');
    assert(allocRes.reason === null, 'reason should be null');
    assert(allocRes.trace.length === 2, 'trace should record examined holes');
    assert(allocRes.state.failedCount === 0, 'failedCount stays 0 on success');

    const noHoleRes = Allocator.request(allocRes.state, 'P8', 40, 'first');
    assert(noHoleRes.outcome === 'QUEUED', 'outcome should be QUEUED');
    assert(noHoleRes.chosen === null, 'chosen should be null');
    assert(noHoleRes.reason === 'NO_HOLE', 'reason should be NO_HOLE');
    assert(noHoleRes.trace.length === 6, 'should have searched all 6 holes before queuing');
    assert(noHoleRes.state.failedCount === 1, 'failedCount increments to 1');
    assertDeepEqual(noHoleRes.state.waitQueue, [{ pid: 'P8', size: 40 }], 'P8 added to waitQueue');

    const behindQueueRes = Allocator.request(noHoleRes.state, 'P9', 4, 'first');
    assert(behindQueueRes.outcome === 'QUEUED', 'outcome should be QUEUED');
    assert(behindQueueRes.chosen === null, 'chosen should be null');
    assert(behindQueueRes.reason === 'QUEUE_NOT_EMPTY', 'reason should be QUEUE_NOT_EMPTY');
    assertDeepEqual(behindQueueRes.trace, [], 'must not search holes when queue is non-empty');
    assert(behindQueueRes.state.failedCount === 1, 'failedCount must NOT increment when queue was non-empty');
    assertDeepEqual(
      behindQueueRes.state.waitQueue,
      [
        { pid: 'P8', size: 40 },
        { pid: 'P9', size: 4 },
      ],
      'P9 joins back of FIFO queue'
    );

    const dupInQueue = Allocator.request(behindQueueRes.state, 'P9', 4, 'first');
    assert(dupInQueue.outcome === 'REJECTED', 'duplicate queued PID should be REJECTED');
    assert(dupInQueue.reason === 'DUPLICATE_PID', 'reason should be DUPLICATE_PID');
    assertDeepEqual(dupInQueue.trace, [], 'trace should be empty');
    assert(dupInQueue.state.waitQueue.length === 2, 'queue unchanged on rejection');

    const badSize = Allocator.request(behindQueueRes.state, 'P10', -2, 'first');
    assert(badSize.outcome === 'REJECTED' && badSize.reason === 'INVALID_SIZE', 'negative size REJECTED');

    const unitState = Allocator.create(135, 10, 4);
    const tooLargeAligned = Allocator.request(unitState, 'P1', 125, 'first');
    assert(tooLargeAligned.outcome === 'REJECTED', 'aligned overflow should be REJECTED');
    assert(tooLargeAligned.reason === 'TOO_LARGE', 'reason should be TOO_LARGE');
    assert(tooLargeAligned.state.failedCount === 0, 'rejected request does not increment failedCount');
    assert(tooLargeAligned.state.waitQueue.length === 0, 'rejected request is never queued');
  });

  test('admitWaiting() enforces strict FIFO: admits fitting heads and stops at first non-fitting process', function () {
    const state = {
      totalSize: 45,
      unit: 1,
      blocks: [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 10, pid: null },
        { start: 20, size: 10, pid: 'P1', requested: 10 },
        { start: 30, size: 15, pid: null },
      ],
      nextFitCursor: 10,
      waitQueue: [
        { pid: 'P2', size: 10 },
        { pid: 'P3', size: 20 },
        { pid: 'P4', size: 5 },
      ],
      failedCount: 2,
    };

    const res = Allocator.admitWaiting(state, 'first');

    assertDeepEqual(res.admitted, ['P2'], 'only P2 should be admitted before P3 blocks the queue');
    assert(Array.isArray(res.traces.P2) && res.traces.P2.length === 1, 'traces should include P2 search trace');
    assert(res.traces.P3 === undefined && res.traces.P4 === undefined, 'blocked processes should not be admitted');
    assert(res.state.blocks.some((b) => b.pid === 'P2' && b.start === 10), 'P2 allocated at 10 without DUPLICATE_PID');
    assert(!res.state.blocks.some((b) => b.pid === 'P4'), 'P4 must not bypass P3');
    assertDeepEqual(
      res.state.waitQueue,
      [
        { pid: 'P3', size: 20 },
        { pid: 'P4', size: 5 },
      ],
      'P3 remains head of waitQueue followed by P4'
    );
    assert(res.state.failedCount === 2, 'admitWaiting must not change failedCount');
  });

  test('compact() packs processes after OS in order, records moved offsets, and resets nextFitCursor', function () {
    const initial = makeSlide918State();
    const res = Allocator.compact(initial);

    assertDeepEqual(
      res.moved,
      [
        { pid: 'P1', from: 18, to: 10 },
        { pid: 'P2', from: 40, to: 16 },
        { pid: 'P3', from: 62, to: 26 },
        { pid: 'P4', from: 88, to: 32 },
        { pid: 'P5', from: 100, to: 40 },
      ],
      'moved process list'
    );

    assertDeepEqual(
      res.state.blocks,
      [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 6,  pid: 'P1', requested: 6 },
        { start: 16, size: 10, pid: 'P2', requested: 10 },
        { start: 26, size: 6,  pid: 'P3', requested: 6 },
        { start: 32, size: 8,  pid: 'P4', requested: 8 },
        { start: 40, size: 6,  pid: 'P5', requested: 6 },
        { start: 46, size: 89, pid: null },
      ],
      'compacted memory blocks'
    );

    assert(res.state.nextFitCursor === 46, 'nextFitCursor should reset to end of last process (46)');

    const secondCompact = Allocator.compact(res.state);
    assertDeepEqual(secondCompact.moved, [], 'no processes move when already compacted');
    assert(secondCompact.state.nextFitCursor === 46, 'nextFitCursor remains 46');
  });

  test('compact() with completely full memory leaves no 0K hole and sets cursor to totalSize', function () {
    const fullState = {
      totalSize: 30,
      unit: 1,
      blocks: [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 8,  pid: 'P1', requested: 8 },
        { start: 18, size: 12, pid: 'P2', requested: 12 },
      ],
      nextFitCursor: 10,
      waitQueue: [],
      failedCount: 0,
    };

    const res = Allocator.compact(fullState);
    assertDeepEqual(res.moved, [], 'no processes moved');
    assert(!res.state.blocks.some((b) => b.size === 0), 'must not create a 0K hole');
    assert(res.state.nextFitCursor === 30, 'nextFitCursor should be at end of last process (30)');
  });

  test('stats() computes expected Slide 9.18 statistics, internal fragmentation, and zero-free edge case', function () {
    const slide918 = makeSlide918State();
    const s1 = Allocator.stats(slide918);
    assertDeepEqual(
      s1,
      {
        used: 46,
        free: 89,
        largestHole: 29,
        holeCount: 6,
        processCount: 5,
        externalFragPct: 67,
        internalFrag: 0,
        failedCount: 0,
        queueLength: 0,
      },
      'Slide 9.18 stats'
    );

    let unitState = Allocator.create(50, 10, 4);
    unitState = Allocator.request(unitState, 'P1', 5, 'first').state;
    unitState = Allocator.request(unitState, 'P2', 10, 'first').state;
    const s2 = Allocator.stats(unitState);
    assertDeepEqual(
      s2,
      {
        used: 30,
        free: 20,
        largestHole: 20,
        holeCount: 1,
        processCount: 2,
        externalFragPct: 0,
        internalFrag: 5,
        failedCount: 0,
        queueLength: 0,
      },
      'internal fragmentation and single-hole stats'
    );

    const fullState = {
      totalSize: 20,
      unit: 1,
      blocks: [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 10, pid: 'P1', requested: 10 },
      ],
      nextFitCursor: 20,
      waitQueue: [{ pid: 'P2', size: 4 }],
      failedCount: 1,
    };
    const s3 = Allocator.stats(fullState);
    assertDeepEqual(
      s3,
      {
        used: 20,
        free: 0,
        largestHole: 0,
        holeCount: 0,
        processCount: 1,
        externalFragPct: 0,
        internalFrag: 0,
        failedCount: 1,
        queueLength: 1,
      },
      'zero free memory stats'
    );
  });

  test('free(), request(), admitWaiting(), and compact() never mutate input state', function () {
    const state = makeSlide918State();
    state.waitQueue = [{ pid: 'P9', size: 8 }];
    const snapshot = JSON.stringify(state);

    Allocator.free(state, 'P1');
    Allocator.request(state, 'P10', 4, 'first');
    Allocator.admitWaiting(state, 'first');
    Allocator.compact(state);

    assert(JSON.stringify(state) === snapshot, 'input state was mutated by Step 3 functions');
  });

  // =========================================================================
  // 3. Final Stage Tests: randomWorkload() & run() (Preserved + Approved Updates)
  // =========================================================================

  test('randomWorkload() is deterministic for the same seed and parameters', function () {
    const w1 = Allocator.randomWorkload(12345, 25, 32);
    const w2 = Allocator.randomWorkload(12345, 25, 32);
    const w3 = Allocator.randomWorkload(99999, 25, 32);

    assertDeepEqual(w1, w2, 'same seed must produce identical workload');
    assert(
      JSON.stringify(w1) !== JSON.stringify(w3),
      'different seeds should produce different workloads'
    );
    assert(w1.length === 25, 'workload length should match count');
  });

  test('randomWorkload() generates valid operations and only frees previously requested PIDs once', function () {
    const workload = Allocator.randomWorkload(7, 40, 25);
    const livePids = new Set();
    const seenPids = new Set();

    assert(workload.length === 40, 'expected 40 operations');
    assert(workload[0].op === 'request', 'first operation must be a request');

    workload.forEach(function (entry, idx) {
      if (entry.op === 'request') {
        assert(typeof entry.pid === 'string' && entry.pid.length > 0, 'step ' + idx + ': valid pid');
        assert(!seenPids.has(entry.pid), 'step ' + idx + ': request PID must be unique');
        assert(
          Number.isInteger(entry.size) && entry.size >= 1 && entry.size <= 25,
          'step ' + idx + ': size ' + entry.size + ' must be in 1..maxSize'
        );
        seenPids.add(entry.pid);
        livePids.add(entry.pid);
      } else if (entry.op === 'free') {
        assert(
          livePids.has(entry.pid),
          'step ' + idx + ': free(' + entry.pid + ') must target a previously requested unfreed PID'
        );
        livePids.delete(entry.pid);
      } else {
        throw new Error('Unexpected op at step ' + idx + ': ' + entry.op);
      }
    });
  });

  test('run() executes identical workloads across all 4 algorithms and preserves layout invariants', function () {
    const baseState = Allocator.create(120, 10, 1);
    const workload = Allocator.randomWorkload(2026, 30, 35);
    const algorithms = ['first', 'next', 'best', 'worst'];
    const runs = {};

    algorithms.forEach(function (algo) {
      const result = Allocator.run(baseState, workload, algo);
      runs[algo] = result;

      assert(result.steps.length === workload.length, algo + ': steps length must equal workload length');
      assertValidMemoryLayout(result.finalState, algo + ' finalState');

      result.steps.forEach(function (step, idx) {
        assert(step.op === workload[idx].op, algo + ' step ' + idx + ': op mismatch');
        assert(step.pid === workload[idx].pid, algo + ' step ' + idx + ': pid mismatch');
        assert(typeof step.outcome === 'string', algo + ' step ' + idx + ': outcome must be a string');
        assertValidMemoryLayout(step.state, algo + ' step ' + idx + ' state snapshot');
        assert(
          step.stats.used + step.stats.free === baseState.totalSize,
          algo + ' step ' + idx + ': used + free must equal totalSize'
        );
      });

      assertDeepEqual(
        result.steps[result.steps.length - 1].stats,
        Allocator.stats(result.finalState),
        algo + ': last step stats must match finalState stats'
      );
    });

    const serializedFinals = new Set(algorithms.map((a) => JSON.stringify(runs[a].finalState.blocks)));
    assert(serializedFinals.size > 1, 'algorithms should diverge on a non-trivial 30-step workload');
  });

  test('run() triggers admitWaiting() on free and records accurate step-by-step state snapshots and stats', function () {
    const initial = Allocator.create(50, 10, 1);
    const workload = [
      { op: 'request', pid: 'P1', size: 25 },
      { op: 'request', pid: 'P2', size: 20 },
      { op: 'free',    pid: 'P1' },
    ];

    const res = Allocator.run(initial, workload, 'first');

    assert(res.steps.length === 3, 'should record 3 steps');

    // Step 0 snapshot: P1 allocated at 10..35, 15K hole at 35..50
    assert(res.steps[0].outcome === 'ALLOCATED', 'step 0: P1 allocated');
    assertDeepEqual(
      res.steps[0].state.blocks,
      [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 25, pid: 'P1', requested: 25 },
        { start: 35, size: 15, pid: null },
      ],
      'step 0 snapshot blocks'
    );
    assertDeepEqual(res.steps[0].state.waitQueue, [], 'step 0 snapshot waitQueue');

    // Step 1 snapshot: P2 queued, P1 still in memory
    assert(res.steps[1].outcome === 'QUEUED', 'step 1: P2 queued');
    assert(res.steps[1].stats.queueLength === 1 && res.steps[1].stats.failedCount === 1, 'step 1 stats');
    assertDeepEqual(res.steps[1].state.waitQueue, [{ pid: 'P2', size: 20 }], 'step 1 snapshot waitQueue');
    assert(res.steps[1].state.blocks.some((b) => b.pid === 'P1'), 'step 1 snapshot still has P1');

    // Step 2 snapshot: P1 freed AND P2 admitted from waitQueue into 10..30
    assert(res.steps[2].outcome === 'FREED', 'step 2: P1 freed');
    assert(res.steps[2].stats.queueLength === 0, 'step 2: P2 admitted from waitQueue');
    assert(res.steps[2].stats.processCount === 1, 'step 2: P2 is now active in memory');
    assert(res.steps[2].stats.used === 30 && res.steps[2].stats.free === 20, 'step 2: 30K used, 20K free');
    assert(res.steps[2].stats.externalFragPct === 0, 'step 2: single 20K hole -> 0% external frag');
    assertDeepEqual(res.steps[2].state.waitQueue, [], 'step 2 snapshot waitQueue is empty');
    assertDeepEqual(
      res.steps[2].state.blocks,
      [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 20, pid: 'P2', requested: 20 },
        { start: 30, size: 20, pid: null },
      ],
      'step 2 snapshot blocks after P1 freed and P2 admitted'
    );

    assertValidMemoryLayout(res.finalState, 'after free + admitWaiting');
    assertDeepEqual(res.steps[2].state, res.finalState, 'final step snapshot matches finalState');
  });

  test('run() handles empty workload cleanly', function () {
    const initial = makeSlide918State();
    const res = Allocator.run(initial, [], 'best');

    assertDeepEqual(res.steps, [], 'steps should be empty');
    assert(res.finalState !== initial, 'finalState must be a new state reference');
    assertDeepEqual(res.finalState, initial, 'finalState should match initial state');
    assertValidMemoryLayout(res.finalState, 'empty workload finalState');
  });

  test('run() and randomWorkload() preserve input state and workload immutability', function () {
    const initial = Allocator.create(100, 10, 2);
    const workload = Allocator.randomWorkload(55, 15, 25);

    const stateSnapshot = JSON.stringify(initial);
    const workloadSnapshot = JSON.stringify(workload);

    ['first', 'next', 'best', 'worst'].forEach(function (algo) {
      Allocator.run(initial, workload, algo);
    });

    assert(JSON.stringify(initial) === stateSnapshot, 'initial state was mutated by run()');
    assert(JSON.stringify(workload) === workloadSnapshot, 'workload array was mutated by run()');
  });

  // =========================================================================
  // 4. Approved Comparison-Mode Snapshot & NO_SUCH_PROCESS Tests
  // =========================================================================

  test('run() step state snapshots are completely independent from each other and from finalState', function () {
    const initial = Allocator.create(80, 10, 1);
    const workload = [
      { op: 'request', pid: 'P1', size: 20 },
      { op: 'request', pid: 'P2', size: 25 },
      { op: 'request', pid: 'P3', size: 40 }, // Queued (40K > 25K free)
      { op: 'free',    pid: 'P1' },
    ];

    const res = Allocator.run(initial, workload, 'next');
    assert(res.steps.length === 4, 'expected 4 steps');

    // Distinct references across every step and finalState
    for (let i = 0; i < res.steps.length; i++) {
      assert(res.steps[i].state !== initial, 'step ' + i + ' state must not alias initial state');
      assert(res.steps[i].state !== res.finalState, 'step ' + i + ' state must not alias finalState');
      assert(res.steps[i].state.blocks !== res.finalState.blocks, 'step ' + i + ' blocks must not alias finalState');
      assert(
        res.steps[i].state.waitQueue !== res.finalState.waitQueue,
        'step ' + i + ' waitQueue must not alias finalState'
      );

      for (let j = i + 1; j < res.steps.length; j++) {
        assert(res.steps[i].state !== res.steps[j].state, 'step ' + i + ' and step ' + j + ' states must be distinct');
        assert(
          res.steps[i].state.blocks !== res.steps[j].state.blocks,
          'step ' + i + ' and step ' + j + ' blocks must be distinct'
        );
        assert(
          res.steps[i].state.waitQueue !== res.steps[j].state.waitQueue,
          'step ' + i + ' and step ' + j + ' waitQueues must be distinct'
        );
      }
    }

    // Mutating step 1's snapshot must not corrupt step 0, step 2, or finalState
    const step0Before = JSON.stringify(res.steps[0].state);
    const step2Before = JSON.stringify(res.steps[2].state);
    const finalBefore = JSON.stringify(res.finalState);

    res.steps[1].state.blocks[0].size = 999;
    res.steps[1].state.waitQueue.push({ pid: 'MUTATED', size: 1 });

    assert(JSON.stringify(res.steps[0].state) === step0Before, 'step 0 snapshot was affected by mutating step 1');
    assert(JSON.stringify(res.steps[2].state) === step2Before, 'step 2 snapshot was affected by mutating step 1');
    assert(JSON.stringify(res.finalState) === finalBefore, 'finalState was affected by mutating step 1');
  });

  test('run() records accurate snapshots when freeing a process admits multiple queued processes in FIFO order', function () {
    // 50K total, 10K OS -> 40K user memory
    const initial = Allocator.create(50, 10, 1);
    const workload = [
      { op: 'request', pid: 'P1', size: 30 }, // Allocates 10..40 (10K hole at 40..50)
      { op: 'request', pid: 'P2', size: 15 }, // Queued (15K > 10K)
      { op: 'request', pid: 'P3', size: 10 }, // Queued behind P2 (strict FIFO)
      { op: 'free',    pid: 'P1' },           // Frees 10..40 -> 40K hole -> admits both P2 (10..25) and P3 (25..35)
    ];

    const res = Allocator.run(initial, workload, 'first');

    // Before free (step 2): P1 still holds 10..40, both P2 and P3 are in waitQueue
    assertDeepEqual(
      res.steps[2].state.waitQueue,
      [
        { pid: 'P2', size: 15 },
        { pid: 'P3', size: 10 },
      ],
      'step 2 snapshot has both P2 and P3 queued'
    );

    // After free (step 3): P1 is gone, P2 and P3 are admitted, waitQueue is empty, 15K hole remains at 35..50
    assert(res.steps[3].outcome === 'FREED', 'step 3 outcome is FREED');
    assertDeepEqual(res.steps[3].state.waitQueue, [], 'step 3 snapshot waitQueue is empty');
    assertDeepEqual(
      res.steps[3].state.blocks,
      [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 15, pid: 'P2', requested: 15 },
        { start: 25, size: 10, pid: 'P3', requested: 10 },
        { start: 35, size: 15, pid: null },
      ],
      'step 3 snapshot reflects both admitted processes'
    );
    assert(res.steps[3].state.nextFitCursor === 35, 'step 3 snapshot cursor updated to end of P3 (35)');
  });

  test('run() returns NO_SUCH_PROCESS without removing queued processes when algorithms diverge', function () {
    // 60K total, 10K OS -> 50K user memory
    const initial = Allocator.create(60, 10, 1);
    const workload = [
      { op: 'request', pid: 'P1', size: 20 }, // 10..30
      { op: 'request', pid: 'P2', size: 15 }, // 30..45
      { op: 'free',    pid: 'P1' },           // Holes: 10..30 (20K) and 45..60 (15K)
      { op: 'request', pid: 'P3', size: 10 }, // First-fit -> 10..20 (holes 10K, 15K); Best-fit -> 45..55 (holes 20K, 5K)
      { op: 'request', pid: 'P4', size: 18 }, // First-fit -> QUEUED; Best-fit -> ALLOCATED at 10..28
      { op: 'free',    pid: 'P4' },           // First-fit -> NO_SUCH_PROCESS (stays queued); Best-fit -> FREED
    ];

    const firstRun = Allocator.run(initial, workload, 'first');
    const bestRun = Allocator.run(initial, workload, 'best');

    // Under First-fit, P4 is in waitQueue, so free('P4') returns NO_SUCH_PROCESS and leaves P4 queued
    assert(firstRun.steps[4].outcome === 'QUEUED', 'first-fit: P4 was queued at step 4');
    assert(firstRun.steps[5].outcome === 'NO_SUCH_PROCESS', 'first-fit: free P4 returns NO_SUCH_PROCESS');
    assertDeepEqual(
      firstRun.steps[5].state.waitQueue,
      [{ pid: 'P4', size: 18 }],
      'first-fit: P4 remains in waitQueue after NO_SUCH_PROCESS'
    );
    assertDeepEqual(
      firstRun.steps[5].state.blocks,
      firstRun.steps[4].state.blocks,
      'first-fit: memory blocks unchanged after NO_SUCH_PROCESS'
    );

    // Under Best-fit, P4 was allocated at step 4, so free('P4') succeeds and merges into 20K hole
    assert(bestRun.steps[4].outcome === 'ALLOCATED', 'best-fit: P4 was allocated at step 4');
    assert(bestRun.steps[5].outcome === 'FREED', 'best-fit: free P4 returns FREED');
    assertDeepEqual(bestRun.steps[5].state.waitQueue, [], 'best-fit: waitQueue remains empty');
    assertDeepEqual(
      bestRun.steps[5].state.blocks,
      [
        { start: 0,  size: 10, pid: 'OS', requested: 10 },
        { start: 10, size: 20, pid: null },
        { start: 30, size: 15, pid: 'P2', requested: 15 },
        { start: 45, size: 10, pid: 'P3', requested: 10 },
        { start: 55, size: 5,  pid: null },
      ],
      'best-fit: P4 freed and merged into 20K hole at 10..30'
    );
  });

  test('Next-fit searches the hole the cursor sits inside first (cursor swallowed by a merge)', function () {
    // Freeing P2 merges 16K + P2 (10K) + 12K into one 38K hole at 24..62.
    // The cursor (50) is now inside that hole, so Next-fit must look there first.
    const freed = Allocator.free(makeSlide918State(), 'P2');
    assert(freed.ok === true, 'free P2 should succeed');
    assertDeepEqual(freed.mergedInto, { start: 24, size: 38 }, 'merged hole');
    assert(freed.state.nextFitCursor === 50, 'free() does not move the cursor');

    const res = Allocator.allocate(freed.state, 'P7', 25, 'next');
    assert(res.ok === true, 'allocation should succeed');
    assert(res.chosen === 24, 'expected the merged hole at 24, got ' + res.chosen);
    assertDeepEqual(res.trace, [{ start: 24, size: 38, fits: true }], 'trace');
    assert(res.state.nextFitCursor === 49, 'cursor moves to the end of the new block');

    // A hole that ends exactly at the cursor is behind it, so it is searched last.
    const behind = Allocator.allocate(makeSlide918State(), 'P8', 30, 'next');
    assertDeepEqual(
      behind.trace.map(function (t) { return t.start; }),
      [50, 68, 96, 106, 10, 24],
      'search order from cursor 50'
    );
  });

  test('Rejects an empty process ID with INVALID_PID, not DUPLICATE_PID', function () {
    const empty = Allocator.request(makeSlide918State(), '', 5, 'first');
    assert(empty.outcome === 'REJECTED' && empty.reason === 'INVALID_PID', "'' -> INVALID_PID, got " + empty.reason);
    const blank = Allocator.request(makeSlide918State(), '   ', 5, 'first');
    assert(blank.reason === 'INVALID_PID', 'spaces only -> INVALID_PID, got ' + blank.reason);
    const dup = Allocator.request(makeSlide918State(), 'P1', 5, 'first');
    assert(dup.reason === 'DUPLICATE_PID', 'existing PID is still DUPLICATE_PID');
  });

  test('Rejects sizes that are not a whole number of K (2.5K -> INVALID_SIZE)', function () {
    const res = Allocator.request(makeSlide918State(), 'F', 2.5, 'first');
    assert(res.outcome === 'REJECTED' && res.reason === 'INVALID_SIZE', '2.5 -> INVALID_SIZE, got ' + res.reason);
    assert(Allocator.allocate(makeSlide918State(), 'F', 2.5, 'first').reason === 'INVALID_SIZE', 'allocate() too');
  });

  test('Throws on an unknown algorithm name, also when the request would only be queued', function () {
    function throws(fn) {
      try { fn(); } catch (e) { return true; }
      return false;
    }
    assert(throws(function () { Allocator.request(makeSlide918State(), 'X', 5, 'fastest'); }), 'empty queue');
    const queued = Allocator.request(makeSlide918State(), 'BIG', 40, 'first').state; // 40K waits
    assert(queued.waitQueue.length === 1, 'precondition: BIG is waiting');
    assert(throws(function () { Allocator.request(queued, 'Y', 5, 'fastest'); }), 'non-empty queue');
    assert(throws(function () { Allocator.admitWaiting(queued, 'fastest'); }), 'admitWaiting()');
    assert(throws(function () { Allocator.run(makeSlide918State(), [], 'fastest'); }), 'run()');
  });

  // Update summary banner
  summaryEl.textContent = passed + ' passed, ' + failed + ' failed';
  summaryEl.className = 'summary ' + (failed === 0 ? 'pass' : 'fail');
})();
