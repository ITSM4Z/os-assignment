// Namespace holding Step 1 fake data and rendering/step-through helpers without allocation logic.
const MemoryUI = (() => {
  // Slide 9.18 example state from DESIGN.md (135K total memory, unit 1K).
  const SLIDE_9_18_STATE = {
    totalSize: 135,
    unit: 1,
    blocks: [
      { start: 0, size: 10, pid: "OS", requested: 10 },
      { start: 10, size: 8, pid: null },
      { start: 18, size: 6, pid: "P1", requested: 6 },
      { start: 24, size: 16, pid: null },
      { start: 40, size: 10, pid: "P2", requested: 10 },
      { start: 50, size: 12, pid: null },
      { start: 62, size: 6, pid: "P3", requested: 6 },
      { start: 68, size: 20, pid: null },
      { start: 88, size: 8, pid: "P4", requested: 8 },
      { start: 96, size: 4, pid: null },
      { start: 100, size: 6, pid: "P5", requested: 6 },
      { start: 106, size: 29, pid: null },
    ],
    nextFitCursor: 50,
    waitQueue: [],
    failedCount: 0,
  };

  // Hand-written First-fit trace for a 14K request on slide 9.18:
  // checks 8K hole at address 10 (too small), then selects 16K hole at address 24.
  const FIRST_FIT_14K_TRACE = {
    pid: "P7",
    requestSize: 14,
    algorithm: "first",
    entries: [
      { start: 10, size: 8, fits: false },
      { start: 24, size: 16, fits: true },
    ],
  };

  /**
   * Copies a state object so UI rendering never mutates the caller's input.
   */
  function cloneState(state) {
    return {
      totalSize: state.totalSize,
      unit: state.unit,
      blocks: state.blocks.map((block) => ({ ...block })),
      nextFitCursor: state.nextFitCursor,
      waitQueue: state.waitQueue.map((item) => ({ ...item })),
      failedCount: state.failedCount,
    };
  }

  /**
   * Calculates a proportional flex height for a block with a small floor so tiny blocks stay visible.
   */
  function getBlockHeightPercent(blockSize, totalSize) {
    if (!totalSize || totalSize <= 0) {
      return 0;
    }

    const rawPercent = (blockSize / totalSize) * 100;
    return Math.max(rawPercent, 3.5);
  }

  /**
   * Builds a single DOM block element for OS, a process, or a dashed hole, applying any active highlight.
   */
  function createBlockElement(block, totalSize, highlightInfo) {
    const blockEl = document.createElement("div");
    blockEl.classList.add("memory-block");
    blockEl.style.flexGrow = String(getBlockHeightPercent(block.size, totalSize));
    blockEl.style.flexBasis = "0";
    blockEl.dataset.start = String(block.start);

    const isHole = block.pid === null;
    const isOS = block.pid === "OS";

    if (isOS) {
      blockEl.classList.add("memory-block--os");
    } else if (isHole) {
      blockEl.classList.add("memory-block--hole");
    } else {
      blockEl.classList.add("memory-block--process");
    }

    if (isHole && highlightInfo) {
      if (highlightInfo.chosenStart === block.start) {
        blockEl.classList.add("memory-block--chosen");
      } else if (highlightInfo.inspectedStart === block.start) {
        blockEl.classList.add("memory-block--inspected");
      }
    }

    const titleEl = document.createElement("span");
    titleEl.className = "block-title";
    titleEl.textContent = isHole ? "Hole" : block.pid;

    const sizeEl = document.createElement("span");
    sizeEl.className = "block-size";
    sizeEl.textContent = `${block.size}K`;

    blockEl.appendChild(titleEl);
    blockEl.appendChild(sizeEl);

    return blockEl;
  }

  /**
   * Builds the left-hand address labels aligned with each block's start address plus the end address.
   */
  function createAddressColumn(blocks, totalSize) {
    const addressCol = document.createElement("div");
    addressCol.className = "address-column";

    blocks.forEach((block) => {
      const labelEl = document.createElement("div");
      labelEl.className = "address-label";
      labelEl.style.flexGrow = String(getBlockHeightPercent(block.size, totalSize));
      labelEl.style.flexBasis = "0";
      labelEl.textContent = `${block.start}K`;
      addressCol.appendChild(labelEl);
    });

    const endLabel = document.createElement("div");
    endLabel.className = "address-label address-end";
    endLabel.textContent = `${totalSize}K`;
    addressCol.appendChild(endLabel);

    return addressCol;
  }

  /**
   * Draws the vertical memory map (start addresses, OS, processes, and dashed holes) into containerEl.
   */
  function drawMemoryMap(containerEl, state, highlightInfo = null) {
    if (!containerEl || !state || !Array.isArray(state.blocks)) {
      return;
    }

    const safeState = cloneState(state);
    containerEl.innerHTML = "";

    const wrapper = document.createElement("div");
    wrapper.className = "memory-map-wrapper";

    const addressCol = createAddressColumn(safeState.blocks, safeState.totalSize);

    const memoryCol = document.createElement("div");
    memoryCol.className = "memory-column";
    memoryCol.setAttribute("aria-label", "Vertical memory map");

    safeState.blocks.forEach((block) => {
      const blockEl = createBlockElement(block, safeState.totalSize, highlightInfo);
      memoryCol.appendChild(blockEl);
    });

    wrapper.appendChild(addressCol);
    wrapper.appendChild(memoryCol);
    containerEl.appendChild(wrapper);
  }

  /**
   * Turns a single trace entry ({ start, size, fits }) into a clear plain-English message.
   */
  function formatTraceEntryText(entry, index, requestSize, pid) {
    const statusWord = entry.fits ? "fits" : "too small";
    const verdict = entry.fits
      ? `Chosen for ${pid} (${requestSize}K).`
      : `Skipped (${entry.size}K < ${requestSize}K needed).`;

    return `Step ${index + 1}: Hole at ${entry.start}K (${entry.size}K) — ${statusWord}. ${verdict}`;
  }

  /**
   * Wires a Next-step button and reset button to highlight one trace entry at a time on the map.
   */
  function createStepThrough({
    mapContainerEl,
    statusEl,
    traceListEl,
    nextBtnEl,
    resetBtnEl,
    state,
    traceData,
  }) {
    const baseState = cloneState(state);
    const entries = Array.isArray(traceData.entries) ? traceData.entries : [];
    let currentIndex = -1;

    /**
     * Re-renders the trace list and styles the current or chosen step.
     */
    function renderTraceList() {
      if (!traceListEl) {
        return;
      }

      traceListEl.innerHTML = "";

      entries.forEach((entry, idx) => {
        const li = document.createElement("li");
        li.className = "trace-item";

        if (idx === currentIndex) {
          li.classList.add(entry.fits ? "trace-item--chosen" : "trace-item--active");
        } else if (idx < currentIndex && entry.fits) {
          li.classList.add("trace-item--chosen");
        }

        li.textContent = formatTraceEntryText(
          entry,
          idx,
          traceData.requestSize,
          traceData.pid
        );
        traceListEl.appendChild(li);
      });
    }

    /**
     * Updates status text, button disabled state, trace list, and memory map highlight.
     */
    function syncView() {
      let highlightInfo = null;

      if (currentIndex < 0) {
        if (statusEl) {
          statusEl.textContent = `Ready to trace ${traceData.algorithm.toUpperCase()}-fit for ${traceData.pid} (${traceData.requestSize}K). Click "Next step" to inspect the first hole.`;
        }
      } else {
        const activeEntry = entries[currentIndex];
        highlightInfo = {
          inspectedStart: activeEntry.fits ? null : activeEntry.start,
          chosenStart: activeEntry.fits ? activeEntry.start : null,
        };

        if (statusEl) {
          statusEl.textContent = formatTraceEntryText(
            activeEntry,
            currentIndex,
            traceData.requestSize,
            traceData.pid
          );
        }
      }

      if (nextBtnEl) {
        nextBtnEl.disabled = currentIndex >= entries.length - 1;
      }

      renderTraceList();
      drawMemoryMap(mapContainerEl, baseState, highlightInfo);
    }

    /**
     * Advances highlight to the next entry in the trace.
     */
    function nextStep() {
      if (currentIndex < entries.length - 1) {
        currentIndex += 1;
        syncView();
      }
    }

    /**
     * Resets the step counter back before the first trace entry.
     */
    function resetSteps() {
      currentIndex = -1;
      syncView();
    }

    if (nextBtnEl) {
      nextBtnEl.addEventListener("click", nextStep);
    }

    if (resetBtnEl) {
      resetBtnEl.addEventListener("click", resetSteps);
    }

    syncView();

    return {
      nextStep,
      resetSteps,
      getCurrentIndex: () => currentIndex,
    };
  }

  /**
   * Starts the Step 1 fake-data demo using slide 9.18 and the First-fit 14K trace.
   */
  function initStep1Demo() {
    const mapContainerEl = document.getElementById("memory-map");
    const statusEl = document.getElementById("step-status");
    const traceListEl = document.getElementById("trace-list");
    const nextBtnEl = document.getElementById("next-step-btn");
    const resetBtnEl = document.getElementById("reset-step-btn");

    return createStepThrough({
      mapContainerEl,
      statusEl,
      traceListEl,
      nextBtnEl,
      resetBtnEl,
      state: SLIDE_9_18_STATE,
      traceData: FIRST_FIT_14K_TRACE,
    });
  }

  return {
    SLIDE_9_18_STATE,
    FIRST_FIT_14K_TRACE,
    drawMemoryMap,
    createStepThrough,
    initStep1Demo,
  };
})();
