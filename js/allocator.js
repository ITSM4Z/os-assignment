/**
 * Pure dynamic storage-allocation logic (create, allocate, free, request,
 * admitWaiting, compact, stats, randomWorkload, run).
 * Defines one global object: Allocator.
 * Every function is pure: it never mutates input state and never touches the DOM.
 */
const Allocator = (function () {
  /**
   * Creates a fresh memory state with the OS at address 0 and one free hole
   * covering the rest of memory.
   *
   * @param {number} totalSize - Total memory size in K.
   * @param {number} osSize - Size reserved for the OS at the start of memory, in K.
   * @param {number} [unit=1] - Allocation granularity in K (values > 1 cause internal fragmentation).
   * @returns {object} Initial simulation state object.
   */
  function create(totalSize, osSize, unit = 1) {
    const blocks = [];

    if (osSize > 0) {
      blocks.push({ start: 0, size: osSize, pid: 'OS', requested: osSize });
    }

    const freeSize = totalSize - osSize;
    if (freeSize > 0) {
      blocks.push({ start: osSize, size: freeSize, pid: null });
    }

    return {
      totalSize: totalSize,
      unit: unit,
      blocks: blocks,
      nextFitCursor: osSize,
      waitQueue: [],
      failedCount: 0,
    };
  }

  /**
   * Returns a deep copy of a simulation state so callers always receive a new
   * state object without shared nested arrays or block objects.
   *
   * @param {object} state - State object to clone.
   * @returns {object} New state object with identical values.
   */
  function cloneState(state) {
    return {
      totalSize: state.totalSize,
      unit: state.unit,
      blocks: state.blocks.map((block) => Object.assign({}, block)),
      nextFitCursor: state.nextFitCursor,
      waitQueue: Array.isArray(state.waitQueue)
        ? state.waitQueue.map((item) => Object.assign({}, item))
        : [],
      failedCount: state.failedCount,
    };
  }

  /**
   * Rounds a requested size up to the nearest allocation unit.
   * Example: 13K with a 4K unit rounds up to 16K.
   *
   * @param {number} size - Raw size requested by the process.
   * @param {number} unit - Allocation unit size in K.
   * @returns {number} Aligned block size in K.
   */
  function alignToUnit(size, unit) {
    const step = unit || 1;
    return Math.ceil(size / step) * step;
  }

  /**
   * Returns the size of the OS partition (or 0 if no OS block exists).
   *
   * @param {object} state - Current simulation state.
   * @returns {number} OS size in K.
   */
  function getOsSize(state) {
    const osBlock = state.blocks.find((block) => block.pid === 'OS');
    return osBlock ? osBlock.size : 0;
  }

  /**
   * Checks whether a PID already exists in allocated memory or in the wait queue.
   *
   * @param {object} state - Current simulation state.
   * @param {string} pid - Process identifier to check.
   * @returns {boolean} True if the PID is already in use.
   */
  function isDuplicatePid(state, pid) {
    const inMemory = state.blocks.some((block) => block.pid === pid);
    const inQueue = Array.isArray(state.waitQueue)
      ? state.waitQueue.some((item) => item.pid === pid)
      : false;
    return inMemory || inQueue;
  }

  // The four placement algorithms this allocator knows.
  const ALGORITHMS = ['first', 'next', 'best', 'worst'];

  /**
   * Throws if `algorithm` is not one of the four names. A wrong name is a programming mistake
   * (the page only offers these four), so it is reported loudly instead of being stored in the queue.
   *
   * @param {string} algorithm - Allocation strategy to check.
   */
  function checkAlgorithm(algorithm) {
    if (ALGORITHMS.indexOf(algorithm) === -1) {
      throw new Error('Unknown allocation algorithm: ' + algorithm);
    }
  }

  /**
   * Validates a process request before searching memory or adding to the wait queue.
   * Checks size (a whole number of K above 0), the process ID (not empty, not already used),
   * and maximum user memory after unit rounding.
   *
   * @param {object} state - Current simulation state.
   * @param {string} pid - Process identifier.
   * @param {number} size - Requested size in K.
   * @returns {{ valid: boolean, alignedSize: number, reason: string|null }}
   */
  function validateRequest(state, pid, size) {
    if (typeof size !== 'number' || !Number.isInteger(size) || size <= 0) {
      return { valid: false, alignedSize: 0, reason: 'INVALID_SIZE' };
    }

    if (typeof pid !== 'string' || pid.trim() === '') {
      return { valid: false, alignedSize: 0, reason: 'INVALID_PID' };
    }

    if (isDuplicatePid(state, pid)) {
      return { valid: false, alignedSize: 0, reason: 'DUPLICATE_PID' };
    }

    const alignedSize = alignToUnit(size, state.unit);
    const maxUserMemory = state.totalSize - getOsSize(state);
    if (alignedSize > maxUserMemory) {
      return { valid: false, alignedSize: alignedSize, reason: 'TOO_LARGE' };
    }

    return { valid: true, alignedSize: alignedSize, reason: null };
  }

  /**
   * Searches free holes using First-fit (stops at the first hole large enough).
   *
   * @param {Array<object>} blocks - Sorted list of memory blocks.
   * @param {number} neededSize - Aligned size required by the process.
   * @returns {{ chosenHole: object|null, trace: Array<object> }} Selected hole and search trace.
   */
  function findFirstFit(blocks, neededSize) {
    const trace = [];
    let chosenHole = null;

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      if (block.pid !== null) continue; // Skip allocated blocks

      const fits = block.size >= neededSize;
      trace.push({ start: block.start, size: block.size, fits: fits });

      if (fits) {
        chosenHole = block;
        break; // First-fit stops as soon as a fitting hole is found
      }
    }

    return { chosenHole: chosenHole, trace: trace };
  }

  /**
   * Searches all free holes using Best-fit (picks the smallest hole large enough;
   * ties go to the lowest starting address).
   *
   * @param {Array<object>} blocks - Sorted list of memory blocks.
   * @param {number} neededSize - Aligned size required by the process.
   * @returns {{ chosenHole: object|null, trace: Array<object> }} Selected hole and search trace.
   */
  function findBestFit(blocks, neededSize) {
    const trace = [];
    let chosenHole = null;

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      if (block.pid !== null) continue; // Skip allocated blocks

      const fits = block.size >= neededSize;
      trace.push({ start: block.start, size: block.size, fits: fits });

      if (fits) {
        // Strict '<' keeps the first (lowest-address) hole when sizes tie
        if (chosenHole === null || block.size < chosenHole.size) {
          chosenHole = block;
        }
      }
    }

    return { chosenHole: chosenHole, trace: trace };
  }

  /**
   * Searches free holes using Next-fit: starts from nextFitCursor to the end of memory,
   * then wraps around from the start of memory up to nextFitCursor.
   *
   * @param {Array<object>} blocks - Sorted list of memory blocks.
   * @param {number} neededSize - Aligned size required by the process.
   * @param {number} cursor - Current Next-fit starting address.
   * @returns {{ chosenHole: object|null, trace: Array<object> }} Selected hole and search trace.
   */
  function findNextFit(blocks, neededSize, cursor) {
    const startCursor = typeof cursor === 'number' ? cursor : 0;
    const holes = blocks.filter((block) => block.pid === null);

    // Partition holes into those that end after the cursor (this includes a hole the cursor
    // sits inside, e.g. after free() merged holes around it), followed by those before it.
    const fromCursor = holes.filter((hole) => hole.start + hole.size > startCursor);
    const beforeCursor = holes.filter((hole) => hole.start + hole.size <= startCursor);
    const orderedHoles = fromCursor.concat(beforeCursor);

    const trace = [];
    let chosenHole = null;

    for (let i = 0; i < orderedHoles.length; i++) {
      const hole = orderedHoles[i];
      const fits = hole.size >= neededSize;
      trace.push({ start: hole.start, size: hole.size, fits: fits });

      if (fits) {
        chosenHole = hole;
        break; // Next-fit stops at the first fitting hole encountered in cursor order
      }
    }

    return { chosenHole: chosenHole, trace: trace };
  }

  /**
   * Searches all free holes using Worst-fit (picks the largest hole large enough;
   * ties go to the lowest starting address).
   *
   * @param {Array<object>} blocks - Sorted list of memory blocks.
   * @param {number} neededSize - Aligned size required by the process.
   * @returns {{ chosenHole: object|null, trace: Array<object> }} Selected hole and search trace.
   */
  function findWorstFit(blocks, neededSize) {
    const trace = [];
    let chosenHole = null;

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      if (block.pid !== null) continue; // Skip allocated blocks

      const fits = block.size >= neededSize;
      trace.push({ start: block.start, size: block.size, fits: fits });

      if (fits) {
        // Strict '>' keeps the first (lowest-address) hole when sizes tie
        if (chosenHole === null || block.size > chosenHole.size) {
          chosenHole = block;
        }
      }
    }

    return { chosenHole: chosenHole, trace: trace };
  }

  /**
   * Builds a new blocks array with the process placed at the start of chosenHole,
   * leaving a smaller hole for any remaining space (unless it is an exact fit).
   *
   * @param {Array<object>} blocks - Current sorted list of memory blocks.
   * @param {object} chosenHole - The hole block where the process will be placed.
   * @param {string} pid - Process identifier.
   * @param {number} alignedSize - Actual allocated size (rounded up to unit).
   * @param {number} requestedSize - Original size requested by the process.
   * @returns {Array<object>} New copied blocks array.
   */
  function placeProcessInBlocks(blocks, chosenHole, pid, alignedSize, requestedSize) {
    const nextBlocks = [];

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];

      if (block.start === chosenHole.start && block.pid === null) {
        // Place the allocated process block at the beginning of the hole
        nextBlocks.push({
          start: chosenHole.start,
          size: alignedSize,
          pid: pid,
          requested: requestedSize,
        });

        // Create a leftover hole only if space remains (no 0K holes)
        const leftoverSize = chosenHole.size - alignedSize;
        if (leftoverSize > 0) {
          nextBlocks.push({
            start: chosenHole.start + alignedSize,
            size: leftoverSize,
            pid: null,
          });
        }
      } else {
        // Copy unchanged blocks so input state is never shared/mutated
        nextBlocks.push(Object.assign({}, block));
      }
    }

    return nextBlocks;
  }

  /**
   * Searches memory for a free hole and allocates a process using the chosen algorithm.
   * Supports 'first', 'best', 'next', and 'worst'. Always returns a new state object.
   *
   * @param {object} state - Current simulation state.
   * @param {string} pid - Process identifier.
   * @param {number} size - Requested size in K.
   * @param {string} algorithm - Allocation strategy ('first' | 'best' | 'next' | 'worst').
   * @returns {{ ok: boolean, state: object, chosen: number|null, trace: Array<object>, reason: string|null }}
   */
  function allocate(state, pid, size, algorithm) {
    checkAlgorithm(algorithm);
    const validation = validateRequest(state, pid, size);
    if (!validation.valid) {
      return {
        ok: false,
        state: cloneState(state),
        chosen: null,
        trace: [],
        reason: validation.reason,
      };
    }

    const alignedSize = validation.alignedSize;

    // Search holes according to the selected algorithm
    let searchResult;
    if (algorithm === 'first') {
      searchResult = findFirstFit(state.blocks, alignedSize);
    } else if (algorithm === 'best') {
      searchResult = findBestFit(state.blocks, alignedSize);
    } else if (algorithm === 'next') {
      searchResult = findNextFit(state.blocks, alignedSize, state.nextFitCursor);
    } else if (algorithm === 'worst') {
      searchResult = findWorstFit(state.blocks, alignedSize);
    } else {
      throw new Error('Unknown allocation algorithm: ' + algorithm);
    }

    // No single hole is large enough
    if (!searchResult.chosenHole) {
      return {
        ok: false,
        state: cloneState(state),
        chosen: null,
        trace: searchResult.trace,
        reason: 'NO_HOLE',
      };
    }

    // Construct a brand-new state with the allocated process
    const newBlocks = placeProcessInBlocks(
      state.blocks,
      searchResult.chosenHole,
      pid,
      alignedSize,
      size
    );

    const newState = {
      totalSize: state.totalSize,
      unit: state.unit,
      blocks: newBlocks,
      nextFitCursor: searchResult.chosenHole.start + alignedSize,
      waitQueue: state.waitQueue.map((item) => Object.assign({}, item)),
      failedCount: state.failedCount,
    };

    return {
      ok: true,
      state: newState,
      chosen: searchResult.chosenHole.start,
      trace: searchResult.trace,
      reason: null,
    };
  }

  /**
   * Handles a newly arriving process request:
   * 1. Validates size, PID uniqueness, and capacity (REJECTED on failure).
   * 2. If the wait queue is non-empty, appends to the back without searching (QUEUED).
   * 3. Otherwise searches memory; if no hole fits, queues the process and increments failedCount.
   *
   * @param {object} state - Current simulation state.
   * @param {string} pid - Process identifier.
   * @param {number} size - Requested size in K.
   * @param {string} algorithm - Allocation strategy ('first' | 'best' | 'next' | 'worst').
   * @returns {{ state: object, outcome: string, chosen: number|null, trace: Array<object>, reason: string|null }}
   */
  function request(state, pid, size, algorithm) {
    checkAlgorithm(algorithm); // also when the request would only be queued
    const validation = validateRequest(state, pid, size);
    if (!validation.valid) {
      return {
        state: cloneState(state),
        outcome: 'REJECTED',
        chosen: null,
        trace: [],
        reason: validation.reason,
      };
    }

    // Strict FIFO (Decision 1): if anyone is already waiting, join the back without searching
    if (state.waitQueue.length > 0) {
      const queuedState = cloneState(state);
      queuedState.waitQueue.push({ pid: pid, size: size });
      return {
        state: queuedState,
        outcome: 'QUEUED',
        chosen: null,
        trace: [],
        reason: 'QUEUE_NOT_EMPTY',
      };
    }

    // Queue is empty: search memory using the requested algorithm
    const allocResult = allocate(state, pid, size, algorithm);
    if (allocResult.ok) {
      return {
        state: allocResult.state,
        outcome: 'ALLOCATED',
        chosen: allocResult.chosen,
        trace: allocResult.trace,
        reason: null,
      };
    }

    // Search found no suitable hole: place in waitQueue and increment failedCount
    const queuedState = cloneState(state);
    queuedState.waitQueue.push({ pid: pid, size: size });
    queuedState.failedCount = state.failedCount + 1;

    return {
      state: queuedState,
      outcome: 'QUEUED',
      chosen: null,
      trace: allocResult.trace,
      reason: 'NO_HOLE',
    };
  }

  /**
   * Frees an allocated user process by PID and merges it with any adjacent free holes.
   * Does not remove waiting processes from waitQueue (returns NO_SUCH_PROCESS if not in memory)
   * and does not automatically admit waiting processes (main.js or run() calls admitWaiting).
   *
   * @param {object} state - Current simulation state.
   * @param {string} pid - Process identifier to free.
   * @returns {{ ok: boolean, state: object, mergedInto: object|null, reason: string|null }}
   */
  function free(state, pid) {
    if (pid === 'OS') {
      return {
        ok: false,
        state: cloneState(state),
        mergedInto: null,
        reason: 'CANNOT_FREE_OS',
      };
    }

    const index = state.blocks.findIndex((block) => block.pid === pid);
    if (!pid || index === -1) {
      return {
        ok: false,
        state: cloneState(state),
        mergedInto: null,
        reason: 'NO_SUCH_PROCESS',
      };
    }

    const target = state.blocks[index];
    let leftIndex = index;
    let rightIndex = index;
    let mergedStart = target.start;
    let mergedSize = target.size;

    // Merge with left neighbour if it exists and is a hole
    if (index > 0 && state.blocks[index - 1].pid === null) {
      leftIndex = index - 1;
      mergedStart = state.blocks[leftIndex].start;
      mergedSize += state.blocks[leftIndex].size;
    }

    // Merge with right neighbour if it exists and is a hole
    if (index < state.blocks.length - 1 && state.blocks[index + 1].pid === null) {
      rightIndex = index + 1;
      mergedSize += state.blocks[rightIndex].size;
    }

    const newBlocks = [];
    for (let i = 0; i < leftIndex; i++) {
      newBlocks.push(Object.assign({}, state.blocks[i]));
    }
    newBlocks.push({ start: mergedStart, size: mergedSize, pid: null });
    for (let i = rightIndex + 1; i < state.blocks.length; i++) {
      newBlocks.push(Object.assign({}, state.blocks[i]));
    }

    const newState = {
      totalSize: state.totalSize,
      unit: state.unit,
      blocks: newBlocks,
      nextFitCursor: state.nextFitCursor,
      waitQueue: state.waitQueue.map((item) => Object.assign({}, item)),
      failedCount: state.failedCount,
    };

    return {
      ok: true,
      state: newState,
      mergedInto: { start: mergedStart, size: mergedSize },
      reason: null,
    };
  }

  /**
   * Admits waiting processes from the head of the waitQueue in strict FIFO order.
   * Stops at the first process that does not fit, even if later ones would fit.
   *
   * @param {object} state - Current simulation state.
   * @param {string} algorithm - Allocation strategy ('first' | 'best' | 'next' | 'worst').
   * @returns {{ state: object, admitted: Array<string>, traces: object }}
   */
  function admitWaiting(state, algorithm) {
    checkAlgorithm(algorithm);
    let currentState = cloneState(state);
    const admitted = [];
    const traces = {};

    while (currentState.waitQueue.length > 0) {
      const head = currentState.waitQueue[0];

      // Remove head from a candidate copy so allocate() does not reject head's own PID
      const candidateState = cloneState(currentState);
      candidateState.waitQueue = candidateState.waitQueue.slice(1);

      const allocResult = allocate(candidateState, head.pid, head.size, algorithm);
      if (!allocResult.ok) {
        // Strict FIFO: stop immediately when the head cannot be allocated
        break;
      }

      currentState = allocResult.state;
      admitted.push(head.pid);
      traces[head.pid] = allocResult.trace;
    }

    return {
      state: currentState,
      admitted: admitted,
      traces: traces,
    };
  }

  /**
   * Compacts memory by sliding all user processes toward low memory (right after OS)
   * while preserving their relative order, combining all free space into one hole at the end.
   * Resets nextFitCursor to the end of the last process.
   *
   * @param {object} state - Current simulation state.
   * @returns {{ state: object, moved: Array<{ pid: string, from: number, to: number }> }}
   */
  function compact(state) {
    const newBlocks = [];
    const moved = [];
    let cursor = 0;

    // Keep OS at address 0 if present
    const osBlock = state.blocks.find((block) => block.pid === 'OS');
    if (osBlock) {
      newBlocks.push({
        start: 0,
        size: osBlock.size,
        pid: 'OS',
        requested: osBlock.requested,
      });
      cursor = osBlock.size;
    }

    // Pack all user processes contiguously in their existing order
    for (let i = 0; i < state.blocks.length; i++) {
      const block = state.blocks[i];
      if (block.pid === null || block.pid === 'OS') continue;

      const from = block.start;
      const to = cursor;
      if (from !== to) {
        moved.push({ pid: block.pid, from: from, to: to });
      }

      newBlocks.push({
        start: to,
        size: block.size,
        pid: block.pid,
        requested: block.requested,
      });
      cursor += block.size;
    }

    // Create one single hole for all remaining free memory (if any)
    const remainingFree = state.totalSize - cursor;
    if (remainingFree > 0) {
      newBlocks.push({
        start: cursor,
        size: remainingFree,
        pid: null,
      });
    }

    const newState = {
      totalSize: state.totalSize,
      unit: state.unit,
      blocks: newBlocks,
      nextFitCursor: cursor, // End of the last process
      waitQueue: state.waitQueue.map((item) => Object.assign({}, item)),
      failedCount: state.failedCount,
    };

    return {
      state: newState,
      moved: moved,
    };
  }

  /**
   * Computes memory usage, hole metrics, and fragmentation statistics for the given state.
   *
   * @param {object} state - Current simulation state.
   * @returns {{
   *   used: number,
   *   free: number,
   *   largestHole: number,
   *   holeCount: number,
   *   processCount: number,
   *   externalFragPct: number,
   *   internalFrag: number,
   *   failedCount: number,
   *   queueLength: number
   * }}
   */
  function stats(state) {
    let used = 0;
    let free = 0;
    let largestHole = 0;
    let holeCount = 0;
    let processCount = 0;
    let internalFrag = 0;

    for (let i = 0; i < state.blocks.length; i++) {
      const block = state.blocks[i];

      if (block.pid === null) {
        free += block.size;
        holeCount++;
        if (block.size > largestHole) {
          largestHole = block.size;
        }
      } else {
        used += block.size;
        if (block.pid !== 'OS') {
          processCount++;
        }
        if (typeof block.requested === 'number') {
          internalFrag += block.size - block.requested;
        }
      }
    }

    // Decision 2: (free - largestHole) / free * 100 rounded; 0 when free is 0
    const externalFragPct =
      free === 0 ? 0 : Math.round(((free - largestHole) / free) * 100);

    return {
      used: used,
      free: free,
      largestHole: largestHole,
      holeCount: holeCount,
      processCount: processCount,
      externalFragPct: externalFragPct,
      internalFrag: internalFrag,
      failedCount: state.failedCount,
      queueLength: Array.isArray(state.waitQueue) ? state.waitQueue.length : 0,
    };
  }

  /**
   * Generates a repeatable sequence of request and free operations from a seed.
   * Uses the Park-Miller LCG specified in DESIGN.md: s = s * 16807 % 2147483647.
   * Generates free operations for previously requested PIDs that have not already
   * received a free operation.
   *
   * @param {number} seed - Positive integer seed for deterministic generation.
   * @param {number} count - Total number of workload operations to generate.
   * @param {number} maxSize - Maximum requested size in K (sizes are in 1..maxSize).
   * @returns {Array<{ op: 'request', pid: string, size: number } | { op: 'free', pid: string }>}
   */
  function randomWorkload(seed, count, maxSize) {
    const totalOps = Math.max(0, Math.floor(Number(count) || 0));
    const safeMaxSize = Math.max(1, Math.floor(Number(maxSize) || 1));

    // Normalize seed into valid LCG range [1, 2147483646] so s never sticks at 0
    let s = Math.floor(Number(seed));
    if (!Number.isFinite(s)) s = 1;
    s = ((s % 2147483647) + 2147483647) % 2147483647;
    if (s === 0) s = 1;

    function nextRand() {
      s = (s * 16807) % 2147483647;
      return s;
    }

    const workload = [];
    const activePids = [];
    let nextPidNumber = 1;

    for (let i = 0; i < totalOps; i++) {
      // Emit a free operation ~35% of the time when at least one requested PID has not yet been freed
      const shouldFree = activePids.length > 0 && (nextRand() % 100) < 35;

      if (shouldFree) {
        const pickIndex = nextRand() % activePids.length;
        const pidToFree = activePids.splice(pickIndex, 1)[0];
        workload.push({ op: 'free', pid: pidToFree });
      } else {
        const pid = 'P' + nextPidNumber++;
        const size = (nextRand() % safeMaxSize) + 1;
        activePids.push(pid);
        workload.push({ op: 'request', pid: pid, size: size });
      }
    }

    return workload;
  }

  /**
   * Replays an identical workload against a starting state under the specified algorithm.
   * Requests use Allocator.request(); successful frees also run Allocator.admitWaiting().
   * Each recorded step includes an independent state snapshot for Comparison Mode visualization.
   * Never mutates the input state or workload.
   *
   * @param {object} state - Initial simulation state.
   * @param {Array<object>} workload - Array of request/free operations.
   * @param {string} algorithm - Allocation strategy ('first' | 'best' | 'next' | 'worst').
   * @returns {{ finalState: object, steps: Array<{ op: string, pid: string, outcome: string, state: object, stats: object }> }}
   */
  function run(state, workload, algorithm) {
    checkAlgorithm(algorithm);
    let currentState = cloneState(state);
    const steps = [];

    for (let i = 0; i < workload.length; i++) {
      const item = workload[i];

      if (item.op === 'request') {
        const reqRes = request(currentState, item.pid, item.size, algorithm);
        currentState = reqRes.state;
        steps.push({
          op: 'request',
          pid: item.pid,
          outcome: reqRes.outcome,
          state: cloneState(currentState),
          stats: stats(currentState),
        });
      } else if (item.op === 'free') {
        const freeRes = free(currentState, item.pid);
        currentState = freeRes.state;

        if (freeRes.ok) {
          const admitRes = admitWaiting(currentState, algorithm);
          currentState = admitRes.state;
          steps.push({
            op: 'free',
            pid: item.pid,
            outcome: 'FREED',
            state: cloneState(currentState),
            stats: stats(currentState),
          });
        } else {
          // PID may be waiting in waitQueue or previously rejected under this algorithm
          steps.push({
            op: 'free',
            pid: item.pid,
            outcome: freeRes.reason || 'NO_SUCH_PROCESS',
            state: cloneState(currentState),
            stats: stats(currentState),
          });
        }
      } else {
        throw new Error('Unknown workload operation: ' + item.op);
      }
    }

    return {
      finalState: currentState,
      steps: steps,
    };
  }

  return {
    create: create,
    request: request,
    allocate: allocate,
    free: free,
    admitWaiting: admitWaiting,
    compact: compact,
    stats: stats,
    randomWorkload: randomWorkload,
    run: run,
  };
})();
