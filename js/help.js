/**
 * The quick guide (a step-by-step tour of the page) and the side documentation panel.
 * Defines one global object: Help. It only shows text and highlights parts of the page;
 * it never changes the simulation. The one exception is a "Try it" button in the documentation,
 * which sends a 'sim:try-algorithm' event that main.js handles.
 */
const Help = (() => {
  const t = I18N.t;
  const TOUR_SEEN_KEY = 'dsa-sim-tour-seen';

  // Each tour step: the element to highlight (null = no highlight), and which tab it lives on.
  // Title and text come from js/i18n.js as tour.<index>.title / tour.<index>.body.
  const TOUR_STEPS = [
    { target: null, tab: null },
    { target: '#panel-memory', tab: 'single' },
    { target: '#panel-request', tab: 'single' },
    { target: '#map-area', tab: 'single' },
    { target: '#info-area', tab: 'single' },
    { target: '#panel-free', tab: 'single' },
    { target: '#panel-random', tab: 'single' },
    { target: '.tab[data-tab="compare"]', tab: null },
    { target: '.toolbar', tab: null },
    { target: '#example-btn', tab: 'single' },
  ];

  let tourIndex = -1;       // -1 = tour closed
  let highlighted = null;   // element that currently has the tour outline
  let docsOpener = null;    // element to give focus back to when the docs panel closes

  function $(id) {
    return document.getElementById(id);
  }

  /** localStorage wrappers that never throw (some browsers block storage on file:// pages). */
  function readFlag(key) {
    try {
      return window.localStorage.getItem(key) === '1';
    } catch (e) {
      return false;
    }
  }
  function writeFlag(key) {
    try {
      window.localStorage.setItem(key, '1');
    } catch (e) {
      // Not remembered; the tour will simply open again next time.
    }
  }

  // ---------- Quick guide (tour) ----------

  /** Asks main.js's tab buttons to switch tab, so the highlighted part is visible. */
  function showTab(name) {
    const btn = document.querySelector('.tab[data-tab="' + name + '"]');
    if (btn && !btn.classList.contains('tab--active')) btn.click();
  }

  /** Removes the outline from the previously highlighted element. */
  function clearHighlight() {
    if (highlighted) highlighted.classList.remove('tour-target');
    highlighted = null;
  }

  /**
   * Puts the tour card on the side of the screen away from the highlighted element,
   * so the card never covers what it is talking about.
   */
  function placeCard(card, target) {
    card.classList.remove('tour--left', 'tour--right', 'tour--center');
    if (!target) {
      card.classList.add('tour--center');
      return;
    }
    const rect = target.getBoundingClientRect();
    const targetCentre = rect.left + rect.width / 2;
    card.classList.add(targetCentre > window.innerWidth / 2 ? 'tour--left' : 'tour--right');
  }

  /** Shows tour step `index`. */
  function showTourStep(index) {
    const step = TOUR_STEPS[index];
    tourIndex = index;
    if (step.tab) showTab(step.tab);

    clearHighlight();
    const target = step.target ? document.querySelector(step.target) : null;
    if (target) {
      target.classList.add('tour-target');
      highlighted = target;
      target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }

    const card = $('tour');
    card.hidden = false;
    $('tour-title').textContent = t('tour.' + index + '.title');
    $('tour-body').textContent = t('tour.' + index + '.body');
    $('tour-counter').textContent = t('tour.counter', { i: index + 1, n: TOUR_STEPS.length });
    $('tour-back').disabled = index === 0;
    $('tour-next').textContent = t(index === TOUR_STEPS.length - 1 ? 'tour.done' : 'tour.next');
    placeCard(card, target);
  }

  /** Opens the tour at the first step. */
  function startTour() {
    closeDocs();
    showTourStep(0);
    $('tour-next').focus();
  }

  /** Closes the tour and remembers that it has been seen. */
  function endTour() {
    if (tourIndex < 0) return;
    tourIndex = -1;
    clearHighlight();
    $('tour').hidden = true;
    writeFlag(TOUR_SEEN_KEY);
    $('guide-btn').focus();
  }

  function nextTourStep() {
    if (tourIndex >= TOUR_STEPS.length - 1) endTour();
    else showTourStep(tourIndex + 1);
  }

  function prevTourStep() {
    if (tourIndex > 0) showTourStep(tourIndex - 1);
  }

  // ---------- Side documentation ----------

  /** Builds the contents list and the sections for the current language. */
  function renderDocs() {
    const sections = DOCS_CONTENT[I18N.getLang()] || DOCS_CONTENT.en;
    const toc = $('docs-toc-list');
    const body = $('docs-body');
    toc.innerHTML = '';
    body.innerHTML = '';

    sections.forEach((section) => {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.href = '#docs-' + section.id;
      link.textContent = section.title;
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const el = $('docs-' + section.id);
        if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
      li.appendChild(link);
      toc.appendChild(li);

      const sectionEl = document.createElement('section');
      sectionEl.id = 'docs-' + section.id;
      sectionEl.className = 'docs-section';
      const h = document.createElement('h3');
      h.textContent = section.title;
      sectionEl.appendChild(h);
      const content = document.createElement('div');
      content.innerHTML = section.html; // our own text from docs-content.js, never user input
      sectionEl.appendChild(content);
      body.appendChild(sectionEl);
    });

    body.querySelectorAll('.try-btn').forEach((btn) => {
      const alg = btn.dataset.try;
      btn.textContent = t('docs.try', { alg: MemoryUI.ALGORITHM_NAMES[alg] });
      btn.addEventListener('click', () => {
        document.dispatchEvent(new CustomEvent('sim:try-algorithm', { detail: { algorithm: alg } }));
        // On narrow screens the panel covers the map, so close it to show the result.
        if (window.innerWidth < 1100) closeDocs();
      });
    });
  }

  function openDocs() {
    if (tourIndex >= 0) endTour();
    docsOpener = document.activeElement;
    $('docs-panel').hidden = false;
    $('docs-btn').setAttribute('aria-expanded', 'true');
    document.body.classList.add('docs-open');
    $('docs-close').focus();
  }

  function closeDocs() {
    if ($('docs-panel').hidden) return;
    $('docs-panel').hidden = true;
    $('docs-btn').setAttribute('aria-expanded', 'false');
    document.body.classList.remove('docs-open');
    if (docsOpener && typeof docsOpener.focus === 'function') docsOpener.focus();
    docsOpener = null;
  }

  function toggleDocs() {
    if ($('docs-panel').hidden) openDocs();
    else closeDocs();
  }

  // ---------- Wiring ----------

  /** Connects the buttons, builds the docs, and opens the tour on a first visit. */
  function init() {
    $('guide-btn').addEventListener('click', startTour);
    $('tour-next').addEventListener('click', nextTourStep);
    $('tour-back').addEventListener('click', prevTourStep);
    $('tour-close').addEventListener('click', endTour);

    $('docs-btn').addEventListener('click', toggleDocs);
    $('docs-close').addEventListener('click', closeDocs);

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (tourIndex >= 0) endTour();
      else closeDocs();
    });
    window.addEventListener('resize', () => {
      if (tourIndex >= 0) placeCard($('tour'), highlighted);
    });

    // After a language switch, rebuild the docs and redraw the open tour step.
    I18N.onChange(() => {
      renderDocs();
      if (tourIndex >= 0) showTourStep(tourIndex);
    });

    renderDocs();
    if (!readFlag(TOUR_SEEN_KEY)) showTourStep(0);
  }

  return {
    init: init,
    startTour: startTour,
    openDocs: openDocs,
    closeDocs: closeDocs,
  };
})();
