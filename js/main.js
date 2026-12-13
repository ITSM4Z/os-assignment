/**
 * Holds the current simulation state and connects the page controls to Allocator and MemoryUI.
 * Allocator decides everything about memory, MemoryUI draws it, and this file only wires them
 * together and writes the event log in plain sentences.
 */
(function () {
  const ALGORITHMS = ['first', 'next', 'best', 'worst'];
  const t = I18N.t; // translation lookup (js/i18n.js)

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
  let stepper = null;       // the step-through on screen (running or finished), redrawn after a language switch
  let stepTitle = null;     // function that builds the step-through title
  let cmpMessage = null;    // function that builds the comparison label when there is no comparison yet

  /** Shortcut for document.getElementById. */
  function $(id) {
    return document.getElementById(id);
  }

  /**
   * Adds one sentence to the event log (keeps the last 300).
   * text is a function that builds the sentence, so the log can be rebuilt in another language.
   */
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
      opt.textContent = t('free.none');
      select.appendChild(opt);
      return;
    }
    pids.forEach((pid) => {
      const opt = document.createElement('option');
      opt.value = pid;
      opt.textContent = t('free.option', { pid: pid, size: blockOf(state, pid).size, start: blockOf(state, pid).start });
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
    stepper = null;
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
   * report() receives a function that builds the message in the current language.
   */
  function readSetup(report) {
    const total = readInt('total-size');
    const os = readInt('os-size');
    const unit = readInt('unit-size');
    if (!(total > 0)) {
      report(() => t('err.total'));
      return null;
    }
    if (!(os >= 0) || os >= total) {
      report(() => t('err.os'));
      return null;
    }
    if (!(unit >= 1)) {
      report(() => t('err.unit'));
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
    addLog(() => t('log.reset', { total: setup.total, os: setup.os, unit: setup.unit, hole: setup.total - setup.os }), 'info');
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
    addLog(() => t('log.example'), 'info');
    selectedPid = null;
    hideStepPanel();
    suggestNextPid();
    render();
  }

  // ---------- Request ----------

  /** Sentence for a rejected request (as a function, so it can be rebuilt in another language). */
  function rejectText(pid, size, reason, before) {
    if (reason === 'INVALID_SIZE') return () => t('err.size');
    if (reason === 'INVALID_PID') return () => t('err.pid');
    if (reason === 'DUPLICATE_PID') {
      const waiting = before.waitQueue.some((q) => q.pid === pid);
      return () => t(waiting ? 'rej.dupQueue' : 'rej.dupMemory', { pid: pid });
    }
    if (reason === 'TOO_LARGE') {
      const os = blockOf(before, 'OS') ? blockOf(before, 'OS').size : 0;
      return () => t('rej.tooLarge', { pid: pid, size: size, avail: before.totalSize - os });
    }
    return () => t('rej.other', { pid: pid, reason: reason });
  }

  /** Request button. */
  function onRequest() {
    if (busy) return;
    const pid = $('pid-input').value.trim();
    const size = Number($('size-input').value);
    const alg = currentAlgorithm();

    // The form blocks bad input before it reaches the allocator (DESIGN.md edge cases).
    if (!pid) {
      addLog(() => t('err.pid'), 'error');
      render();
      return;
    }
    if (!Number.isInteger(size) || size <= 0) {
      addLog(() => t('err.size'), 'error');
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
    stepTitle = () => t('step.titleFor', { alg: algName(alg), pid: pid });
    $('step-title').textContent = stepTitle();
    stepper = MemoryUI.createStepThrough({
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
      const at = res.chosen;
      addLog(() => t('log.placed', {
        pid: pid,
        size: size,
        rounded: needed !== size ? t('log.roundedUp', { n: needed }) : '',
        hole: hole.size,
        at: at,
        alg: algName(alg),
        rest: left > 0 ? t('log.leftover', { n: left }) : t('log.exactFit'),
      }), 'ok');
      flashPid = pid;
    } else if (res.reason === 'NO_HOLE') {
      const s = Allocator.stats(before);
      addLog(() => t('log.noHole', { pid: pid, needed: needed, largest: s.largestHole }) +
        (s.free >= needed ? t('log.noHoleFrag', { free: s.free, holes: s.holeCount }) : ''), 'wait');
    } else {
      // QUEUE_NOT_EMPTY: strict FIFO, the new request goes to the back without searching.
      const head = before.waitQueue[0];
      const probe = Allocator.allocate(before, pid, size, alg); // would it fit right now?
      addLog(() => t('log.joinQueue', { pid: pid, size: size, head: head.pid }) +
        (probe.ok ? t('log.joinQueueFits', { head: head.pid, headSize: head.size }) : '.'), 'wait');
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
      addLog(() => t('log.admitted', { pid: pid, start: b.start, size: b.size, alg: algName(alg) }), 'ok');
    });
    if (res.admitted.length > 0) flashPid = res.admitted[res.admitted.length - 1];
    if (state.waitQueue.length > 0) {
      const head = state.waitQueue[0];
      const behind = state.waitQueue.length - 1;
      const largest = Allocator.stats(state).largestHole;
      addLog(() => t('log.headBlocked', { pid: head.pid, size: head.size, largest: largest }) +
        (behind === 0 ? '.' : behind === 1 ? t('log.behindOne') : t('log.behindMany', { n: behind })),
        'wait');
    }
  }

  /** Free button. */
  function onFree() {
    if (busy) return;
    const pid = $('free-select').value;
    if (!pid) {
      addLog(() => t('err.noFree'), 'error');
      render();
      return;
    }
    const freedBlock = blockOf(state, pid);
    const res = Allocator.free(state, pid);
    if (!res.ok) {
      const reason = res.reason;
      addLog(() => (reason === 'CANNOT_FREE_OS' ? t('err.freeOS') : t('err.notInMemory', { pid: pid })), 'error');
      render();
      return;
    }
    state = res.state;
    const m = res.mergedInto;
    addLog(() => t('log.freed', { pid: pid, size: freedBlock.size, start: freedBlock.start }) +
      (m.size > freedBlock.size
        ? t('log.merged', { size: m.size, start: m.start })
        : t('log.becomesHole', { size: m.size })), 'ok');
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
      addLog(() => t('log.compactNone'), 'info');
    } else {
      const n = res.moved.length;
      const moves = res.moved.map((mv) => mv.pid + ' ' + mv.from + 'K→' + mv.to + 'K');
      const hole = Allocator.stats(state).largestHole;
      const cursor = state.nextFitCursor;
      // The list is joined inside the entry so its comma follows the current language.
      addLog(() => t(n > 1 ? 'log.compactMany' : 'log.compactOne', { n: n, list: moves.join(t('list.sep')), hole: hole }) +
        (cursor !== undefined ? t('log.compactCursor', { cursor: cursor }) : '.'), 'ok');
    }
    hideStepPanel();
    admitAfterChange();
    render();
  }

  // ---------- Random workload (single algorithm) ----------

  /**
   * Turns one step from Allocator.run() into a sentence.
   * Returns { text, short, kind, flashPid }; text is a function so the log can switch language.
   */
  function describeRunStep(op, step, prevState) {
    const pid = op.pid;
    if (op.op === 'request') {
      const size = op.size;
      if (step.outcome === 'ALLOCATED') {
        const at = blockOf(step.state, pid).start;
        return { text: () => t('run.placed', { pid: pid, size: size, at: at }),
          short: t('run.placedShort', { pid: pid, at: at }), kind: 'ok', flashPid: pid };
      }
      if (step.outcome === 'QUEUED') {
        return { text: () => t('run.queued', { pid: pid, size: size }),
          short: t('run.queuedShort', { pid: pid }), kind: 'wait' };
      }
      return { text: () => t('run.rejected', { pid: pid, size: size }),
        short: t('run.rejectedShort', { pid: pid }), kind: 'error' };
    }
    // free
    if (step.outcome === 'FREED') {
      const admitted = prevState.waitQueue.map((q) => q.pid).filter((p) => blockOf(step.state, p));
      const list = admitted.join(t('list.sep'));
      return {
        text: () => (admitted.length ? t('run.freedAdmitted', { pid: pid, list: list }) : t('run.freed', { pid: pid })),
        short: admitted.length ? t('run.freedAdmittedShort', { pid: pid, list: list }) : t('run.freedShort', { pid: pid }),
        kind: 'ok',
        flashPid: admitted[admitted.length - 1],
      };
    }
    const waiting = prevState.waitQueue.some((q) => q.pid === pid);
    return { text: () => t('run.freeMissing', { pid: pid, why: t(waiting ? 'run.whyWaiting' : 'run.whyRejected') }),
      short: t('run.freeMissingShort', { pid: pid }), kind: 'info' };
  }

  /** Reads seed / count / max size inputs. Returns null (and reports why) if invalid. */
  function readWorkloadInputs(seedId, countId, maxId, report) {
    const seed = readInt(seedId);
    const count = readInt(countId);
    const max = readInt(maxId);
    if (!(seed >= 1)) {
      report(() => t('err.seed'));
      return null;
    }
    if (!(count >= 1 && count <= 500)) {
      report(() => t('err.count'));
      return null;
    }
    if (!(max >= 1)) {
      report(() => t('err.max'));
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
    addLog(() => t('log.randomStart', { seed: w.seed, count: w.count, max: w.max, alg: algName(alg) }), 'info');
    let prev = start;
    result.steps.forEach((step, i) => {
      const d = describeRunStep(workload[i], step, prev);
      addLog(() => '#' + (i + 1) + ' ' + d.text(), d.kind);
      prev = step.state;
    });
    const s = Allocator.stats(result.finalState);
    addLog(() => t('log.randomDone', { ext: s.externalFragPct, failed: s.failedCount, waiting: s.queueLength }), 'info');

    state = result.finalState;
    selectedPid = null;
    hideStepPanel();
    suggestNextPid();
    render();
  }

  // ---------- Comparison mode ----------

  /** Short text for a workload operation. */
  function opText(op) {
    return op.op === 'request' ? t('cmp.opRequest', { pid: op.pid, size: op.size }) : t('cmp.opFree', { pid: op.pid });
  }

  /** "Run comparison" button: replay one workload under all four algorithms. */
  function runComparison() {
    stopPlay();
    const label = $('cmp-step-label');
    // An input error replaces the label until the next step is shown (the last comparison stays usable).
    const report = (msg) => {
      cmpMessage = msg;
      label.textContent = msg();
    };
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
    cmpMessage = null;
    renderComparison();
  }

  /** Draws the four maps at the current comparison step. */
  function renderComparison() {
    if (!compare) {
      $('cmp-step-label').textContent = cmpMessage ? cmpMessage() : t('cmp.press');
      return;
    }
    const i = compare.index;
    const n = compare.workload.length;
    if (cmpMessage) {
      $('cmp-step-label').textContent = cmpMessage();
    } else {
      $('cmp-step-label').textContent = i < 0
        ? t('cmp.start', { n: n })
        : t('cmp.opLabel', { i: i + 1, n: n, op: opText(compare.workload[i]) });
    }

    // The results table is redrawn here too, so its names follow a language switch.
    MemoryUI.renderComparisonTable($('cmp-table'), ALGORITHMS.map((alg) => ({
      algorithm: alg,
      stats: Allocator.stats(compare.runs[alg].finalState),
    })));

    const columns = ALGORITHMS.map((alg) => {
      const steps = compare.runs[alg].steps;
      const st = i < 0 ? compare.start : steps[i].state;
      const prev = i <= 0 ? compare.start : steps[i - 1].state;
      const d = i < 0 ? { short: t('cmp.ready'), kind: 'info' } : describeRunStep(compare.workload[i], steps[i], prev);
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
    cmpMessage = null;
    renderComparison();
  }

  /** Stops auto-play. */
  function stopPlay() {
    if (playTimer) clearInterval(playTimer);
    playTimer = null;
    $('cmp-play-btn').textContent = t('cmp.play');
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
    $('cmp-play-btn').textContent = t('cmp.pause');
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
    if (name !== 'single' && name !== 'compare') return;
    document.querySelectorAll('.tab').forEach((btn) => {
      btn.classList.toggle('tab--active', btn.dataset.tab === name);
    });
    $('tab-single').hidden = name !== 'single';
    $('tab-compare').hidden = name !== 'compare';
    if (name !== 'compare') stopPlay();
  }

  // ---------- Language ----------

  /** Redraws every piece of dynamic text after the language changes (static text is done by I18N). */
  function onLanguageChange() {
    $('algorithm-hint').textContent = MemoryUI.algorithmHint(currentAlgorithm());
    $('cmp-play-btn').textContent = t(playTimer ? 'cmp.pause' : 'cmp.play');
    render();
    if (stepper) {
      // render() drew the plain map; a running step-through redraws its highlight, a finished one its text.
      $('step-title').textContent = stepTitle();
      stepper.refresh();
    } else {
      $('step-title').textContent = t('step.panelTitle');
    }
    renderComparison();
  }

  // ---------- Wiring ----------

  /** Connects every button and input, then draws the first screen. */
  function init() {
    I18N.init(); // saved language (or English) first, so everything below is drawn in it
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
      $('algorithm-hint').textContent = MemoryUI.algorithmHint(currentAlgorithm());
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

    $('lang-btn').addEventListener('click', () => {
      I18N.setLang(I18N.getLang() === 'ar' ? 'en' : 'ar');
    });
    I18N.onChange(onLanguageChange);
    Theme.init($('theme-btn'));

    // "Try it" buttons in the side documentation ask for a ready-made slide 9.18 request.
    document.addEventListener('sim:try-algorithm', (e) => tryAlgorithm(e.detail.algorithm));

    $('algorithm-hint').textContent = MemoryUI.algorithmHint(currentAlgorithm());
    onLoadExample();
    Help.init(); // last: the guide uses the tab buttons wired above
  }

  /**
   * Loads the slide 9.18 example and starts a 14K request with `alg` in step mode,
   * so a student reading about an algorithm can watch it straight away.
   */
  function tryAlgorithm(alg) {
    if (ALGORITHMS.indexOf(alg) === -1) return;
    if (busy && stepper) stepper.finish(); // apply a running step-through first
    showTab('single');
    onLoadExample();
    $('algorithm-select').value = alg;
    $('algorithm-hint').textContent = MemoryUI.algorithmHint(alg);
    $('step-mode').checked = true;
    onRequest();
  }

  init();
})();
