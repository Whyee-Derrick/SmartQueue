// js/theme.js
/**
 * SmartQueue Shared Theme Switcher
 * - Reads/writes localStorage key "smartqueue_theme"
 * - Defaults to "light" if nothing is saved
 * - Applies document.documentElement.setAttribute("data-theme", theme)
 * - Safely wires #themeToggle if present on any page
 * - Swaps monochrome SVG icon (moon in Light Mode, sun in Dark Mode) + aria-label
 */

(function () {
  'use strict';

  const STORAGE_KEY = 'smartqueue_theme';
  const LIGHT = 'light';
  const DARK = 'dark';
  const TOGGLE_ID = 'themeToggle';

  // Monochrome SVG icons using currentColor so they match theme.css
  const ICONS = {
    moon:
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" ' +
      'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    sun:
      '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" ' +
      'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      '<circle cx="12" cy="12" r="4"/>' +
      '<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41' +
      'M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>',
  };

  /** Read saved theme from localStorage; default to "light". */
  function getSavedTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === DARK ? DARK : LIGHT;
    } catch (e) {
      return LIGHT;
    }
  }

  /** Save theme to localStorage; ignore errors if storage is blocked. */
  function saveTheme(theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {
      /* no-op */
    }
  }

  /** Update the #themeToggle button icon and accessible label. */
  function updateToggleButton(btn, theme) {
    const isDark = theme === DARK;
    btn.innerHTML = isDark ? ICONS.sun : ICONS.moon;
    btn.setAttribute(
      'aria-label',
      isDark ? 'Switch to light mode' : 'Switch to dark mode'
    );
    btn.setAttribute('aria-pressed', String(isDark));
    btn.setAttribute('title', isDark ? 'Light mode' : 'Dark mode');
  }

  /** Apply theme to <html> and sync #themeToggle if it exists on the page. */
  function applyTheme(theme) {
    const resolved = theme === DARK ? DARK : LIGHT;
    document.documentElement.setAttribute('data-theme', resolved);
    const btn = document.getElementById(TOGGLE_ID);
    if (btn) {
      updateToggleButton(btn, resolved);
    }
  }

  /** Toggle between light and dark using live DOM state, persist, and apply. */
  function toggleTheme() {
    const isDark = document.documentElement.getAttribute('data-theme') === DARK;
    const next = isDark ? LIGHT : DARK;
    saveTheme(next);
    applyTheme(next);
  }

  /** Attach click listener to #themeToggle if present. */
  function wireToggleButton() {
    const btn = document.getElementById(TOGGLE_ID);
    if (!btn) return;
    btn.addEventListener('click', toggleTheme);
  }

  /** Initialize theme on page load. */
  function init() {
    applyTheme(getSavedTheme());
    wireToggleButton();
  }

  // Expose helpers for debugging / defense explanation
  window.SmartQueueTheme = {
    getSavedTheme,
    saveTheme,
    applyTheme,
    toggleTheme,
    STORAGE_KEY,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();