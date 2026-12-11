(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.FX50 = root.FX50 || {};
    root.FX50.Library = api;
  }
  // In the browser this file is loaded with `defer` right after js/presets.js and
  // before js/app.js, so the library swap has to happen as soon as it arrives.
  // Node has no document, so the tests stay DOM-free.
  if (root && root.document) api.init(root.document, root);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // localStorage key that remembers which library the visitor chose last time.
  const STORAGE_KEY = 'fx50.library.v1';

  // Short numeric keys (as used by the switch buttons / stored value) → id.
  const KEY_TO_LIBRARY = { '1': 'v1', '2': 'v2' };

  const VALID_LIBRARIES = ['v1', 'v2'];

  // DOM contract shared with index.html.
  const GATE_ID = 'version-gate';
  const CHIP_ID = 'version-chip';
  const CARD_SELECTOR = '.version-card[data-lib]';
  const INERT_SELECTORS = ['header.classroom-toolbar', 'main#app-shell'];

  // The two libraries exactly as each Presets object first exposed them. Captured
  // per instance, so a second page/window (or a test) never inherits another
  // instance's arrays, and repeated `apply` calls stay idempotent.
  const originalsByPresets = new WeakMap();

  // One capture keydown listener per window; never rebound, never stale.
  const boundWindows = new WeakSet();

  /**
   * Extracts the `lib` parameter from a location.search string.
   * Everything before the first `?` and after the first `#` is ignored, so
   * `location.search`, a full URL tail or `?lib=v2#app-shell` all work.
   * Only `lib` counts; the value is lowercased and must be `v1` or `v2`.
   * A missing `?`, a missing `=`, an empty value or an unknown library → null.
   */
  function resolveLibraryKey(search) {
    if (typeof search !== 'string') return null;

    const hashAt = search.indexOf('#');
    let text = hashAt >= 0 ? search.slice(0, hashAt) : search;

    const queryAt = text.indexOf('?');
    if (queryAt < 0) return null;   // no query string at all
    text = text.slice(queryAt + 1);

    if (!text) return null;

    for (const pair of text.split('&')) {
      const eqAt = pair.indexOf('=');
      if (eqAt < 0) continue;                          // `?lib` / `?flag`
      if (pair.slice(0, eqAt) !== 'lib') continue;     // only `lib` counts
      const value = pair.slice(eqAt + 1).toLowerCase();
      return VALID_LIBRARIES.includes(value) ? value : null;
    }

    return null;
  }

  /** Guarded document.getElementById — a missing element never throws. */
  function element(doc, id) {
    if (!doc || typeof doc.getElementById !== 'function') return null;
    try {
      return doc.getElementById(id) || null;
    } catch (err) {
      return null;
    }
  }

  /** Guarded card lookup; returns null when the gate has no cards (e.g. Node). */
  function cardsOf(gate) {
    if (!gate || typeof gate.querySelectorAll !== 'function') return null;
    let cards;
    try {
      cards = gate.querySelectorAll(CARD_SELECTOR);
    } catch (err) {
      return null;
    }
    if (!cards || typeof cards.length !== 'number') return null;
    return cards;
  }

  /** Keeps the overlay and the toolbar chip in step. */
  function showGate(gate, visible) {
    if (gate) gate.hidden = !visible;
  }

  function setChip(chip, libraryKey) {
    if (!chip) return;
    if (libraryKey) {
      chip.textContent = libraryKey.toUpperCase();
      chip.hidden = false;
    } else {
      chip.hidden = true;
    }
  }

  /** Exposes the remembered choice to CSS (`.version-card[data-last="true"]`). */
  function markCards(gate, lastKey) {
    const cards = cardsOf(gate);
    if (!cards) return;
    for (let i = 0; i < cards.length; i += 1) {
      const card = cards[i];
      if (!card || !card.dataset) continue;
      card.dataset.last = card.dataset.lib === lastKey ? 'true' : 'false';
    }
  }

  /**
   * Builds `?lib=<key>` from the live query so every other parameter survives,
   * `?lib=v2&lang=en` included. Falls back to the bare parameter when
   * URLSearchParams is missing.
   */
  function buildSearch(win, libraryKey) {
    const current = win && win.location && typeof win.location.search === 'string' ? win.location.search : '';
    const Params = win && win.URLSearchParams;
    if (typeof Params !== 'function') return '?lib=' + libraryKey;
    try {
      const params = new Params(current);
      params.set('lib', libraryKey);
      return '?' + params.toString();
    } catch (err) {
      return '?lib=' + libraryKey;
    }
  }

  /** Makes a mouse/touch click on a card keep the rest of the query too. */
  function rewriteCardLinks(gate, win) {
    const cards = cardsOf(gate);
    if (!cards) return;
    for (let i = 0; i < cards.length; i += 1) {
      const card = cards[i];
      if (!card || !card.dataset || !VALID_LIBRARIES.includes(card.dataset.lib)) continue;
      if (typeof card.setAttribute !== 'function') continue;
      card.setAttribute('href', buildSearch(win, card.dataset.lib));
    }
  }

  /**
   * Keeps the toolbar and the calculator out of the tab order / pointer reach
   * while the picker covers them. Silently skipped when `inert` is unsupported.
   */
  function setBackgroundInert(doc, inert) {
    if (!doc || typeof doc.querySelectorAll !== 'function') return;
    for (const selector of INERT_SELECTORS) {
      let nodes;
      try {
        nodes = doc.querySelectorAll(selector);
      } catch (err) {
        continue;
      }
      if (!nodes || typeof nodes.length !== 'number') continue;
      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i];
        if (!node || !('inert' in node)) continue;   // unsupported browser: skip
        node.inert = inert;
      }
    }
  }

  function remember(win, libraryKey) {
    try {
      if (win && win.localStorage) win.localStorage.setItem(STORAGE_KEY, libraryKey);
    } catch (err) {
      // Storage blocked (private mode, file://): the choice simply is not kept.
    }
  }

  function recall(win) {
    try {
      const stored = win && win.localStorage ? win.localStorage.getItem(STORAGE_KEY) : null;
      return VALID_LIBRARIES.includes(stored) ? stored : null;
    } catch (err) {
      return null;
    }
  }

  /** First-seen copy of the two arrays, remembered per Presets instance. */
  function originalsFor(presets) {
    let pair = originalsByPresets.get(presets);
    if (!pair) {
      pair = { v1: presets.PROGRAM_LIBRARY, v2: presets.SCHOOL_PRESETS };
      originalsByPresets.set(presets, pair);
    }
    return pair;
  }

  /**
   * Binds exactly one capture keydown listener per window. The handler reads the
   * live gate state: while the picker is open it owns the whole keyboard, and
   * once a version is chosen it gets out of the calculator's way.
   */
  function bindKeyboard(doc, win) {
    if (!win || typeof win.addEventListener !== 'function' || boundWindows.has(win)) return;
    win.addEventListener('keydown', function (event) {
      if (!event) return;
      // Ctrl/Cmd/Alt combinations belong to the browser (tab shortcuts), not us.
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const gate = element(doc, GATE_ID);
      if (!gate || gate.hidden) return;              // gate collapsed: not ours

      if (!Object.prototype.hasOwnProperty.call(KEY_TO_LIBRARY, event.key)) {
        // Any other key must not reach the calculator behind the overlay, but it
        // is never cancelled: Enter/Space on a focused card still activates it.
        if (typeof event.stopPropagation === 'function') event.stopPropagation();
        return;
      }

      if (typeof event.preventDefault === 'function') event.preventDefault();
      if (typeof event.stopPropagation === 'function') event.stopPropagation();
      if (!win.location) return;
      win.location.search = buildSearch(win, KEY_TO_LIBRARY[event.key]);
    }, true);
    boundWindows.add(win);
  }

  /**
   * Applies the version named by `?lib=` to FX50.Presets, or opens the picker.
   * Returns 'v1', 'v2' or null (picker shown).
   */
  function apply(doc, win) {
    const view = win || null;
    const presets = view && view.FX50 && view.FX50.Presets ? view.FX50.Presets : null;
    const key = resolveLibraryKey(view && view.location ? view.location.search : '');

    const gate = element(doc, GATE_ID);
    const chip = element(doc, CHIP_ID);

    if (key && presets) {
      const chosen = originalsFor(presets)[key];
      if (chosen) presets.PROGRAM_LIBRARY = chosen;
      remember(view, key);
      showGate(gate, false);
      setBackgroundInert(doc, false);
      setChip(chip, key);
      markCards(gate, null);
      bindKeyboard(doc, view);
      return key;
    }

    const last = recall(view);
    showGate(gate, true);
    setBackgroundInert(doc, true);
    setChip(chip, null);
    if (gate && gate.dataset) {
      if (last) gate.dataset.last = last;
      else delete gate.dataset.last;
    }
    markCards(gate, last);
    rewriteCardLinks(gate, view);
    bindKeyboard(doc, view);
    return null;
  }

  /** Runs `apply` now, or once the document has finished parsing. */
  function init(doc, win) {
    const view = win || null;
    const target = doc || (view && view.document) || null;
    if (!target) return;
    if (target.readyState === 'loading' && typeof target.addEventListener === 'function') {
      target.addEventListener('DOMContentLoaded', function () {
        apply(target, view);
      }, { once: true });
      return;
    }
    apply(target, view);
  }

  return {
    STORAGE_KEY,
    KEY_TO_LIBRARY,
    resolveLibraryKey,
    apply,
    init
  };
});
