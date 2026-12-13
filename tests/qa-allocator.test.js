/**
 * QA suite: checks js/allocator.js against the assignment requirements and DESIGN.md.
 * Unlike allocator.test.js (unit tests written with the code), this suite is written
 * from the spec only. It also runs an independent reference implementation of the four
 * algorithms and compares every decision the allocator makes on thousands of random
 * operations (differential testing).
 *
 * Run:  node tests/qa-allocator.test.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Load the browser script as-is (it defines a top-level `const Allocator`).
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'allocator.js'), 'utf8') + '\nthis.Allocator = Allocator;', ctx);
const A = ctx.Allocator;

// ---------------------------------------------------------------- tiny harness
const results = [];
function test(id, name, fn) {
  try {
    fn();
    results.push({ id, name, ok: true });
  } catch (e) {
    results.push({ id, name, ok: false, msg: e.message });
  }
}
function eq(actual, expected, label) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error((label ? label + ': ' : '') + 'expected ' + e + ', got ' + a);
}
function ok(cond, label) {
  if (!cond) throw new Error(label || 'assertion failed');
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const ALGS = ['first', 'next', 'best', 'worst'];

function slide918() {
  return {
    totalSize: 135, unit: 1,
    blocks: [
      { start: 0, size: 10, pid: 'OS', requested: 10 },
      { start: 10, size: 8, pid: null },
      { start: 18, size: 6, pid: 'P1', requested: 6 },
      { start: 24, size: 16, pid: null },
      { start: 40, size: 10, pid: 'P2', requested: 10 },
      { start: 50, size: 12, pid: null },
      { start: 62, size: 6, pid: 'P3', requested: 6 },
      { start: 68, size: 20, pid: null },
      { start: 88, size: 8, pid: 'P4', requested: 8 },
      { start: 96, size: 4, pid: null },
      { start: 100, size: 6, pid: 'P5', requested: 6 },
      { start: 106, size: 29, pid: null },
    ],
    nextFitCursor: 50, waitQueue: [], failedCount: 0,
  };
}

/** Every structural rule from DESIGN.md "Data model", plus the queue rules. */
function invariants(s, label) {
  let at = 0;
  const seen = new Set();
  s.blocks.forEach((b, i) => {
    ok(b.start === at, label + ': gap/overlap at ' + at + ' (block starts ' + b.start + ')');
    ok(b.size > 0, label + ': block of size ' + b.size + ' at ' + b.start);
    if (i > 0) ok(!(b.pid === null && s.blocks[i - 1].pid === null), label + ': two adjacent holes at ' + b.start);
    if (b.pid !== null) {
      ok(!seen.has(b.pid), label + ': duplicate pid ' + b.pid);
      seen.add(b.pid);
      ok(typeof b.requested === 'number' && b.requested <= b.size, label + ': bad requested on ' + b.pid);
      ok(b.size - b.requested < s.unit, label + ': ' + b.pid + ' over-rounded (' + b.requested + ' -> ' + b.size + ')');
    }
    at += b.size;
  });
  ok(at === s.totalSize, label + ': blocks end at ' + at + ', not ' + s.totalSize);
  s.waitQueue.forEach((q) => ok(!seen.has(q.pid), label + ': ' + q.pid + ' is both waiting and in memory'));
  ok(new Set(s.waitQueue.map((q) => q.pid)).size === s.waitQueue.length, label + ': duplicate pid in queue');
  ok(s.nextFitCursor >= 0 && s.nextFitCursor <= s.totalSize, label + ': cursor out of range ' + s.nextFitCursor);
}

// ---------------------------------------------------------------- reference model
// Written from DESIGN.md only, independently of allocator.js.
function refPick(s, size, alg) {
  const need = Math.ceil(size / s.unit) * s.unit;
  let holes = s.blocks.filter((b) => b.pid === null);
  if (alg === 'next') {
    const c = s.nextFitCursor;
    holes = holes.filter((h) => h.start + h.size > c).concat(holes.filter((h) => h.start + h.size <= c));
  }
  const trace = [];
  let pick = null;
  for (const h of holes) {
    const fits = h.size >= need;
    trace.push({ start: h.start, size: h.size, fits });
    if (!fits) continue;
    if (alg === 'first' || alg === 'next') { pick = h; break; }
    if (!pick || (alg === 'best' ? h.size < pick.size : h.size > pick.size)) pick = h;
  }
  return { chosen: pick ? pick.start : null, trace, need };
}

// ================================================================= R1 slide 9.18
const EXPECT_918 = {
  first: { chosen: 24, trace: [[10, 8, false], [24, 16, true]], left: [38, 2] },
  next: { chosen: 68, trace: [[50, 12, false], [68, 20, true]], left: [82, 6] },
  best: { chosen: 24, trace: 'all', left: [38, 2] },
  worst: { chosen: 106, trace: 'all', left: [120, 15] },
};
ALGS.forEach((alg) => {
  test('R1', 'Slide 9.18 table: ' + alg + '-fit places 14K exactly as DESIGN.md says', () => {
    const r = A.allocate(slide918(), 'P7', 14, alg);
    const ex = EXPECT_918[alg];
    ok(r.ok, 'allocation failed: ' + r.reason);
    eq(r.chosen, ex.chosen, 'chosen hole');
    const tr = r.trace.map((t) => [t.start, t.size, t.fits]);
    if (ex.trace === 'all') eq(tr.length, 6, 'holes examined'); else eq(tr, ex.trace, 'trace');
    const leftover = r.state.blocks.find((b) => b.pid === null && b.start === ex.left[0]);
    ok(leftover && leftover.size === ex.left[1], 'leftover hole ' + ex.left.join('/') + ' missing');
    invariants(r.state, alg);
  });
});
test('R1', 'Slide 9.18 stats: 89K free, 29K largest, 6 holes, 67% external fragmentation', () => {
  const s = A.stats(slide918());
  eq([s.free, s.largestHole, s.holeCount, s.externalFragPct, s.used, s.processCount, s.internalFrag],
    [89, 29, 6, 67, 46, 5, 0]);
});
test('R1', 'Slide 9.18 note: the slide\'s "First fit" result (20K hole) is Next-fit with the cursor at 50K', () => {
  eq(A.allocate(slide918(), 'P7', 14, 'next').chosen, 68);
  ok(A.allocate(slide918(), 'P7', 14, 'first').chosen !== 68, 'First-fit should not choose the 20K hole');
});

// ================================================================= R2 differential fuzz
// Random request/free/compact sequences under every algorithm; every single request is
// checked against the reference model, every state against the invariants.
function lcg(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647); }
ALGS.forEach((alg) => {
  test('R2', alg + '-fit matches the reference model on 400 random sequences (~24,000 operations)', () => {
    for (let seed = 1; seed <= 400; seed++) {
      const rnd = lcg(seed * 7919);
      const unit = [1, 1, 2, 4][rnd() % 4];
      let s = A.create(64 + (rnd() % 200), rnd() % 20, unit);
      let n = 0;
      for (let step = 0; step < 60; step++) {
        const before = clone(s);
        const r = rnd() % 100;
        const live = s.blocks.filter((b) => b.pid && b.pid !== 'OS').map((b) => b.pid);
        const where = 'seed ' + seed + ' step ' + step;
        if (r < 55 || live.length === 0) {
          const pid = 'P' + (++n);
          const size = 1 + (rnd() % 40);
          const res = A.request(s, pid, size, alg);
          eq(before, s, where + ' request() mutated its input');
          const max = before.totalSize - (before.blocks[0].pid === 'OS' ? before.blocks[0].size : 0);
          const need = Math.ceil(size / unit) * unit;
          if (need > max) {
            eq([res.outcome, res.reason], ['REJECTED', 'TOO_LARGE'], where);
          } else if (before.waitQueue.length > 0) {
            eq([res.outcome, res.reason, res.trace.length], ['QUEUED', 'QUEUE_NOT_EMPTY', 0], where + ' strict FIFO');
            eq(res.state.failedCount, before.failedCount, where + ' failedCount on QUEUE_NOT_EMPTY');
          } else {
            const ref = refPick(before, size, alg);
            eq(res.trace, ref.trace, where + ' trace (' + alg + ')');
            eq(res.chosen, ref.chosen, where + ' chosen hole (' + alg + ')');
            if (ref.chosen === null) {
              eq([res.outcome, res.reason], ['QUEUED', 'NO_HOLE'], where);
              eq(res.state.failedCount, before.failedCount + 1, where + ' failedCount');
            } else {
              eq(res.outcome, 'ALLOCATED', where);
              const b = res.state.blocks.find((x) => x.pid === pid);
              eq([b.start, b.size, b.requested], [ref.chosen, need, size], where + ' placed block');
              eq(res.state.nextFitCursor, ref.chosen + need, where + ' cursor moves to end of new block');
            }
          }
          s = res.state;
        } else if (r < 92) {
          const pid = live[rnd() % live.length];
          const fr = A.free(s, pid);
          eq(before, s, where + ' free() mutated its input');
          ok(fr.ok, where + ' free failed');
          const holes = (x) => x.blocks.filter((b) => b.pid === null).reduce((a, b) => a + b.size, 0);
          eq(holes(fr.state), holes(before) + before.blocks.find((b) => b.pid === pid).size, where + ' freed size');
          eq(fr.state.nextFitCursor, before.nextFitCursor, where + ' free() must not move the cursor');
          const ad = A.admitWaiting(fr.state, alg);
          // strict FIFO: admitted list is exactly a prefix of the queue
          eq(ad.admitted, fr.state.waitQueue.slice(0, ad.admitted.length).map((q) => q.pid), where + ' FIFO prefix');
          if (ad.state.waitQueue.length) {
            const head = ad.state.waitQueue[0];
            eq(refPick(ad.state, head.size, alg).chosen, null, where + ' admitWaiting stopped while the head still fits');
          }
          s = ad.state;
        } else {
          const c = A.compact(s);
          const st = A.stats(c.state);
          ok(st.holeCount <= 1, where + ' compaction left ' + st.holeCount + ' holes');
          const procs = c.state.blocks.filter((b) => b.pid !== null);
          eq(procs.map((b) => b.pid), before.blocks.filter((b) => b.pid !== null).map((b) => b.pid), where + ' order kept');
          const last = procs[procs.length - 1];
          eq(c.state.nextFitCursor, last ? last.start + last.size : 0, where + ' cursor reset');
          s = A.admitWaiting(c.state, alg).state;
        }
        invariants(s, where);
        const st = A.stats(s);
        eq(st.used + st.free, s.totalSize, where + ' used + free');
        eq(st.externalFragPct, st.free === 0 ? 0 : Math.round(((st.free - st.largestHole) / st.free) * 100), where + ' ext frag');
      }
    }
  });
});

// ================================================================= R3 edge cases (DESIGN.md)
test('R3', 'TOO_LARGE is rejected and never queued, even when the queue is not empty', () => {
  let s = A.create(100, 10, 1);
  s = A.request(s, 'A', 80, 'first').state;
  s = A.request(s, 'B', 50, 'first').state; // waits
  const r = A.request(s, 'C', 91, 'first');
  eq([r.outcome, r.reason, r.state.waitQueue.length], ['REJECTED', 'TOO_LARGE', 1]);
});
test('R3', 'TOO_LARGE is checked after rounding up to the unit (89K with a 2K unit on 89K of user memory)', () => {
  eq(A.request(A.create(99, 10, 2), 'A', 89, 'first').reason, 'TOO_LARGE');
});
test('R3', 'INVALID_SIZE for 0, negative, NaN, Infinity, string', () => {
  [0, -5, NaN, Infinity, '10'].forEach((v) => eq(A.request(slide918(), 'X', v, 'best').reason, 'INVALID_SIZE', String(v)));
});
test('R3', 'DUPLICATE_PID for a pid already in memory and for one already waiting', () => {
  let s = slide918();
  eq(A.request(s, 'P3', 5, 'first').reason, 'DUPLICATE_PID', 'in memory');
  s = A.request(s, 'BIG', 40, 'first').state;
  eq(A.request(s, 'BIG', 1, 'first').reason, 'DUPLICATE_PID', 'waiting');
});
test('R3', 'free(): NO_SUCH_PROCESS for unknown and waiting pids (queue kept), CANNOT_FREE_OS for the OS', () => {
  let s = A.request(slide918(), 'BIG', 40, 'first').state;
  const r = A.free(s, 'BIG');
  eq([r.ok, r.reason, r.state.waitQueue.length], [false, 'NO_SUCH_PROCESS', 1]);
  eq(A.free(s, 'NOPE').reason, 'NO_SUCH_PROCESS');
  eq(A.free(s, 'OS').reason, 'CANNOT_FREE_OS');
  eq(A.free(s, 'OS').state.blocks, s.blocks, 'state unchanged');
});
test('R3', 'Merging: left, right, both sides and none, including the hole at the very end of memory', () => {
  const s = slide918();
  eq(A.free(s, 'P1').mergedInto, { start: 10, size: 30 }, 'both sides');
  eq(A.free(s, 'P5').mergedInto, { start: 96, size: 39 }, 'both sides, last hole');
  let t = A.create(30, 10, 1);
  t = A.request(t, 'A', 5, 'first').state;
  t = A.request(t, 'B', 5, 'first').state;
  eq(A.free(t, 'A').mergedInto, { start: 10, size: 5 }, 'none (OS left, B right)');
  eq(A.free(t, 'B').mergedInto, { start: 15, size: 15 }, 'right only');
  t = A.free(t, 'A').state;
  eq(A.free(t, 'B').mergedInto, { start: 10, size: 20 }, 'left + right into one 20K hole');
});
test('R3', 'Exact fit leaves no 0K hole', () => {
  const r = A.allocate(slide918(), 'X', 20, 'first');
  ok(!r.state.blocks.some((b) => b.size === 0), '0K block found');
  eq(r.state.blocks.length, 12);
});
test('R3', 'Unit rounding: 13K with a 4K unit takes 16K, requested stays 13, internal fragmentation 3K', () => {
  const r = A.request(A.create(100, 10, 4), 'A', 13, 'first');
  const b = r.state.blocks.find((x) => x.pid === 'A');
  eq([b.size, b.requested, A.stats(r.state).internalFrag], [16, 13, 3]);
});
test('R3', 'Ties: Best-fit and Worst-fit take the lowest address', () => {
  let s = A.create(100, 0, 1);
  ['a', 'b', 'c', 'd', 'e'].forEach((p) => (s = A.request(s, p, 10, 'first').state));
  s = A.free(A.free(s, 'b').state, 'd').state; // holes 10@10, 10@30, 50@50
  eq(A.allocate(s, 'x', 5, 'best').chosen, 10, 'best tie');
  let w = A.create(60, 0, 1);
  ['a', 'b', 'c'].forEach((p) => (w = A.request(w, p, 20, 'first').state));
  w = A.free(A.free(w, 'a').state, 'c').state; // holes 20@0 and 20@40
  eq(A.allocate(w, 'x', 5, 'worst').chosen, 0, 'worst tie');
});
test('R3', 'Next-fit: wraps around, and searches first the hole that contains the cursor', () => {
  let s = A.create(60, 0, 1);
  ['a', 'b', 'c'].forEach((p) => (s = A.request(s, p, 20, 'next').state)); // cursor 60 (end)
  s = A.free(s, 'a').state;
  const r = A.allocate(s, 'x', 5, 'next');
  eq([r.chosen, r.state.nextFitCursor], [0, 5], 'wrap from end of memory');
  let t = A.create(60, 0, 1);
  ['a', 'b', 'c'].forEach((p) => (t = A.request(t, p, 10, 'next').state)); // cursor 30, hole 30@30
  t = A.free(A.free(t, 'b').state, 'c').state; // one 50K hole at 10 that contains cursor 30
  eq(A.allocate(t, 'x', 5, 'next').trace[0].start, 10, 'hole containing the cursor is first');
});
test('R3', 'Compaction: one hole at the end, order kept, moved list, cursor = end of last process', () => {
  const c = A.compact(slide918());
  eq(c.state.blocks.map((b) => [b.start, b.size, b.pid]),
    [[0, 10, 'OS'], [10, 6, 'P1'], [16, 10, 'P2'], [26, 6, 'P3'], [32, 8, 'P4'], [40, 6, 'P5'], [46, 89, null]]);
  eq(c.moved.length, 5);
  eq(c.state.nextFitCursor, 46);
});
test('R3', 'Compaction lets a blocked queue through (40K waits on the slide, fits after compacting)', () => {
  const s = A.request(slide918(), 'BIG', 40, 'first').state;
  const ad = A.admitWaiting(A.compact(s).state, 'first');
  eq(ad.admitted, ['BIG']);
});
test('R3', 'Strict FIFO: a fitting process behind a blocked head waits, and is admitted only after the head', () => {
  let s = A.request(slide918(), 'BIG', 40, 'first').state;
  s = A.request(s, 'SMALL', 2, 'first').state;
  eq(s.waitQueue.map((q) => q.pid), ['BIG', 'SMALL']);
  eq(A.admitWaiting(s, 'first').admitted, [], 'nobody passes the head');
  const ad = A.admitWaiting(A.compact(s).state, 'first');
  eq(ad.admitted, ['BIG', 'SMALL']);
});

// ================================================================= R4 purity
test('R4', 'No function mutates the state it is given (deep check, all functions)', () => {
  const s = A.request(slide918(), 'BIG', 40, 'first').state;
  const snap = clone(s);
  ALGS.forEach((alg) => { A.request(s, 'N', 3, alg); A.allocate(s, 'N', 3, alg); A.admitWaiting(s, alg); A.run(s, A.randomWorkload(3, 20, 20), alg); });
  A.free(s, 'P3'); A.compact(s); A.stats(s);
  eq(s, snap);
});
test('R4', 'Returned states share no objects with the input (editing the output leaves the input alone)', () => {
  const s = slide918();
  const snap = clone(s);
  const outs = [A.allocate(s, 'N', 3, 'first').state, A.free(s, 'P1').state, A.compact(s).state,
    A.request(s, 'N', 3, 'first').state, A.admitWaiting(s, 'first').state];
  outs.forEach((o) => { o.blocks.forEach((b) => (b.size = -1)); o.waitQueue.push({ pid: 'z', size: 1 }); });
  eq(s, snap);
});

// ================================================================= R5 comparison mode
test('R5', 'randomWorkload: same seed -> same list; different seed -> different list', () => {
  eq(A.randomWorkload(42, 40, 30), A.randomWorkload(42, 40, 30));
  ok(JSON.stringify(A.randomWorkload(42, 40, 30)) !== JSON.stringify(A.randomWorkload(43, 40, 30)), 'seeds 42 and 43 equal');
});
test('R5', 'randomWorkload: exact count, sizes 1..max, frees only earlier un-freed requests', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const w = A.randomWorkload(seed, 50, 17);
    eq(w.length, 50);
    const live = new Set();
    const ever = new Set();
    w.forEach((o) => {
      if (o.op === 'request') {
        ok(Number.isInteger(o.size) && o.size >= 1 && o.size <= 17, 'size ' + o.size);
        ok(!ever.has(o.pid), 'pid reused ' + o.pid);
        live.add(o.pid); ever.add(o.pid);
      } else {
        ok(live.has(o.pid), 'seed ' + seed + ': free of ' + o.pid + ' which is not live');
        live.delete(o.pid);
      }
    });
  }
});
test('R5', 'run(): one step per operation, steps equal a manual replay with request/free/admitWaiting', () => {
  const start = A.create(135, 10, 1);
  const w = A.randomWorkload(42, 40, 30);
  ALGS.forEach((alg) => {
    const r = A.run(start, w, alg);
    eq(r.steps.length, w.length, alg);
    let s = start;
    w.forEach((o, i) => {
      if (o.op === 'request') s = A.request(s, o.pid, o.size, alg).state;
      else { const f = A.free(s, o.pid); s = f.ok ? A.admitWaiting(f.state, alg).state : f.state; }
      eq(r.steps[i].state, s, alg + ' step ' + i);
      eq(r.steps[i].stats, A.stats(s), alg + ' stats ' + i);
    });
    eq(r.finalState, s, alg + ' finalState');
  });
});
test('R5', 'run(): step snapshots are independent of each other and of finalState', () => {
  const r = A.run(A.create(135, 10, 1), A.randomWorkload(42, 40, 30), 'best');
  const snap = clone(r.steps);
  r.finalState.blocks.forEach((b) => (b.size = 999));
  r.steps[0].state.blocks.forEach((b) => (b.size = 999));
  eq(r.steps.slice(1), snap.slice(1));
});
test('R5', 'Numbers quoted in Report.docx / slides (seed 42, 40 ops, max 30K, 135K/10K/1K): ext. frag 59/35/12/47%', () => {
  const start = A.create(135, 10, 1);
  const w = A.randomWorkload(42, 40, 30);
  const got = ALGS.map((alg) => A.stats(A.run(start, w, alg).finalState).externalFragPct);
  eq(got, [59, 35, 12, 47]);
});

// ================================================================= R6 spec gaps (low severity)
test('R6', 'request() with an empty pid gives a sensible reason (DESIGN.md: not checked by the allocator)', () => {
  const r = A.request(slide918(), '', 5, 'first');
  eq(r.outcome, 'REJECTED');
  ok(r.reason !== 'DUPLICATE_PID', 'empty pid is reported as DUPLICATE_PID');
});
test('R6', 'request() with a fractional size (2.5K) is rejected or rounded consistently', () => {
  const r = A.request(slide918(), 'F', 2.5, 'first');
  if (r.outcome === 'ALLOCATED') {
    const b = r.state.blocks.find((x) => x.pid === 'F');
    ok(Number.isInteger(b.requested), 'stored requested = ' + b.requested + 'K, internal fragmentation becomes ' + A.stats(r.state).internalFrag + 'K');
  }
});
test('R6', 'An unknown algorithm name is reported, also when the request would only be queued', () => {
  let threw = false;
  try { A.request(slide918(), 'X', 5, 'fastest'); } catch (e) { threw = true; }
  ok(threw, 'no error on empty queue');
  const s = A.request(slide918(), 'BIG', 40, 'first').state;
  threw = false;
  try { A.request(s, 'Y', 5, 'fastest'); } catch (e) { threw = true; }
  ok(threw, 'with a non-empty queue the bad name is accepted silently');
});

// ---------------------------------------------------------------- report
const pass = results.filter((r) => r.ok).length;
results.forEach((r) => console.log((r.ok ? 'PASS ' : 'FAIL ') + '[' + r.id + '] ' + r.name + (r.ok ? '' : '\n       -> ' + r.msg)));
console.log('\n' + pass + ' passed, ' + (results.length - pass) + ' failed, ' + results.length + ' total');
process.exitCode = pass === results.length ? 0 : 1;
