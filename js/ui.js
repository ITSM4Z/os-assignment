/**
 * Drawing and step-through helpers for the simulation.
 * Defines one global object: MemoryUI.
 * This file never decides where a process goes. It only draws the state and the
 * trace that Allocator returns (DESIGN.md: "The UI never computes an allocation itself").
 */
const MemoryUI = (() => {
  // Display names for the four algorithms.
  const ALGORITHM_NAMES = {
    first: 'First-fit',
    next: 'Next-fit',
    best: 'Best-fit',
    worst: 'Worst-fit',
  };

  // One-line explanation of each algorithm, shown next to the selector.
  const ALGORITHM_HINTS = {
    first: 'Scans from the start of memory and takes the first hole that is big enough.',
    next: 'Like First-fit, but starts scanning where the last allocation ended (the cursor) and wraps around.',
    best: 'Scans every hole and takes the smallest one that is big enough (smallest leftover).',
    worst: 'Scans every hole and takes the largest one (largest leftover).',
  };

  /**
   * Picks a soft background colour for a process from its ID, so the same process
   * has the same colour in every memory map (useful in comparison mode).
   */
  function colourForPid(pid) {
    let hash = 0;
    for (let i = 0; i < pid.length; i++) {
      hash = (hash * 31 + pid.charCodeAt(i)) % 360;
    }
    const hue = (hash * 47) % 360;
    return 'hsl(' + hue + ', 70%, 86%)';
  }

  /**
   * Builds one block element (OS, process, or dashed hole) and applies any highlight.
   * highlight = { inspected, candidate, leader, chosen } holds hole start addresses.
   */
  function createBlockElement(block, options) {
    const blockEl = document.createElement('div');
    blockEl.className = 'memory-block';
    blockEl.dataset.start = String(block.start);

    const isHole = block.pid === null;
    const isOS = block.pid === 'OS';
    const highlight = options.highlight || {};

    if (isOS) {
      blockEl.classList.add('memory-block--os');
    } else if (isHole) {
      blockEl.classList.add('memory-block--hole');
    } else {
      blockEl.classList.add('memory-block--process');
      blockEl.style.backgroundColor = colourForPid(block.pid);
      blockEl.dataset.pid = block.pid;
      if (block.pid === options.selectedPid) blockEl.classList.add('memory-block--selected');
      if (block.pid === options.flashPid) blockEl.classList.add('memory-block--new');
      if (typeof options.onBlockClick === 'function') {
        blockEl.classList.add('memory-block--clickable');
        blockEl.title = 'Click to select ' + block.pid + ' for freeing';
        blockEl.addEventListener('click', () => options.onBlockClick(block));
      }
    }

    // Trace highlights only apply to holes.
    if (isHole) {
      if (highlight.chosen === block.start) {
        blockEl.classList.add('memory-block--chosen');
      } else if (highlight.leader === block.start) {
        blockEl.classList.add('memory-block--leader');
      } else if (highlight.inspected === block.start) {
        blockEl.classList.add('memory-block--inspected');
      } else if (highlight.candidate === block.start) {
        blockEl.classList.add('memory-block--candidate');
      }
    }

    // One short line: "P1 · 6K" or "Hole · 16K". With a unit > 1 it also shows the used part.
    const labelEl = document.createElement('span');
    labelEl.className = 'block-label';
    let text = (isHole ? 'Hole' : block.pid) + ' · ' + block.size + 'K';
    if (!isHole && !isOS && typeof block.requested === 'number' && block.requested < block.size) {
      text += ' (' + block.requested + 'K used)';
    }
    labelEl.textContent = text;
    blockEl.appendChild(labelEl);

    return blockEl;
  }

  /**
   * Draws the vertical memory map into containerEl.
   * Each row holds the start address and its block side by side, so the labels
   * can never drift away from the blocks. Row heights are proportional to block size,
   * with a small minimum so tiny blocks stay visible.
   *
   * options: { highlight, selectedPid, flashPid, onBlockClick, cursor, compact }
   */
  function drawMemoryMap(containerEl, state, options) {
    if (!containerEl || !state || !Array.isArray(state.blocks)) {
      return;
    }
    const opts = options || {};

    containerEl.innerHTML = '';
    const mapEl = document.createElement('div');
    mapEl.className = 'memory-map' + (opts.compact ? ' memory-map--compact' : '');
    mapEl.setAttribute('role', 'img');
    mapEl.setAttribute('aria-label', 'Memory map, ' + state.totalSize + 'K total');

    state.blocks.forEach((block, index) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'memory-row';
      // flex-grow = block size, so heights follow sizes (a 29K hole is ~7x a 4K hole)
      rowEl.style.flexGrow = String(block.size);

      const addrEl = document.createElement('span');
      addrEl.className = 'address-label';
      addrEl.textContent = block.start + 'K';
      rowEl.appendChild(addrEl);

      const blockEl = createBlockElement(block, opts);
      if (index === 0) blockEl.classList.add('memory-block--first');
      if (index === state.blocks.length - 1) blockEl.classList.add('memory-block--last');
      rowEl.appendChild(blockEl);

      // Next-fit cursor marker, drawn inside the block that contains the cursor address.
      const end = block.start + block.size;
      const isLast = index === state.blocks.length - 1;
      const cursor = opts.cursor;
      if (typeof cursor === 'number' && cursor >= block.start && (cursor < end || (isLast && cursor === end))) {
        const markerEl = document.createElement('span');
        markerEl.className = 'cursor-marker';
        markerEl.style.top = ((cursor - block.start) / block.size) * 100 + '%';
        markerEl.textContent = '◀ cursor ' + cursor + 'K';
        markerEl.title = 'Next-fit starts its next search here';
        blockEl.appendChild(markerEl);
      }

      mapEl.appendChild(rowEl);
    });

    // End address under the last block.
    const endRow = document.createElement('div');
    endRow.className = 'memory-row memory-row--end';
    const endLabel = document.createElement('span');
    endLabel.className = 'address-label';
    endLabel.textContent = state.totalSize + 'K';
    endRow.appendChild(endLabel);
    mapEl.appendChild(endRow);

    containerEl.appendChild(mapEl);
  }

  /**
   * Works out what to show for trace step `index`:
   * which hole is being looked at, and (for Best/Worst-fit) the best hole found so far.
   */
  function describeStep(traceData, index) {
    const entries = traceData.entries;
    const entry = entries[index];
    const alg = traceData.algorithm;
    const name = ALGORITHM_NAMES[alg] || alg;
    const needed = traceData.neededSize;
    const isLast = index === entries.length - 1;
    const scansAll = alg === 'best' || alg === 'worst';

    // Best/Worst-fit: find the leading hole among the holes checked so far (ties keep the first).
    let leader = null;
    if (scansAll) {
      for (let i = 0; i <= index; i++) {
        const e = entries[i];
        if (!e.fits) continue;
        if (leader === null || (alg === 'best' ? e.size < leader.size : e.size > leader.size)) {
          leader = e;
        }
      }
    }

    let text = 'Step ' + (index + 1) + ' of ' + entries.length + ': hole at ' + entry.start + 'K (' + entry.size + 'K) ';
    const highlight = {};

    if (!entry.fits) {
      text += 'is too small for ' + needed + 'K. Skip it.';
      highlight.inspected = entry.start;
    } else if (!scansAll) {
      text += 'is big enough. ' + name + ' stops at the first hole that fits, so it is chosen.';
      highlight.chosen = entry.start;
    } else if (leader === entry) {
      text += alg === 'best'
        ? 'fits, and it is the smallest fitting hole so far.'
        : 'fits, and it is the largest hole so far.';
      highlight.candidate = entry.start;
    } else {
      text += alg === 'best'
        ? 'fits, but it is bigger than the best so far (' + leader.size + 'K).'
        : 'fits, but it is smaller than the largest so far (' + leader.size + 'K).';
      if (!isLast) text += ' Keep looking.';
      highlight.candidate = entry.start;
    }

    // While Best/Worst-fit is still scanning, keep the leading hole marked.
    if (scansAll && leader && leader !== entry) {
      highlight.leader = leader.start;
    }

    // After the last hole, say the result.
    if (isLast) {
      if (traceData.chosen === null || traceData.chosen === undefined) {
        text += ' No hole is big enough, so ' + traceData.pid + ' must wait in the queue.';
      } else if (scansAll) {
        const chosenEntry = entries.find((e) => e.start === traceData.chosen);
        text += ' All holes checked: ' + name + ' picks the ' + chosenEntry.size + 'K hole at ' +
          traceData.chosen + 'K (' + (chosenEntry.size - needed) + 'K left over).';
        highlight.chosen = traceData.chosen;
        delete highlight.leader;
        if (highlight.candidate === traceData.chosen) delete highlight.candidate;
      }
    }

    return { text: text, highlight: highlight, fits: entry.fits };
  }

  /**
   * Walks through an allocation trace one hole at a time.
   * traceData = { pid, requestSize, neededSize, algorithm, entries, chosen, cursor }
   *   entries and chosen come straight from Allocator.request()/allocate().
   * The Next button moves one step; after the last step it becomes "Apply result" and calls onFinish.
   * The Skip button calls onFinish straight away.
   */
  function createStepThrough({
    mapContainerEl,
    statusEl,
    traceListEl,
    nextBtnEl,
    skipBtnEl,
    resetBtnEl,
    state,
    traceData,
    mapOptions,
    onFinish,
  }) {
    const entries = Array.isArray(traceData.entries) ? traceData.entries : [];
    const data = Object.assign({ neededSize: traceData.requestSize }, traceData);
    const name = ALGORITHM_NAMES[data.algorithm] || data.algorithm;
    let currentIndex = -1;
    let finished = false;

    /**
     * Re-draws the list of trace steps up to the current one.
     */
    function renderTraceList() {
      if (!traceListEl) return;
      traceListEl.innerHTML = '';
      for (let idx = 0; idx <= currentIndex; idx++) {
        const step = describeStep(data, idx);
        const li = document.createElement('li');
        li.className = 'trace-item';
        if (!step.fits) li.classList.add('trace-item--skip');
        else if (step.highlight.chosen === entries[idx].start) li.classList.add('trace-item--chosen');
        else li.classList.add('trace-item--fits');
        if (idx === currentIndex) li.classList.add('trace-item--current');
        li.textContent = step.text;
        traceListEl.appendChild(li);
      }
    }

    /**
     * Updates the status text, buttons, trace list and map highlight.
     */
    function syncView() {
      let highlight = null;
      const needText = data.neededSize !== data.requestSize
        ? data.requestSize + 'K (rounded up to ' + data.neededSize + 'K)'
        : data.requestSize + 'K';

      if (currentIndex < 0) {
        let intro = name + ' for ' + data.pid + ', ' + needText + '. ';
        if (data.algorithm === 'next' && typeof data.cursor === 'number') {
          intro += 'The search starts at the cursor (' + data.cursor + 'K) and wraps around. ';
        }
        intro += 'Click "Next step" to look at the first hole.';
        if (statusEl) statusEl.textContent = intro;
      } else {
        const step = describeStep(data, currentIndex);
        highlight = step.highlight;
        if (statusEl) statusEl.textContent = step.text;
      }

      if (nextBtnEl) {
        const atEnd = currentIndex >= entries.length - 1;
        nextBtnEl.textContent = atEnd ? 'Apply result' : 'Next step';
        nextBtnEl.disabled = false;
      }

      renderTraceList();
      const opts = Object.assign({}, mapOptions || {}, { highlight: highlight });
      drawMemoryMap(mapContainerEl, state, opts);
    }

    /**
     * Calls onFinish once, then disables the buttons.
     */
    function finish() {
      if (finished) return;
      finished = true;
      if (nextBtnEl) nextBtnEl.disabled = true;
      if (skipBtnEl) skipBtnEl.disabled = true;
      if (typeof onFinish === 'function') onFinish();
    }

    /**
     * Moves to the next trace entry, or applies the result after the last one.
     */
    function nextStep() {
      if (finished) return;
      if (currentIndex < entries.length - 1) {
        currentIndex += 1;
        syncView();
      } else {
        finish();
      }
    }

    /**
     * Goes back to before the first trace entry.
     */
    function resetSteps() {
      if (finished) return;
      currentIndex = -1;
      syncView();
    }

    // onclick (not addEventListener) so a new step-through replaces the old handler.
    if (nextBtnEl) nextBtnEl.onclick = nextStep;
    if (skipBtnEl) {
      skipBtnEl.disabled = false;
      skipBtnEl.onclick = finish;
    }
    if (resetBtnEl) resetBtnEl.onclick = resetSteps;

    syncView();

    return {
      nextStep: nextStep,
      resetSteps: resetSteps,
      finish: finish,
      getCurrentIndex: () => currentIndex,
    };
  }

  /**
   * Fills a table body with one row per hole: start, size, end.
   */
  function renderHoleTable(tbodyEl, state) {
    if (!tbodyEl) return;
    tbodyEl.innerHTML = '';
    const holes = state.blocks.filter((b) => b.pid === null);
    if (holes.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 3;
      td.className = 'empty';
      td.textContent = 'No holes: memory is full.';
      tr.appendChild(td);
      tbodyEl.appendChild(tr);
      return;
    }
    holes.forEach((h) => {
      const tr = document.createElement('tr');
      [h.start + 'K', h.size + 'K', h.start + h.size + 'K'].forEach((v) => {
        const td = document.createElement('td');
        td.textContent = v;
        tr.appendChild(td);
      });
      tbodyEl.appendChild(tr);
    });
  }

  /**
   * Lists the wait queue, oldest first, and marks the head.
   */
  function renderWaitQueue(listEl, state) {
    if (!listEl) return;
    listEl.innerHTML = '';
    if (state.waitQueue.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'Nobody is waiting.';
      listEl.appendChild(li);
      return;
    }
    state.waitQueue.forEach((item, i) => {
      const li = document.createElement('li');
      li.className = 'queue-item' + (i === 0 ? ' queue-item--head' : '');
      li.textContent = (i === 0 ? 'HEAD: ' : '') + item.pid + ' needs ' + item.size + 'K';
      listEl.appendChild(li);
    });
  }

  /**
   * Shows the numbers from Allocator.stats() with short plain-English notes.
   */
  function renderStats(containerEl, s) {
    if (!containerEl) return;
    const ratio = s.processCount === 0 ? '–' : (s.holeCount / s.processCount).toFixed(2);
    const rows = [
      ['Used / free', s.used + 'K / ' + s.free + 'K', ''],
      ['Largest hole', s.largestHole + 'K', 'The biggest request that can be placed right now.'],
      ['External fragmentation', s.externalFragPct + '%',
        "Share of free memory that is not in the largest hole, so it can't be used for one big request."],
      ['Internal fragmentation', s.internalFrag + 'K',
        'Space given to processes but not used (from rounding up to the allocation unit).'],
      ['Holes : processes', s.holeCount + ' : ' + s.processCount + ' (' + ratio + ')',
        '50-percent rule: after many requests, expect about 1 hole for every 2 processes (≈ 0.5).'],
      ['Failed requests', String(s.failedCount), 'Requests that found no big-enough hole and had to wait.'],
      ['Waiting', String(s.queueLength), ''],
    ];
    containerEl.innerHTML = '';
    rows.forEach(([label, value, note]) => {
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      const strong = document.createElement('strong');
      strong.textContent = value;
      dd.appendChild(strong);
      if (note) {
        const small = document.createElement('small');
        small.textContent = note;
        dd.appendChild(small);
      }
      containerEl.appendChild(dt);
      containerEl.appendChild(dd);
    });
  }

  /**
   * Shows the event log, newest first. entries = [{ text, kind }] where kind is
   * 'ok' | 'wait' | 'error' | 'info'.
   */
  function renderLog(listEl, entries) {
    if (!listEl) return;
    listEl.innerHTML = '';
    for (let i = entries.length - 1; i >= 0; i--) {
      const li = document.createElement('li');
      li.className = 'log-item log-item--' + (entries[i].kind || 'info');
      li.textContent = entries[i].text;
      listEl.appendChild(li);
    }
  }

  /**
   * Draws comparison mode: one small memory map per algorithm, all at the same step.
   * columns = [{ algorithm, state, stats, outcomeText, outcomeKind, flashPid }]
   */
  function drawComparison(containerEl, columns) {
    if (!containerEl) return;
    containerEl.innerHTML = '';
    columns.forEach((col) => {
      const colEl = document.createElement('div');
      colEl.className = 'compare-col';

      const h = document.createElement('h3');
      h.textContent = ALGORITHM_NAMES[col.algorithm];
      colEl.appendChild(h);

      const outcome = document.createElement('p');
      outcome.className = 'compare-outcome compare-outcome--' + (col.outcomeKind || 'info');
      outcome.textContent = col.outcomeText;
      colEl.appendChild(outcome);

      const mapHolder = document.createElement('div');
      drawMemoryMap(mapHolder, col.state, {
        compact: true,
        cursor: col.algorithm === 'next' ? col.state.nextFitCursor : null,
        flashPid: col.flashPid,
      });
      colEl.appendChild(mapHolder);

      const mini = document.createElement('p');
      mini.className = 'compare-mini';
      mini.textContent = 'Ext. frag ' + col.stats.externalFragPct + '% · largest hole ' +
        col.stats.largestHole + 'K · waiting ' + col.stats.queueLength;
      colEl.appendChild(mini);

      containerEl.appendChild(colEl);
    });
  }

  /**
   * Fills the comparison results table. rows = [{ algorithm, stats }].
   * The best value in each column is marked (lower is better, except largest hole).
   */
  function renderComparisonTable(tbodyEl, rows) {
    if (!tbodyEl) return;
    const metrics = [
      { key: 'externalFragPct', suffix: '%', better: 'low' },
      { key: 'failedCount', suffix: '', better: 'low' },
      { key: 'largestHole', suffix: 'K', better: 'high' },
      { key: 'holeCount', suffix: '', better: 'low' },
      { key: 'queueLength', suffix: '', better: 'low' },
    ];
    // Find the best value for each metric.
    const best = {};
    metrics.forEach((m) => {
      const values = rows.map((r) => r.stats[m.key]);
      best[m.key] = m.better === 'low' ? Math.min(...values) : Math.max(...values);
    });

    tbodyEl.innerHTML = '';
    rows.forEach((r) => {
      const tr = document.createElement('tr');
      const th = document.createElement('th');
      th.scope = 'row';
      th.textContent = ALGORITHM_NAMES[r.algorithm];
      tr.appendChild(th);
      metrics.forEach((m) => {
        const td = document.createElement('td');
        td.textContent = r.stats[m.key] + m.suffix;
        // Highlight the best value, unless every algorithm has the same value.
        const allSame = rows.every((other) => other.stats[m.key] === r.stats[m.key]);
        if (r.stats[m.key] === best[m.key] && !allSame) td.classList.add('best');
        tr.appendChild(td);
      });
      tbodyEl.appendChild(tr);
    });
  }

  return {
    ALGORITHM_NAMES,
    ALGORITHM_HINTS,
    drawMemoryMap,
    createStepThrough,
    renderHoleTable,
    renderWaitQueue,
    renderStats,
    renderLog,
    drawComparison,
    renderComparisonTable,
  };
})();
