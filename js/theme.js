/**
 * Light / dark colour theme.
 *
 * Loaded in <head> so the saved theme is applied before the page is drawn (no white flash).
 * The colours themselves are CSS variables in css/style.css; this file only sets
 * data-theme="light" or "dark" on <html>, remembers the choice, and keeps the toolbar button's
 * text up to date (in the current language, via I18N).
 *
 * With no saved choice the page follows the system setting (prefers-color-scheme).
 */
const Theme = (function () {
  const STORAGE_KEY = 'dsa-sim-theme';
  const systemDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  /** The saved theme, or null. localStorage can throw on some file:// pages. */
  function readSaved() {
    try {
      const value = window.localStorage.getItem(STORAGE_KEY);
      return value === 'light' || value === 'dark' ? value : null;
    } catch (e) {
      return null;
    }
  }

  function save(value) {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch (e) {
      /* storage blocked: the choice lasts until the page is closed */
    }
  }

  let theme = readSaved() || (systemDark && systemDark.matches ? 'dark' : 'light');
  let button = null;

  function apply() {
    document.documentElement.dataset.theme = theme;
    if (!button) return;
    // Like the language button, the text names what a click switches to.
    const toDark = theme === 'light';
    button.textContent = I18N.t(toDark ? 'toolbar.themeDark' : 'toolbar.themeLight');
    button.setAttribute('aria-pressed', String(theme === 'dark'));
  }

  /** Switches theme and remembers the choice. */
  function toggle() {
    theme = theme === 'dark' ? 'light' : 'dark';
    save(theme);
    apply();
  }

  /** Wires the toolbar button. Called by main.js after I18N.init(). */
  function init(buttonEl) {
    button = buttonEl;
    button.addEventListener('click', toggle);
    I18N.onChange(apply);
    // Follow a system change only while the student hasn't chosen a theme themselves.
    if (systemDark && systemDark.addEventListener) {
      systemDark.addEventListener('change', (e) => {
        if (readSaved()) return;
        theme = e.matches ? 'dark' : 'light';
        apply();
      });
    }
    apply();
  }

  apply(); // as early as possible, before the body is drawn

  return {
    init: init,
    toggle: toggle,
    get: function () { return theme; },
  };
})();
