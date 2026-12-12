/**
 * Holds the current simulation state and connects the page controls to Allocator and MemoryUI.
 * Allocator decides everything about memory, MemoryUI draws it, and this file only wires them
 * together and writes the event log in plain sentences.
 */
(function () {
  const ALGORITHMS = ['first', 'next', 'best', 'worst'];

  /**
   * Returns a fresh copy of the slide 9.18 example from DESIGN.md
   * (holes 8K, 16K, 12K, 20K, 4K, 29K; last allocated block is P2, so the cursor is at 50K).
   */
  function slide918State() {
    return {
      totalSize: 135,
      unit: 1,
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
      nextFitCursor: 50,
      waitQueue: [],
      failedCount: 0,
    };
  }

  // ---------- Page state (the only mutable variables in the app) ----------
  let state = slide918State();
  let log = [];             // [{ text, kind }] oldest first
  let selectedPid = null;   // process picked for freeing
  let flashPid = null;      // process to briefly highlight after it is placed
  let busy = false;         // true while a step-through is running
  let compare = null;       // comparison mode data, see runComparison()
  let playTimer = null;

  /** Shortcut for document.getElementById. */
  function $(id) {
    return document.getElementById(id);
  }

  /** Adds one sentence to the event log (keeps the last 300). */
  function addLog(text, kind) {
    log.push({ text: text, kind: kind || 'info' });
    if (log.length > 300) log.shift();
  }

  /** The algorithm picked in the selector. */
  function currentAlgorithm() {
    return $('algorithm-select').value;
  }

  /** Display name of an algorithm, e.g. 'best' -> 'Best-fit'. */
  function algName(alg) {
    return MemoryUI.ALGORITHM_NAMES[alg];
  }

  /** Size after rounding up to the allocation unit (only used for messages). */
  function alignedSize(size, unit) {
    const u = unit || 1;
    return Math.ceil(size / u) * u;
  }

  /** Reads a whole-number input; returns NaN if it is not a whole number. */
  function readInt(id) {
    const value = Number($(id).value);
    return Number.isInteger(value) ? value : NaN;
  }

  /** Finds the block that holds a process, or undefined. */
  function blockOf(s, pid) {
    return s.blocks.find((b) => b.pid === pid);
  }

  // ---------- Drawing ----------

  /** Options for the main memory map. */
  function mapOptions() {
    return {
      selectedPid: selectedPid,
      flashPid: flashPid,
      cursor: currentAlgorithm() === 'next' ? state.nextFitCursor : null,
      onBlockClick: busy ? null : selectBlock,
    };
  }

  /** Redraws everything in the Simulator tab from the current state. */
  function render() {
    MemoryUI.drawMemoryMap($('memory-map'), state, mapOptions());
    MemoryUI.renderStats($('stats'), Allocator.stats(state));
    MemoryUI.renderHoleTable($('hole-table'), state);
    MemoryUI.renderWaitQueue($('wait-queue'), state);
    MemoryUI.renderLog($('event-log'), log);
    fillFreeSelect();
    flashPid = null; // only flash once
  }

  /** Lists the processes in memory in the Free dropdown. */
  function fillFreeSelect() {
    const select = $('free-select');
    const pids = state.blocks.filter((b) => b.pid !== null && b.pid !== 'OS').map((b) => b.pid);
    select.innerHTML = '';
    if (pids.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '(no processes)';
      select.appendChild(opt);
      return;
    }
    pids.forEach((pid) => {
      const opt = document.createElement('option');
      opt.value = pid;
      opt.textContent = pid + ' (' + blockOf(state, pid).size + 'K at ' + blockOf(state, pid).start + 'K)';
      select.appendChild(opt);
    });
    if (selectedPid && pids.indexOf(selectedPid) !== -1) select.value = selectedPid;
  }

  /** Called when a process block in the map is clicked: select it for freeing. */
  function selectBlock(block) {
    if (block.pid === 'OS') return;
    selectedPid = block.pid;
    render();
  }

  /** Locks the controls while a step-through runs, so the state can't change underneath it. */
  function setBusy(value) {
    busy = value;
    ['request-btn', 'free-btn', 'compact-btn', 'reset-btn', 'example-btn', 'random-btn',
      'algorithm-select', 'free-select', 'step-mode'].forEach((id) => {
      $(id).disabled = value;
    });
  }

  /** Hides the step-through panel. */
  function hideStepPanel() {
    $('step-panel').hidden = true;
  }

  /** Puts the next unused "P<n>" in the Process ID box. */
  function suggestNextPid() {
    let max = 0;
    const pids = state.blocks.map((b) => b.pid).concat(state.waitQueue.map((q) => q.pid));
    pids.forEach((pid) => {
      const match = /^P(\d+)$/.exec(pid || '');
      if (match) max = Math.max(max, Number(match[1]));
    });
    $('pid-input').value = 'P' + (max + 1);
  }

  // ---------- Setup ----------

  /**
   * Reads total, OS and unit from the form. Returns null (and reports why) if they are invalid.
   * create() does not validate its inputs (pending group decision), so the form does.
   */
  function readSetup(report) {
    const total = readInt('total-size');
    const os = readInt('os-size');
    const unit = readInt('unit-size');
    if (!(total > 0)) {
      report('Total memory must be a whole number above 0.');
      return null;
    }
    if (!(os >= 0) || os >= total) {
      report('OS size must be a whole number from 0 up to less than total memory.');
      return null;
    }
    if (!(unit >= 1)) {
      report('Allocation unit must be a whole number of at least 1.');
      return null;
    }
    return { total: total, os: os, unit: unit };
  }

  /** Reset button: empty memory with the sizes in the form. */
  function onReset() {
    const setup = readSetup((msg) => { addLog(msg, 'error'); render(); });
    if (!setup) return;
    state = Allocator.create(setup.total, setup.os, setup.unit);
    log = [];
    addLog('Memory reset: ' + setup.total + 'K total, OS ' + setup.os + 'K, allocation unit ' + setup.unit +
      'K. One ' + (setup.total - setup.os) + 'K hole.', 'info');
    selectedPid = null;
    hideStepPanel();
    suggestNextPid();
    render();
  }

  /** Loads the slide 9.18 example. */
  function onLoadExample() {
    state = slide918State();
    $('total-size').value = 135;
    $('os-size').value = 10;
    $('unit-size').value = 1;
    $('size-input').value = 14;
    log = [];
    addLog('Loaded the slide 9.18 example: holes of 8K, 16K, 12K, 20K, 4K and 29K. The last allocated block is P2, ' +
      'so the Next-fit cursor is at 50K. Request 14K with each algorithm and compare where it goes.', 'info');
    selectedPid = null;
    hideStepPanel();
    suggestNextPid();
    render();
  }

  // ---------- Request ----------

  /** Sentence for a rejected request. */
  function rejectText(pid, size, reason, before) {
    if (reason === 'INVALID_SIZE') return 'Size must be a whole number above 0.';
    if (reason === 'DUPLICATE_PID') {
      if (before.waitQueue.some((q) => q.pid === pid)) return pid + ' is already waiting in the queue. Use a new process ID.';
      return pid + ' is already in memory. Use a new process ID.';
    }
    if (reason === 'TOO_LARGE') {
      const os = blockOf(before, 'OS') ? blockOf(before, 'OS').size : 0;
      return pid + ' (' + size + 'K) can never fit: only ' + (before.totalSize - os) +
        'K of memory exists outside the OS. Rejected, not queued.';
    }
    return pid + ' was rejected (' + reason + ').';
  }

  /** Request button. */
  function onRequest() {
    if (busy) return;
    const pid = $('pid-input').value.trim();
    const size = Number($('size-input').value);
    const alg = currentAlgorithm();

    // The form blocks bad input before it reaches the allocator (DESIGN.md edge cases).
    if (!pid) {
      addLog('Type a process ID first.', 'error');
      render();
      return;
    }
    if (!Number.isInteger(size) || size <= 0) {
      addLog('Size must be a whole number above 0.', 'error');
      render();
      return;
    }

    const before = state;
    const res = Allocator.request(before, pid, size, alg);

    if (res.outcome === 'REJECTED') {
      addLog(rejectText(pid, size, res.reason, before), 'error');
      render();
      return;
    }

    const apply = () => finishRequest(before, res, pid, size, alg);

    if ($('step-mode').checked && res.trace.length > 0) {
      startStepThrough(before, res, pid, size, alg, apply);
    } else {
      hideStepPanel();
      apply();
    }
  }

  /** Shows the step-through panel and walks the trace before the result is applied. */
  function startStepThrough(before, res, pid, size, alg, apply) {
    setBusy(true);
    $('step-panel').hidden = false;
    $('step-title').textContent = algName(alg) + ' search for ' + pid;
    MemoryUI.createStepThrough({
      mapContainerEl: $('memory-map'),
      statusEl: $('step-status'),
      traceListEl: $('trace-list'),
      nextBtnEl: $('next-step-btn'),
      skipBtnEl: $('skip-step-btn'),
      state: before,
      traceData: {
        pid: pid,
        requestSize: size,
        neededSize: alignedSize(size, before.unit),
        algorithm: alg,
        entries: res.trace,
        chosen: res.chosen,
        cursor: before.nextFitCursor,
      },
      mapOptions: { cursor: alg === 'next' ? before.nextFitCursor : null },
      onFinish: () => {
        setBusy(false);
        apply();
      },
    });
  }

  /** Commits a request result and logs what happened in plain words. */
  function finishRequest(before, res, pid, size, alg) {
    state = res.state;
    const needed = alignedSize(size, before.unit);

    if (res.outcome === 'ALLOCATED') {
      const hole = res.trace.find((t) => t.start === res.chosen);
      const left = hole.size - needed;
      addLog(pid + ' (' + size + 'K' + (needed !== size ? ', rounded up to ' + needed + 'K' : '') + ') placed in the ' +
        hole.size + 'K hole at ' + res.chosen + 'K using ' + algName(alg) + ': ' +
        (left > 0 ? left + 'K left as a smaller hole.' : 'exact fit, no hole left.'), 'ok');
      flashPid = pid;
    } else if (res.reason === 'NO_HOLE') {
      const s = Allocator.stats(before);
      let text = 'No hole is big enough for ' + pid + ' (' + needed + 'K); the largest is ' + s.largestHole +
        'K. ' + pid + ' waits in the queue.';
      if (s.free >= needed) {
        text += ' There is ' + s.free + 'K free in total, but it is split into ' + s.holeCount +
          ' holes: that is external fragmentation. Compaction would fix it.';
      }
      addLog(text, 'wait');
    } else {
      // QUEUE_NOT_EMPTY: strict FIFO, the new request goes to the back without searching.
      const head = before.waitQueue[0];
      const probe = Allocator.allocate(before, pid, size, alg); // would it fit right now?
      addLog(pid + ' (' + size + 'K) joins the back of the queue behind ' + head.pid +
        (probe.ok
          ? ', even though a hole is big enough. Strict FIFO: nobody passes ' + head.pid + ' (' + head.size + 'K), which still does not fit.'
          : '.'), 'wait');
    }

    suggestNextPid();
    render();
  }

  // ---------- Free, compact, admit ----------

  /** After memory is freed or compacted, admit waiting processes in strict FIFO order. */
  function admitAfterChange() {
    if (state.waitQueue.length === 0) return;
    const alg = currentAlgorithm();
    const res = Allocator.admitWaiting(state, alg);
    state = res.state;
    res.admitted.forEach((pid) => {
      const b = blockOf(state, pid);
      addLog(pid + ' admitted from the queue into ' + b.start + 'K (' + b.size + 'K) using ' + algName(alg) + '.', 'ok');
    });
    if (res.admitted.length > 0) flashPid = res.admitted[res.admitted.length - 1];
    if (state.waitQueue.length > 0) {
      const head = state.waitQueue[0];
      const behind = state.waitQueue.length - 1;
      addLog(head.pid + ' (' + head.size + 'K) is at the head of the queue and still does not fit (largest hole ' +
        Allocator.stats(state).largestHole + 'K)' +
        (behind > 0 ? ', so the ' + behind + ' process' + (behind > 1 ? 'es' : '') + ' behind it wait too (strict FIFO).' : '.'),
        'wait');
    }
  }

  /** Free button. */
  function onFree() {
    if (busy) return;
    const pid = $('free-select').value;
    if (!pid) {
      addLog('There is no process to free.', 'error');
      render();
      return;
    }
    const freedBlock = blockOf(state, pid);
    const res = Allocator.free(state, pid);
    if (!res.ok) {
      addLog(res.reason === 'CANNOT_FREE_OS' ? 'The OS cannot be freed.' : pid + ' is not in memory.', 'error');
      render();
      return;
    }
    state = res.state;
    const m = res.mergedInto;
    addLog(pid + ' freed (' + freedBlock.size + 'K at ' + freedBlock.start + 'K). ' +
      (m.size > freedBlock.size
        ? 'It merged with the neighbouring hole(s) into one ' + m.size + 'K hole at ' + m.start + 'K.'
        : 'It becomes a ' + m.size + 'K hole.'), 'ok');
    selectedPid = null;
    hideStepPanel();
    admitAfterChange();
    render();
  }

  /** Compact button. */
  function onCompact() {
    if (busy) return;
    const res = Allocator.compact(state);
    state = res.state;
    if (res.moved.length === 0) {
      addLog('Nothing to move: memory is already compact.', 'info');
    } else {
      addLog('Compaction moved ' + res.moved.length + ' process' + (res.moved.length > 1 ? 'es' : '') + ': ' +
        res.moved.map((mv) => mv.pid + ' ' + mv.from + 'K→' + mv.to + 'K').join(', ') +
        '. All free memory is now one ' + Allocator.stats(state).largestHole + 'K hole' +
        (state.nextFitCursor !== undefined ? ', and the Next-fit cursor is reset to ' + state.nextFitCursor + 'K.' : '.'), 'ok');
    }
    hideStepPanel();
    admitAfterChange();
    render();
  }

  // ---------- Random workload (single algorithm) ----------

  /**
   * Turns one step from Allocator.run() into a sentence.
   * Returns { text, short, kind, flashPid }.
   */
  function describeRunStep(op, step, prevState) {
    if (op.op === 'request') {
      if (step.outcome === 'ALLOCATED') {
        const b = blockOf(step.state, op.pid);
        return { text: op.pid + ' requests ' + op.size + 'K → placed at ' + b.start + 'K.',
          short: op.pid + ' placed at ' + b.start + 'K', kind: 'ok', flashPid: op.pid };
      }
      if (step.outcome === 'QUEUED') {
        return { text: op.pid + ' requests ' + op.size + 'K → has to wait in the queue.',
          short: op.pid + ' has to wait', kind: 'wait' };
      }
      return { text: op.pid + ' requests ' + op.size + 'K → rejected (it can never fit).',
        short: op.pid + ' rejected', kind: 'error' };
    }
    // free
    if (step.outcome === 'FREED') {
      const admitted = prevState.waitQueue.map((q) => q.pid).filter((pid) => blockOf(step.state, pid));
      const extra = admitted.length ? '; admitted ' + admitted.join(', ') : '';
      return { text: op.pid + ' is freed' + (admitted.length ? ', then ' + admitted.join(', ') + ' admitted from the queue.' : '.'),
        short: op.pid + ' freed' + extra, kind: 'ok', flashPid: admitted[admitted.length - 1] };
    }
    const waiting = prevState.waitQueue.some((q) => q.pid === op.pid);
    return { text: 'Free ' + op.pid + ': not in memory (' + (waiting ? 'it is still waiting in the queue' : 'it was rejected') +
      '), so nothing changes.', short: op.pid + ' not in memory', kind: 'info' };
  }

  /** Reads seed / count / max size inputs. Returns null (and reports why) if invalid. */
  function readWorkloadInputs(seedId, countId, maxId, report) {
    const seed = readInt(seedId);
    const count = readInt(countId);
    const max = readInt(maxId);
    if (!(seed >= 1)) {
      report('Seed must be a whole number of at least 1.');
      return null;
    }
    if (!(count >= 1 && count <= 500)) {
      report('Number of operations must be from 1 to 500.');
      return null;
    }
    if (!(max >= 1)) {
      report('Max size must be a whole number of at least 1.');
      return null;
    }
    return { seed: seed, count: count, max: max };
  }

  /** "Run random workload" button. */
  function onRandomWorkload() {
    if (busy) return;
    const report = (msg) => { addLog(msg, 'error'); render(); };
    const setup = readSetup(report);
    if (!setup) return;
    const w = readWorkloadInputs('rw-seed', 'rw-count', 'rw-max', report);
    if (!w) return;

    const alg = currentAlgorithm();
    const start = Allocator.create(setup.total, setup.os, setup.unit);
    const workload = Allocator.randomWorkload(w.seed, w.count, w.max);
    const result = Allocator.run(start, workload, alg);

    log = [];
    addLog('Random workload: seed ' + w.seed + ', ' + w.count + ' operations, sizes 1–' + w.max + 'K, replayed with ' +
      algName(alg) + ' on empty memory.', 'info');
    let prev = start;
    result.steps.forEach((step, i) => {
      const d = describeRunStep(workload[i], step, prev);
      addLog('#' + (i + 1) + ' ' + d.text, d.kind);
      prev = step.state;
    });
    const s = Allocator.stats(result.finalState);
    addLog('Done. External fragmentation ' + s.externalFragPct + '%, ' + s.failedCount + ' failed request(s), ' +
      s.queueLength + ' still waiting.', 'info');

    state = result.finalState;
    selectedPid = null;
    hideStepPanel();
    suggestNextPid();
    render();
  }

  // ---------- Comparison mode ----------

  /** Short text for a workload operation. */
  function opText(op) {
    return op.op === 'request' ? op.pid + ' requests ' + op.size + 'K' : op.pid + ' is freed';
  }

  /** "Run comparison" button: replay one workload under all four algorithms. */
  function runComparison() {
    stopPlay();
    const label = $('cmp-step-label');
    const report = (msg) => { label.textContent = msg; };
    const setup = readSetup(report);
    if (!setup) return;
    const w = readWorkloadInputs('cmp-seed', 'cmp-count', 'cmp-max', report);
    if (!w) return;

    const start = Allocator.create(setup.total, setup.os, setup.unit);
    const workload = Allocator.randomWorkload(w.seed, w.count, w.max);
    const runs = {};
    ALGORITHMS.forEach((alg) => {
      runs[alg] = Allocator.run(start, workload, alg);
    });
    compare = { start: start, workload: workload, runs: runs, index: -1 };

    MemoryUI.renderComparisonTable($('cmp-table'), ALGORITHMS.map((alg) => ({
      algorithm: alg,
      stats: Allocator.stats(runs[alg].finalState),
    })));
    renderComparison();
  }

  /** Draws the four maps at the current comparison step. */
  function renderComparison() {
    if (!compare) return;
    const i = compare.index;
    const n = compare.workload.length;
    $('cmp-step-label').textContent = i < 0
      ? 'Start: empty memory. ' + n + ' operations to replay.'
      : 'Operation ' + (i + 1) + ' of ' + n + ': ' + opText(compare.workload[i]);

    const columns = ALGORITHMS.map((alg) => {
      const steps = compare.runs[alg].steps;
      const st = i < 0 ? compare.start : steps[i].state;
      const prev = i <= 0 ? compare.start : steps[i - 1].state;
      const d = i < 0 ? { short: 'Ready', kind: 'info' } : describeRunStep(compare.workload[i], steps[i], prev);
      return {
        algorithm: alg,
        state: st,
        stats: Allocator.stats(st),
        outcomeText: d.short,
        outcomeKind: d.kind,
        flashPid: d.flashPid,
      };
    });
    MemoryUI.drawComparison($('cmp-maps'), columns);

    $('cmp-first-btn').disabled = i < 0;
    $('cmp-prev-btn').disabled = i < 0;
    $('cmp-next-btn').disabled = i >= n - 1;
    $('cmp-last-btn').disabled = i >= n - 1;
    $('cmp-play-btn').disabled = i >= n - 1 && !playTimer;
  }

  /** Moves the comparison to step `index` (clamped to the valid range). */
  function goToStep(index) {
    if (!compare) return;
    compare.index = Math.max(-1, Math.min(compare.workload.length - 1, index));
    renderComparison();
  }

  /** Stops auto-play. */
  function stopPlay() {
    if (playTimer) clearInterval(playTimer);
    playTimer = null;
    $('cmp-play-btn').textContent = '▶ Play';
  }

  /** Play / Pause button: step all four maps together. */
  function togglePlay() {
    if (!compare) return;
    if (playTimer) {
      stopPlay();
      renderComparison();
      return;
    }
    if (compare.index >= compare.workload.length - 1) compare.index = -1;
    $('cmp-play-btn').textContent = '⏸ Pause';
    playTimer = setInterval(() => {
      if (compare.index >= compare.workload.length - 1) {
        stopPlay();
        renderComparison();
      } else {
        goToStep(compare.index + 1);
      }
    }, 650);
  }

  // ---------- Tabs ----------

  /** Switches between the Simulator and Compare tabs. */
  function showTab(name) {
    document.querySelectorAll('.tab').forEach((btn) => {
      btn.classList.toggle('tab--active', btn.dataset.tab === name);
    });
    $('tab-single').hidden = name !== 'single';
    $('tab-compare').hidden = name !== 'compare';
    if (name !== 'compare') stopPlay();
  }

  // ---------- Wiring ----------

  /** Connects every button and input, then draws the first screen. */
  function init() {
    $('reset-btn').addEventListener('click', onReset);
    $('example-btn').addEventListener('click', onLoadExample);
    $('request-btn').addEventListener('click', onRequest);
    $('free-btn').addEventListener('click', onFree);
    $('compact-btn').addEventListener('click', onCompact);
    $('random-btn').addEventListener('click', onRandomWorkload);
    $('free-select').addEventListener('change', (e) => {
      selectedPid = e.target.value || null;
      render();
    });
    $('algorithm-select').addEventListener('change', () => {
      $('algorithm-hint').textContent = MemoryUI.ALGORITHM_HINTS[currentAlgorithm()];
      render();
    });
    ['pid-input', 'size-input'].forEach((id) => {
      $(id).addEventListener('keydown', (e) => {
        if (e.key === 'Enter') onRequest();
      });
    });

    $('cmp-run-btn').addEventListener('click', runComparison);
    $('cmp-first-btn').addEventListener('click', () => { stopPlay(); goToStep(-1); });
    $('cmp-prev-btn').addEventListener('click', () => { stopPlay(); goToStep(compare.index - 1); });
    $('cmp-next-btn').addEventListener('click', () => { stopPlay(); goToStep(compare.index + 1); });
    $('cmp-last-btn').addEventListener('click', () => { stopPlay(); goToStep(compare.workload.length - 1); });
    $('cmp-play-btn').addEventListener('click', togglePlay);

    document.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => showTab(btn.dataset.tab));
    });

    $('algorithm-hint').textContent = MemoryUI.ALGORITHM_HINTS[currentAlgorithm()];
    onLoadExample();
  }

  init();
})();
