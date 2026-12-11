(function (root, factory) {
  const dependencies = root && root.FX50 || {};
  const api = factory(dependencies);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.FX50 = root.FX50 || {};
    root.FX50.App = api;
    if (root.document) api.start(root.document);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (FX50) {
  'use strict';

  const DEFAULT_KEYMAP = Object.freeze({
    Enter: 'EXE', Backspace: 'DEL', Escape: 'AC', ' ': 'SHIFT', v: 'ALPHA', g: 'Prog',
    a: 'VAR:A', b: 'VAR:B', c: 'VAR:C', d: 'VAR:D', x: 'VAR:X', y: 'VAR:Y', m: 'VAR:M',
    '0': '0', '1': '1', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
    '.': 'dot', ',': 'comma', '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '^': 'pow'
  });
  const MODES = ['COMP', 'CMPLX', 'BASE', 'SD', 'REG'];
  const VARIABLE_NAMES = ['A', 'B', 'C', 'D', 'X', 'Y', 'M', 'Ans'];
  const STAT_NAMES = ['n', 'Σx', 'Σx²', 'x̄', 'σx', 'sx', 'minX', 'maxX', 'Q1', 'Q3', 'Med', 'Σy', 'Σy²', 'Σxy', 'ȳ', 'σy', 'sy', 'minY', 'maxY', 'a', 'b', 'r'];
  const alphaMap = { ln: 'e', neg: 'A', dms: 'B', hyp: 'C', sin: 'D', rparen: 'X', comma: 'Y', 'M+': 'M', ENG: 'i' };

  function mergeKeymap(base, updates) {
    return { ...(base || {}), ...(updates || {}) };
  }

  function parseBatchInputs(text) {
    return String(text == null ? '' : text).split(/[\n,]/).map((part) => part.trim()).filter(Boolean);
  }

  function formatValue(value, engine, state, fraction = false, fractionStyle = 'mixed') {
    if (!engine || typeof engine.formatValue !== 'function') return String(value);
    return engine.formatValue(value, state, fraction, fractionStyle);
  }

  function start(doc) {
    if (!doc || doc.__fx50AppStarted) return null;
    doc.__fx50AppStarted = true;
    const Engine = FX50.MathEngine;
    const Tokens = FX50.Tokens;
    const Interpreter = FX50.Interpreter;
    const Storage = FX50.Storage;
    const Presets = FX50.Presets;
    const Lcd = FX50.Lcd;
    const I18n = FX50.I18n || null;
    if (!Engine || !Tokens || !Interpreter || !Storage || !Presets) return null;

    const tr = (zh) => I18n ? I18n.tr(zh) : zh;
    const tt = (key, params) => I18n ? I18n.t(key, params) : key;
    const byId = (id) => doc.getElementById(id);
    const select = (selector, scope = doc) => [...scope.querySelectorAll(selector)];
    const shell = byId('app-shell');
    const lcdTop = byId('lcd-top');
    const lcdBottom = byId('lcd-bottom');
    const indicatorNodes = select('[data-indicator]');
    const workspace = Storage.loadWorkspace();
    const savedSettings = workspace.settings || {};
    const state = Engine.createState('COMP', 'Deg');
    const model = {
      state,
      buffer: '',
      cursor: 0,
      history: [],
      historyIndex: 0,
      lastResult: null,
      showFraction: true,
      fractionStyle: 'mixed',
      complexDisplay: 'rect',
      shifted: false,
      alpha: false,
      hyp: false,
      pendingRcl: false,
      pendingStore: false,
      pendingMode: false,
      pendingSetup: false,
      pendingProg: false,
      pendingClearMenu: false,
      pendingDrgMenu: false,
      pendingStatMenu: '',
      programInput: false,
      errorLocked: false,
      lastError: null,
      lcdTopText: '',
      lcdBottomText: '',
      entry: false,
      menuPage: 0,
      lcdScroll: 0,
      dispOn: false,
      blink: true,
      runner: null,
      runnerTimer: null,
      activeSlot: 'P1',
      step: 0,
      logPaused: false,
      logRows: [],
      logBreak: true,
      logUndo: null,
      logAutoClear: false,
      waitingForKeymap: null,
      settings: mergeKeymap({ ...Storage.loadWorkspace().settings, keymap: DEFAULT_KEYMAP }, {}),
      keymap: mergeKeymap(DEFAULT_KEYMAP, savedSettings.keymap),
      workspace
    };
    model.settings = { ...savedSettings, keymap: model.keymap };
    model.activeSlot = doc.querySelector('.studio-slot-tab.is-active')?.dataset.slot || 'P1';

    const lcdCanvas = byId('lcd');
    const painter = Lcd && lcdCanvas && typeof lcdCanvas.getContext === 'function' ? new Lcd.LCD(lcdCanvas) : null;
    let drawQueued = false;

    function drawNow() {
      drawQueued = false;
      if (!painter) return;
      try { painter.render(lcdView()); } catch (_) { /* a drawing fault must never block key input */ }
    }

    function scheduleDraw() {
      if (!painter) return;
      if (typeof globalThis.requestAnimationFrame === 'function') {
        if (!drawQueued) { drawQueued = true; globalThis.requestAnimationFrame(drawNow); }
      } else drawNow();
    }

    function setText(node, text) {
      if (node) node.textContent = text == null || text === '' ? '\u00a0' : String(text);
      if (node && node === lcdTop) {
        model.lcdTopText = text == null ? '' : String(text);
        model.entry = false;
        model.menuPage = 0;
        model.lcdScroll = 0;
        scheduleDraw();
      } else if (node && node === lcdBottom) {
        model.lcdBottomText = text == null ? '' : String(text);
        model.lcdScroll = 0;
        scheduleDraw();
      }
    }

    function menuActive() {
      return Boolean(model.pendingMode || model.pendingSetup || model.pendingProg || model.pendingClearMenu ||
        model.pendingDrgMenu || model.pendingStatMenu || model.pendingDigits || model.pendingRcl || model.pendingStore);
    }

    function lcdSafe(text) {
      return String(text == null ? '' : text).replace(/[\u2013\u2014]/g, '-').replace(/\u00a0/g, ' ');
    }

    function indicatorState() {
      const part = model.complexDisplay;
      return {
        shifted: model.shifted, alpha: model.alpha, hyp: model.hyp,
        memory: Number(model.state.vars.M) !== 0, store: model.pendingStore, recall: model.pendingRcl,
        angleUnit: model.state.angleUnit, displayMode: model.state.displayMode, mode: model.state.mode,
        display: model.dispOn, program: model.runner ? model.activeSlot : '',
        complexPart: part === 'polar' ? 'polar' : (part === 'real' || part === 'imag' ? 'real' : '')
      };
    }

    function lcdView() {
      if (!Lcd) return null;
      const view = { indicators: Lcd.indicatorSet(indicatorState()), blinkOn: model.blink, cursor: -1, line1: '', line2: '', exp: '', scrollLeft: false, scrollRight: false };
      if (model.state.mode === 'BASE') view.baseLabel = { Dec: 'd', Hex: 'H', Bin: 'b', Oct: 'o' }[model.state.baseMode] || 'd';
      const top = lcdSafe(model.lcdTopText);
      const bottom = lcdSafe(model.lcdBottomText);
      if (model.errorLocked) {
        Object.assign(view, Lcd.windowLine(top, -1), { left: 'AC:Cancel \u25c0\u25b6:Goto' });
        return view;
      }
      if (menuActive() && !model.entry) {
        const pages = Lcd.paginate(top);
        const page = Math.max(0, Math.min(model.menuPage, pages.length - 1));
        return Object.assign(view, { line1: pages[page], scrollLeft: page > 0, scrollRight: page < pages.length - 1 });
      }
      if (model.entry) {
        const prompt = model.programInput && model.inputPromptVar ? `${model.inputPromptVar}? ` : '';
        Object.assign(view, Lcd.windowLine(lcdSafe(prompt + model.buffer), prompt.length + model.cursor));
        if (!model.buffer) {
          const kept = Lcd.splitResult(bottom);
          Object.assign(view, { line2: kept.line2, exp: kept.exp });
        }
        return view;
      }
      const shown = Lcd.splitResult(bottom);
      if (shown.line1 !== null && shown.line1.length > 0) {
        const text = shown.line1;
        const offset = Math.max(0, Math.min(model.lcdScroll, Math.max(0, text.length - 16)));
        return Object.assign(view, { line1: text.slice(offset, offset + 16), scrollLeft: offset > 0, scrollRight: offset + 16 < text.length });
      }
      const idle = top === '' && !model.runner;
      Object.assign(view, Lcd.windowLine(top, idle ? 0 : -1), { line2: shown.line2, exp: shown.exp });
      return view;
    }

    function turnLcdPage(step) {
      if (!Lcd) return false;
      if (menuActive() && !model.entry) {
        const pages = Lcd.paginate(lcdSafe(model.lcdTopText)).length;
        model.menuPage = Math.max(0, Math.min(pages - 1, model.menuPage + step));
        scheduleDraw();
        return true;
      }
      if (!model.entry) {
        const long = Lcd.splitResult(lcdSafe(model.lcdBottomText)).line1;
        if (long && long.length > 16) {
          model.lcdScroll = Math.max(0, Math.min(long.length - 16, model.lcdScroll + step));
          scheduleDraw();
          return true;
        }
      }
      return false;
    }

    function setIndicator(name, active) {
      const node = indicatorNodes.find((item) => item.dataset.indicator === name);
      if (name === 'Disp') model.dispOn = Boolean(active);
      if (node) {
        node.classList.toggle('is-active', Boolean(active));
        node.dataset.active = active ? 'true' : 'false';
      }
    }

    function displayIndicators() {
      setIndicator('S', model.shifted);
      setIndicator('A', model.alpha);
      setIndicator('M', Number(model.state.vars.M) !== 0);
      setIndicator('D', model.state.angleUnit === 'Deg');
      setIndicator('R', model.state.angleUnit === 'Rad');
      setIndicator('G', model.state.angleUnit === 'Gra');
      setIndicator('FIX', /^Fix/.test(model.state.displayMode));
      setIndicator('SCI', /^Sci/.test(model.state.displayMode));
      for (const mode of MODES) setIndicator(mode, model.state.mode === mode && mode !== 'COMP');
      scheduleDraw();
    }

    function updateWatcher() {
      for (const name of VARIABLE_NAMES) {
        const output = doc.querySelector(`[data-var="${name}"]`);
        if (output) setText(output, formatValue(model.state.vars[name], Engine, model.state));
      }
      const badge = doc.querySelector('.watcher-badge');
      if (badge) setText(badge, model.state.mode);
      const stats = Object.fromEntries(STAT_NAMES.map((name) => [name, '—']));
      if (model.state.mode === 'SD' || model.state.mode === 'REG') {
        const savedAns = model.state.vars.Ans;
        try {
          for (const name of STAT_NAMES) {
            try {
              stats[name] = Engine.evaluateExpression(name, model.state).formatted;
            } catch (_) {
              stats[name] = '—';
            }
          }
        } finally {
          model.state.vars.Ans = savedAns;
        }
      }
      for (const [key, statName] of [['n', 'n'], ['mean', 'x̄'], ['sd', 'σx']]) {
        const node = doc.querySelector(`[data-stat="${key}"]`);
        if (node) setText(node, stats[statName]);
      }
      const row = doc.querySelector('.statistics-row');
      if (row && !row.dataset.expanded) {
        row.dataset.expanded = 'true';
        for (const name of ['minX', 'maxX', 'a', 'b', 'r']) {
          const item = doc.createElement('span');
          item.dataset.statExtra = name;
          item.append(doc.createTextNode(`${name} `));
          const value = doc.createElement('b');
          value.textContent = '—';
          value.dataset.statValue = name;
          item.append(value);
          row.append(item);
        }
      }
      for (const name of ['minX', 'maxX', 'a', 'b', 'r']) {
        const node = doc.querySelector(`[data-stat-value="${name}"]`);
        if (node) setText(node, stats[name]);
      }
      displayIndicators();
    }

    function renderBuffer() {
      const before = model.buffer.slice(0, model.cursor);
      const after = model.buffer.slice(model.cursor);
      const prompt = model.programInput && model.inputPromptVar ? `${model.inputPromptVar}? ` : '';
      const visibleBefore = `${prompt}${before}`.slice(0, 60);
      const visibleAfter = after.slice(0, Math.max(0, 60 - visibleBefore.length - 1));
      if (lcdTop?.replaceChildren) {
        const cursor = doc.createElement('span');
        cursor.className = 'lcd-cursor';
        cursor.setAttribute('aria-hidden', 'true');
        cursor.textContent = '▏';
        lcdTop.replaceChildren(doc.createTextNode(visibleBefore), cursor, doc.createTextNode(visibleAfter));
      } else setText(lcdTop, `${visibleBefore}▏${visibleAfter}`);
      model.lcdTopText = `${prompt}${model.buffer}`;
      model.entry = true;
      model.menuPage = 0;
      displayIndicators();
    }

    function renderResult(value, preferredText) {
      if (preferredText != null) setText(lcdBottom, preferredText);
      else {
        const formatted = formatValue(value, Engine, model.state, model.showFraction, model.fractionStyle);
        setText(lcdBottom, formatted === '0' ? '0.' : formatted);
      }
      updateWatcher();
    }

    function toggleComplexDisplay() {
      const value = model.lastResult?.value;
      if (model.state.mode !== 'CMPLX' || !value || value.kind !== 'complex') return;
      const re = Number(value.re), im = Number(value.im);
      const modes = ['rect', 'polar', 'real', 'imag'];
      model.complexDisplay = modes[(modes.indexOf(model.complexDisplay) + 1) % modes.length];
      let output = model.lastResult.formatted;
      if (model.complexDisplay === 'polar') {
        const radians = Math.atan2(im, re);
        const angle = model.state.angleUnit === 'Deg' ? radians * 180 / Math.PI
          : model.state.angleUnit === 'Gra' ? radians * 200 / Math.PI : radians;
        output = `${formatValue(Math.hypot(re, im), Engine, model.state)}∠${formatValue(angle, Engine, model.state)}`;
      } else if (model.complexDisplay === 'real') output = formatValue(re, Engine, model.state);
      else if (model.complexDisplay === 'imag') output = `${formatValue(im, Engine, model.state)}i`;
      setText(lcdTop, ({ rect: 'Re⇔Im', polar: 'r∠θ', real: 'Re', imag: 'Im' })[model.complexDisplay]);
      setText(lcdBottom, output);
    }

    function setMode(mode) {
      if (!MODES.includes(mode)) return;
      model.state.mode = mode;
      Storage.saveSettings({ mode });
      model.settings.mode = mode;
      model.pendingMode = false;
      model.buffer = '';
      model.cursor = 0;
      setText(lcdTop, `${mode} mode`);
      updateWatcher();
    }

    function setAngle(unit) {
      if (!['Deg', 'Rad', 'Gra'].includes(unit)) return;
      model.state.angleUnit = unit;
      Storage.saveSettings({ angleUnit: unit });
      model.settings.angleUnit = unit;
      model.pendingSetup = false;
      setText(lcdTop, `${unit} mode`);
      updateWatcher();
    }

    function toggleModal(id, open) {
      const modal = byId(id);
      if (!modal) return;
      modal.hidden = !open;
      if (open) modal.querySelector('button, input, textarea, select')?.focus();
    }

    function soundClick() {
      if (!model.settings.soundEnabled) return;
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContext) return;
      try {
        const context = soundClick.context || (soundClick.context = new AudioContext());
        if (context.state === 'suspended') context.resume().catch(() => {});
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'triangle';
        oscillator.frequency.setValueAtTime(1650, context.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(930, context.currentTime + 0.018);
        gain.gain.setValueAtTime(0.0001, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.14, context.currentTime + 0.002);
        gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.045);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start();
        oscillator.stop(context.currentTime + 0.045);
      } catch (_) {
        // Audio is optional; a browser that blocks it must still be fully usable.
      }
    }

    const LOG_LIMIT = 1000;
    const LOG_EMPTY = '按下計算機按鍵，輸入記錄會在此顯示。';
    const HINT_EMPTY = '提示及程式輸入指引會在此顯示。';
    const QUICK_TEST_EMPTY = '測試結果會顯示在此。';
    const REPLAY_LABELS = { REPLAY_UP: '▲', REPLAY_DOWN: '▼', REPLAY_LEFT: '◀', REPLAY_RIGHT: '▶', REPLAY_CENTER: '●' };

    function cloneLogRows() {
      return model.logRows.map((row) => ({ keys: row.keys.map((key) => ({ ...key })) }));
    }

    function saveLogUndo() {
      model.logUndo = cloneLogRows();
    }

    function logAtEnd(node) {
      return !((node.scrollHeight - node.scrollTop - node.clientHeight) >= 24);
    }

    function clearKeyFrames() {
      select('.key.is-recent').forEach((item) => {
        item.classList.remove('is-recent');
        item.classList.remove('key-teaching-active');
        item.removeAttribute('data-step');
      });
    }

    function renderLog() {
      let count = 0;
      for (const row of model.logRows) for (const key of row.keys) key.step = ++count;
      model.step = count;
      const logNode = byId('keystroke-log');
      if (logNode) {
        const follow = logAtEnd(logNode);
        const nodes = model.logRows.map((row, rowIndex) => {
          const line = doc.createElement('div');
          line.className = 'log-line';
          const label = doc.createElement('span');
          label.className = 'log-line-label';
          label.textContent = String(rowIndex + 1).padStart(2, '0');
          const keys = doc.createElement('div');
          keys.className = 'log-line-keys';
          row.keys.forEach((key, keyIndex) => {
            const token = doc.createElement('span');
            token.className = 'log-token';
            token.textContent = key.label;
            token.title = tt('log.step', { step: key.step });
            if (rowIndex === model.logRows.length - 1 && keyIndex === row.keys.length - 1) token.classList.add('is-recent');
            keys.append(token);
          });
          const remove = doc.createElement('button');
          remove.type = 'button';
          remove.className = 'log-line-delete';
          remove.textContent = '×';
          remove.title = tr('只刪除此段紀錄，不改動計算器');
          remove.dataset.row = String(rowIndex);
          remove.setAttribute('aria-label', tt('log.deleteRowAria', { row: rowIndex + 1 }));
          line.append(label, keys, remove);
          return line;
        });
        if (nodes.length) logNode.replaceChildren(...nodes);
        else {
          const empty = doc.createElement('span');
          empty.className = 'log-empty';
          empty.textContent = tr(LOG_EMPTY);
          logNode.replaceChildren(empty);
        }
        if (follow) logNode.scrollTop = logNode.scrollHeight;
        const latest = byId('btn-log-latest');
        if (latest) latest.hidden = logAtEnd(logNode);
      }
      const last = model.logRows.length ? model.logRows[model.logRows.length - 1].keys.at(-1) : null;
      setText(byId('keystroke-last'), last ? tt('log.stepLabel', { step: last.step, label: last.label }) : tr(LOG_EMPTY));
      const deleteLast = byId('btn-log-delete-last');
      if (deleteLast) deleteLast.disabled = !last;
      const undo = byId('btn-log-undo');
      if (undo) undo.disabled = !model.logUndo;
    }

    function recordKey(id, label, len) {
      if (model.logBreak || !model.logRows.length) {
        model.logRows.push({ keys: [] });
        model.logBreak = false;
      }
      model.logRows[model.logRows.length - 1].keys.push({ id, label, step: 0, len });
      if (id === 'EXE') model.logBreak = true;
      let total = model.logRows.reduce((sum, row) => sum + row.keys.length, 0);
      while (total > LOG_LIMIT) {
        const first = model.logRows[0];
        first.keys.shift();
        if (!first.keys.length) model.logRows.shift();
        total--;
      }
    }

    function clearLog(undoable) {
      if (undoable && model.logRows.length) saveLogUndo();
      else if (!undoable) model.logUndo = null;
      model.logRows = [];
      model.logBreak = true;
      clearKeyFrames();
      renderLog();
    }

    function deleteLogRow(index) {
      if (!model.logRows[index]) return;
      saveLogUndo();
      model.logRows.splice(index, 1);
      renderLog();
      setText(byId('keystroke-last'), tr('已刪除該段紀錄；計算器未更改'));
    }

    function logAfterKey(key, button, before) {
      if (model.logAutoClear && key === 'AC' && !before.shifted) {
        clearLog(true);
        setText(byId('keystroke-last'), tt('log.clearedBy', { key }));
        return;
      }
      if (model.logPaused) return;
      const afterLength = model.buffer.length;
      const row = model.logRows[model.logRows.length - 1];
      if (key === 'DEL' && !before.shifted && row && before.cursor === before.length && afterLength < before.length &&
          row.keys.reduce((sum, item) => sum + item.len, 0) === before.length) {
        const target = [...row.keys].reverse().find((item) => item.len > 0);
        if (target) {
          saveLogUndo();
          target.len -= before.length - afterLength;
          if (target.len <= 0) {
            row.keys.splice(row.keys.indexOf(target), 1);
            if (!row.keys.length) model.logRows.pop();
          }
          renderLog();
          return;
        }
      }
      const grew = afterLength - before.length;
      const len = before.cursor === before.length && model.cursor === afterLength && grew > 0 ? grew : 0;
      recordKey(key, keyLabel(button) || REPLAY_LABELS[key] || key, len);
      renderLog();
      if (model.settings.teachingMode && button) {
        clearKeyFrames();
        button.classList.add('is-recent', 'key-teaching-active');
        button.dataset.step = String(model.step);
      }
    }

    function resetAll() {
      abortProgram(true);
      // ON keeps the variable memory (A, B, C, D, X, Y, M, Ans ...) — the
      // teacher asked for a power cycle that resets the machine, not the
      // stored values. Everything else below returns to factory state.
      const keptVars = model.state && model.state.vars ? { ...model.state.vars } : null;
      model.state = Engine.createState('COMP', 'Deg');
      if (keptVars) Object.assign(model.state.vars, keptVars);
      model.buffer = '';
      model.cursor = 0;
      model.history = [];
      model.historyIndex = 0;
      model.lastResult = null;
      model.showFraction = true;
      model.fractionStyle = 'mixed';
      model.complexDisplay = 'rect';
      model.shifted = false;
      model.alpha = false;
      model.hyp = false;
      model.pendingRcl = false;
      model.pendingStore = false;
      model.pendingMode = false;
      model.pendingSetup = false;
      model.pendingProg = false;
      model.pendingClearMenu = false;
      model.pendingDrgMenu = false;
      model.pendingStatMenu = '';
      model.pendingDigits = '';
      model.programInput = false;
      model.inputPromptVar = '';
      model.errorLocked = false;
      model.lastError = null;
      model.entry = false;
      model.menuPage = 0;
      model.lcdScroll = 0;
      model.dispOn = false;
      model.blink = true;
      model.logPaused = false;
      const pause = byId('btn-log-pause');
      pause?.setAttribute('aria-pressed', 'false');
      const pauseText = pause?.querySelector('.btn-text');
      if (pauseText) pauseText.textContent = tr('暫停記錄');
      model.workspace = Storage.saveSettings({ mode: 'COMP', angleUnit: 'Deg' });
      model.settings.mode = 'COMP';
      model.settings.angleUnit = 'Deg';
      setText(lcdTop, '');
      renderResult(0);
      displayIndicators();
      setHintCard('');
      resetQuickTest();
      clearLog(false);
      scheduleDraw();
    }

    function setHintCard(text) {
      const card = byId('teaching-hint-card');
      if (!card) return;
      const icon = doc.createElement('span');
      icon.className = 'hint-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = '✦';
      card.replaceChildren(icon, doc.createTextNode(text || tr(HINT_EMPTY)));
    }

    function showProgramHint() {
      const slot = model.workspace.slots[model.activeSlot];
      setHintCard(slot && slot.hints);
    }

    function resetQuickTest() {
      const input = byId('quick-test-input');
      if (input) input.value = '';
      const output = byId('quick-test-output');
      if (output) {
        output.textContent = tr(QUICK_TEST_EMPTY);
        output.classList.remove('is-valid', 'is-invalid');
      }
    }

    function insertText(text) {
      if (model.errorLocked) return;
      const value = String(text);
      model.buffer = model.buffer.slice(0, model.cursor) + value + model.buffer.slice(model.cursor);
      model.cursor += value.length;
      renderBuffer();
    }

    function deleteAtCursor() {
      if (model.cursor > 0) {
        model.buffer = model.buffer.slice(0, model.cursor - 1) + model.buffer.slice(model.cursor);
        model.cursor -= 1;
      }
      renderBuffer();
    }

    function moveCursor(delta) {
      model.cursor = Math.max(0, Math.min(model.buffer.length, model.cursor + delta));
      renderBuffer();
    }

    function updateCursorHistory(direction) {
      if (!model.history.length) return;
      model.historyIndex = Math.max(0, Math.min(model.history.length, model.historyIndex + direction));
      model.buffer = model.historyIndex === model.history.length ? '' : model.history[model.historyIndex];
      model.cursor = model.buffer.length;
      renderBuffer();
    }

    function clearError() {
      model.errorLocked = false;
      model.lastError = null;
      model.lastResult = null;
      model.buffer = '';
      model.cursor = 0;
      setText(lcdTop, '');
      renderResult(0);
    }

    function showError(error, context = {}) {
      const message = String(error && error.message || error || 'Math ERROR');
      const known = ['Math ERROR', 'Syntax ERROR', 'Go ERROR', 'Stack ERROR'];
      const shown = message.includes('ERROR') ? message : known.find((item) => item === message) || 'Math ERROR';
      const at = Number.isFinite(context.at) ? context.at : (Number.isFinite(error && error.at) ? error.at : null);
      model.errorLocked = true;
      model.lastError = { message: shown, kind: context.kind || 'calc', slot: context.slot || null, at };
      setText(lcdTop, shown);
      setText(lcdBottom, tr('◀ ▶ 返回錯處'));
    }

    function openStudioAtError(info) {
      model.workspace = Storage.loadWorkspace();
      loadSlotIntoEditor(info.slot);
      toggleModal('studio-modal', true);
      const field = byId('studio-code');
      if (!field) return;
      const code = field.value;
      const spot = Tokens.locate(code, Number.isFinite(info.at) ? Math.min(info.at, code.length) : 0);
      if (field.setSelectionRange) field.setSelectionRange(spot.start, spot.end);
      field.focus();
      const lineHeight = parseFloat(globalThis.getComputedStyle ? globalThis.getComputedStyle(field).lineHeight : '') || 20;
      field.scrollTop = Math.max(0, (spot.line - 3) * lineHeight);
      const bytes = spot.byteEnd > spot.byteStart ? `${spot.byteStart}–${spot.byteEnd}` : `${spot.byteStart}`;
      const text = tt('studio.errorNotice', {
        message: info.message,
        slot: info.slot,
        line: spot.line,
        bytes,
        text: code.slice(spot.start, spot.end)
      });
      const notice = byId('studio-error-notice');
      if (notice) { notice.textContent = text; notice.hidden = false; }
      byId('teaching-hint-card')?.replaceChildren(doc.createTextNode(text));
    }

    function recoverFromError() {
      const info = model.lastError;
      if (!model.errorLocked) return;
      if (!info) { clearError(); return; }
      model.errorLocked = false;
      model.lastError = null;
      if (info.kind === 'program' && info.slot) {
        openStudioAtError(info);
        return;
      }
      model.cursor = Number.isFinite(info.at) ? Math.max(0, Math.min(model.buffer.length, info.at)) : model.buffer.length;
      if (model.lastResult) renderResult(model.lastResult.value, model.lastResult.formatted);
      else renderResult(0);
      renderBuffer();
    }

    function recordHistory() {
      const expr = model.buffer.trim();
      if (expr && model.history[model.history.length - 1] !== expr) model.history.push(expr);
      if (model.history.length > 50) model.history.shift();
      model.historyIndex = model.history.length;
    }

    function executeExpression() {
      if (model.pendingMode || model.pendingSetup || model.pendingRcl || model.pendingStore || model.pendingProg || model.pendingClearMenu || model.pendingDrgMenu) {
        handleMenuSelection(model.buffer.trim());
        return;
      }
      if (model.runner) {
        if (model.runner.pendingInput) {
          const input = model.buffer;
          try {
            model.runner.submitInput(input);
            model.buffer = '';
            model.cursor = 0;
            model.programInput = false;
            model.inputPromptVar = null;
            updateWatcher();
            stepProgram();
          } catch (error) {
            showError(error);
          }
          return;
        }
        if (model.runner.displayPaused) {
          model.runner.continueDisplay();
          setIndicator('Disp', false);
          stepProgram();
          return;
        }
        return;
      }
      const expr = model.buffer.trim();
      if (!expr) {
        renderResult(model.state.vars.Ans);
        return;
      }
      try {
        recordHistory();
        const result = Engine.evaluateExpression(expr, model.state);
        model.lastResult = result;
        model.showFraction = false;
        model.fractionStyle = 'mixed';
        model.complexDisplay = 'rect';
        model.buffer = '';
        model.cursor = 0;
        setText(lcdTop, expr);
        renderResult(result.value, result.formatted);
      } catch (error) {
        showError(error, { kind: 'calc', at: Number.isFinite(error && error.at) ? error.at + (model.buffer.length - model.buffer.trimStart().length) : null });
      }
    }

    function runStatEntry() {
      const input = model.buffer.trim();
      if (!input) return;
      try {
        const parts = input.split(',').map((part) => part.trim());
        if (parts.length > 2 || parts.some((part) => !part)) throw new Error('Syntax ERROR');
        const x = Engine.evaluateExpression(parts[0], model.state).value;
        const y = parts[1] ? Engine.evaluateExpression(parts[1], model.state).value : undefined;
        const numeric = (value) => value && value.kind === 'frac' ? value.num / value.den : Number(value);
        Engine.addStatData(model.state, numeric(x), y == null ? undefined : numeric(y));
        const count = model.state.stat.reduce((total, entry) => total + (entry.freq || 1), 0);
        setText(lcdTop, `n=${count}`);
        model.buffer = '';
        model.cursor = 0;
        updateWatcher();
      } catch (error) {
        showError(error);
      }
    }

    function runSlot(slot) {
      if (!['P1', 'P2', 'P3', 'P4'].includes(slot)) return;
      abortProgram(false);
      model.activeSlot = slot;
      model.workspace = Storage.loadWorkspace();
      const program = model.workspace.slots[slot];
      if (!program || !program.code.trim()) {
        setText(lcdTop, `${slot} EMPTY`);
        return;
      }
      try {
        model.state = Engine.createState(program.mode || 'COMP', program.angleUnit || 'Deg');
        model.runner = new Interpreter.ProgramRunner(Interpreter.compileProgram(program.code), model.state);
        model.buffer = '';
        model.cursor = 0;
        model.programInput = false;
        model.errorLocked = false;
        setText(lcdTop, slot);
        setText(lcdBottom, '0');
        showProgramHint();
        updateWatcher();
        stepProgram();
      } catch (error) {
        model.runner = null;
        showError(error, { kind: 'program', slot, at: error && error.at });
      }
    }

    function abortProgram(clear = true) {
      if (model.runner) model.runner.abort();
      model.runner = null;
      model.programInput = false;
      if (model.runnerTimer != null) root.clearTimeout(model.runnerTimer);
      model.runnerTimer = null;
      setIndicator('Disp', false);
      if (clear) clearError();
    }

    function stepProgram() {
      const runner = model.runner;
      if (!runner) return;
      const result = runner.stepUntilPause(300);
      updateWatcher();
      if (result.status === 'YIELD') {
        model.runnerTimer = root.setTimeout(() => stepProgram(), 0);
      } else if (result.status === 'INPUT') {
        model.programInput = true;
        model.inputPromptVar = result.promptVar;
        model.buffer = '';
        model.cursor = 0;
        renderBuffer();
        setText(lcdBottom, '');
      } else if (result.status === 'DISPLAY') {
        model.programInput = false;
        setText(lcdTop, `${model.activeSlot} ◢`);
        setText(lcdBottom, result.displayValue);
        setIndicator('Disp', true);
      } else if (result.status === 'ERROR') {
        model.runner = null;
        showError(result.error, { kind: 'program', slot: model.activeSlot, at: result.at });
      } else if (result.status === 'DONE') {
        model.runner = null;
        model.programInput = false;
        setIndicator('Disp', false);
        setText(lcdTop, `${model.activeSlot} DONE`);
        renderResult(model.state.vars.Ans);
      }
    }

    function handleMenuSelection(value) {
      const selection = String(value).trim();
      if (model.pendingClearMenu) {
        model.pendingClearMenu = false;
        if (selection === '1') Engine.clearMemory(model.state);
        else if (selection === '2' || selection === '3') {
          model.state = Engine.createState('COMP', 'Deg');
          Storage.saveSettings({ mode: 'COMP', angleUnit: 'Deg' });
          model.settings.mode = 'COMP';
          model.settings.angleUnit = 'Deg';
        }
        setText(lcdTop, selection === '1' ? 'Mcl' : selection === '2' ? 'Mode' : selection === '3' ? 'All' : '');
        updateWatcher();
      } else if (model.pendingDrgMenu) {
        model.pendingDrgMenu = false;
        if (selection === '1') setAngle('Deg');
        else if (selection === '2') setAngle('Rad');
        else if (selection === '3') setAngle('Gra');
      } else if (model.pendingMode) {
        if (selection === '1') setMode('COMP');
        else if (selection === '2') setMode('CMPLX');
        else if (selection === '3') setMode('BASE');
        else if (selection === '4') setMode('SD');
        else if (selection === '5') setMode('REG');
        else if (selection === '6') {
          model.pendingMode = false;
          model.pendingProg = true;
          setText(lcdTop, 'PRGM 1:P1 2:P2 3:P3 4:P4');
        }
        model.buffer = '';
        model.cursor = 0;
      } else if (model.pendingSetup) {
        if (selection === '1') setAngle('Deg');
        else if (selection === '2') setAngle('Rad');
        else if (selection === '3') setAngle('Gra');
        else if (['4', '5', '6'].includes(selection)) {
          model.pendingSetup = false;
          model.pendingDigits = selection === '4' ? 'Fix' : selection === '5' ? 'Sci' : 'Norm';
          setText(lcdTop, `${model.pendingDigits} 0–9`);
        } else if (model.pendingDigits && /^[0-9]$/.test(selection)) {
          const command = model.pendingDigits;
          model.pendingDigits = '';
          Engine.evaluateExpression(`${command} ${selection}`, model.state);
          setText(lcdTop, `${command} ${selection}`);
          updateWatcher();
          if (model.lastResult) renderResult(model.lastResult.value);
        }
      } else if (model.pendingDigits && /^[0-9]$/.test(selection)) {
        const command = model.pendingDigits;
        model.pendingDigits = '';
        try {
          Engine.evaluateExpression(`${command} ${selection}`, model.state);
          setText(lcdTop, `${command} ${selection}`);
          updateWatcher();
          if (model.lastResult) renderResult(model.lastResult.value);
        } catch (error) { showError(error); }
      } else if (model.pendingProg && /^[1-4]$/.test(selection)) {
        model.pendingProg = false;
        runSlot(`P${selection}`);
      } else if ((model.pendingRcl || model.pendingStore) && /^[A-DXYM]$/i.test(selection)) {
        const variable = selection.toUpperCase();
        if (model.pendingStore) {
          model.state.vars[variable] = model.state.vars.Ans;
          renderResult(model.state.vars[variable]);
        } else {
          insertText(variable);
        }
        model.pendingRcl = false;
        model.pendingStore = false;
        updateWatcher();
      } else if (model.pendingMode || model.pendingSetup || model.pendingProg) {
        model.pendingMode = model.pendingSetup = model.pendingProg = false;
        setText(lcdTop, '');
      }
      model.buffer = '';
      model.cursor = 0;
      displayIndicators();
    }

    function writeSetting(name, value, options = {}) {
      model.settings[name] = value;
      Storage.saveSettings({ [name]: value }, options);
      if (name === 'keymap') model.keymap = mergeKeymap(DEFAULT_KEYMAP, value);
    }

    function applyModes() {
      const settings = model.settings;
      doc.body.classList.toggle('teaching-mode', Boolean(settings.teachingMode));
      doc.body.classList.toggle('key-teaching-active', Boolean(settings.teachingMode));
      doc.body.classList.toggle('projection-mode', Boolean(settings.projectionMode));
      doc.body.classList.toggle('clean-mode', Boolean(settings.cleanMode));
      if (shell) {
        shell.classList.toggle('projection-mode', Boolean(settings.projectionMode));
        shell.classList.toggle('clean-mode', Boolean(settings.cleanMode));
      }
      const pressed = [
        ['btn-teaching-mode', settings.teachingMode], ['btn-projection', settings.projectionMode],
        ['btn-sound', settings.soundEnabled], ['btn-clean-mode', settings.cleanMode]
      ];
      for (const [id, active] of pressed) byId(id)?.setAttribute('aria-pressed', String(Boolean(active)));
      const pause = byId('btn-log-pause');
      if (pause) pause.setAttribute('aria-pressed', String(model.logPaused));
      const lockButton = byId('btn-lock');
      if (lockButton) lockButton.setAttribute('aria-pressed', String(doc.body.classList.contains('is-locked')));
      displayIndicators();
    }

    function updateLanguageButton() {
      const button = byId('btn-language');
      if (!button) return;
      const english = Boolean(I18n && I18n.current === 'en');
      const label = button.querySelector('.btn-text');
      if (label) label.textContent = english ? '中文' : 'EN';
      button.setAttribute('aria-label', english ? tt('language.switchToChinese') : tt('language.switchToEnglish'));
    }

    function applyLanguage() {
      if (I18n) I18n.applyStatic(doc);
      updateLanguageButton();
      renderLog();
      updateWatcher();
      displayIndicators();
      showProgramHint();
      const presetSelect = byId('studio-preset-select');
      const presetValue = presetSelect ? presetSelect.value : '';
      populatePresets();
      if (presetSelect && presetValue) presetSelect.value = presetValue;
      if (byId('studio-code') && byId('studio-compliance')) {
        try { renderCompliance(); } catch (_) { /* Studio may be partially initialised. */ }
      }
      if (byId('studio-symbol-palette')) {
        try { renderSymbolPalette(); } catch (_) { /* Palette is optional. */ }
      }
      const output = byId('quick-test-output');
      if (output) {
        const text = output.textContent.trim();
        if (!text || text === '測試結果會顯示在此。' || text === 'Test results will appear here.') {
          output.textContent = tr(QUICK_TEST_EMPTY);
        }
      }
    }

    function populatePresets() {
      const selectNode = byId('studio-preset-select');
      if (!selectNode) return;
      selectNode.replaceChildren(new Option(tr('選擇程式範本…'), ''));
      const library = Presets.PROGRAM_LIBRARY || Presets.SCHOOL_PRESETS || [];
      for (const preset of library) {
        const option = new Option(`${preset.id} · ${preset.title}`, preset.id);
        selectNode.append(option);
      }
    }

    function populatePresetLibrary() {
      const list = byId('preset-library-list');
      if (!list) return;
      list.replaceChildren();
      const library = Presets.PROGRAM_LIBRARY || Presets.SCHOOL_PRESETS || [];
      for (const preset of library) {
        const button = doc.createElement('button');
        button.type = 'button';
        button.className = 'preset-library-item';
        button.dataset.presetId = preset.id;
        button.append(doc.createTextNode(`${preset.id} · ${preset.title}`));
        const detail = doc.createElement('span');
        detail.className = 'preset-library-meta';
        detail.textContent = `${preset.mode} · ${preset.bytes || Tokens.countBytes(preset.code)} B`;
        button.append(detail);
        list.append(button);
      }
    }

    function injectPresetIntoSlot(presetId) {
      const library = Presets.PROGRAM_LIBRARY || Presets.SCHOOL_PRESETS || [];
      const preset = library.find((item) => item.id === presetId);
      const slotId = byId('preset-library-slot')?.value || model.activeSlot || 'P1';
      if (!preset || !['P1', 'P2', 'P3', 'P4'].includes(slotId)) return;
      const current = Storage.loadWorkspace().slots[slotId];
      model.workspace = Storage.saveSlot(slotId, {
        title: preset.title, code: preset.code, mode: preset.mode,
        angleUnit: preset.angleUnit, hints: preset.inputGuide || '', notes: current?.notes || ''
      });
      model.activeSlot = slotId;
      const modal = byId('preset-library-modal');
      if (modal) modal.hidden = true;
      loadSlotIntoEditor(slotId);
      setText(lcdTop, `${preset.id} → ${slotId}`);
    }

    function editorValues() {
      return {
        code: byId('studio-code')?.value || '',
        notes: byId('studio-notes')?.value || '',
        hints: byId('studio-hints')?.value || '',
        mode: byId('studio-mode')?.value || 'COMP',
        angleUnit: byId('studio-angle')?.value || 'Deg'
      };
    }

    function studioIssues(code, mode, result) {
      const list = result.issues.filter((issue) => issue.severity === 'fail').map((issue) => ({ ...issue }));
      try {
        Interpreter.compileProgram(code);
      } catch (error) {
        if (error && error.message === 'Syntax ERROR') {
          const spot = Tokens.locate(code, Number.isFinite(error.at) ? error.at : 0);
          list.push({ severity: 'fail', message: 'Syntax ERROR', ...spot });
        }
      }
      return list.sort((a, b) => (a.start < 0 ? Infinity : a.start) - (b.start < 0 ? Infinity : b.start));
    }

    function renderIssues(issues) {
      const node = byId('studio-issues');
      if (!node) return;
      const rows = issues.map((issue) => {
        const row = doc.createElement('button');
        row.type = 'button';
        row.className = 'issue-row';
        if (issue.start >= 0) {
          const bytes = issue.byteEnd > issue.byteStart ? `${issue.byteStart}–${issue.byteEnd}` : `${issue.byteStart}`;
          row.dataset.start = String(issue.start);
          row.dataset.end = String(issue.end);
          row.textContent = tt('studio.issueLine', { line: issue.line, bytes, message: issue.message });
        } else {
          row.className = 'issue-row is-global';
          row.dataset.start = '-1';
          row.dataset.end = '-1';
          row.textContent = issue.message;
        }
        return row;
      });
      node.hidden = rows.length === 0;
      node.replaceChildren(...rows);
    }

    function renderCompliance() {
      const noticeNode = byId('studio-error-notice');
      if (noticeNode) noticeNode.hidden = true;
      const codeNode = byId('studio-code');
      const badge = byId('studio-compliance');
      const counter = byId('studio-byte-counter');
      if (!codeNode) return;
      const code = codeNode.value;
      const mode = byId('studio-mode')?.value || 'COMP';
      const slots = Storage.loadWorkspace().slots;
      const otherBytes = Object.entries(slots).reduce((sum, [name, slot]) => name === model.activeSlot ? sum : sum + Tokens.countBytes(slot.code), 0);
      const bytes = Tokens.countBytes(code);
      const result = Tokens.checkCompliance(code, mode, otherBytes, Boolean(byId('chk-unlock-680')?.checked));
      const issues = studioIssues(code, mode, result);
      const total = bytes + otherBytes;
      const limit = byId('chk-unlock-680')?.checked ? '∞' : '680';
      if (counter) {
        const tail = issues.length
          ? tt('studio.issuesCount', { count: issues.length })
          : tt('studio.bytesLeft', { bytes: Math.max(0, 680 - total) });
        setText(counter, tt('studio.byteCounter', {
          slot: model.activeSlot, bytes, total, limit, tail
        }));
      }
      const gauge = doc.querySelector('.byte-gauge i');
      if (gauge) gauge.style.width = `${Math.min(100, total / 680 * 100)}%`;
      const gutter = doc.querySelector('.line-gutter');
      if (gutter) gutter.textContent = Array.from({ length: Math.max(1, code.split('\n').length) }, (_, i) => i + 1).join('\n');
      renderIssues(issues);
      if (badge) {
        const ok = result.ok && !issues.length;
        badge.classList.toggle('is-valid', ok);
        badge.classList.toggle('is-invalid', !ok);
        const first = issues.length ? issues[0].message : result.warns[0];
        setText(badge, first || tr('符合規格'));
        badge.title = [...result.fails, ...result.warns, ...issues.map((issue) => issue.message)].filter((item, i, all) => all.indexOf(item) === i).join('\n') || tr('程式符合目前容量及模式檢查');
      }
    }
    function loadSlotIntoEditor(slotId) {
      const slot = Storage.loadWorkspace().slots[slotId];
      if (!slot) return;
      model.activeSlot = slotId;
      for (const tab of select('.studio-slot-tab')) {
        const active = tab.dataset.slot === slotId;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      }
      const values = { 'studio-code': slot.code, 'studio-notes': slot.notes, 'studio-hints': slot.hints, 'studio-mode': slot.mode, 'studio-angle': slot.angleUnit };
      for (const [id, value] of Object.entries(values)) if (byId(id)) byId(id).value = value;
      renderCompliance();
      renderSymbolPalette();
      showProgramHint();
    }

    function insertIntoEditor(value) {
      const field = byId('studio-code');
      if (!field) return;
      const start = field.selectionStart ?? field.value.length;
      const end = field.selectionEnd ?? start;
      field.value = field.value.slice(0, start) + value + field.value.slice(end);
      field.setSelectionRange(start + value.length, start + value.length);
      field.focus();
      renderCompliance();
    }

    function renderSymbolPalette() {
      const palette = byId('studio-symbol-palette');
      if (!palette) return;
      const mode = byId('studio-mode')?.value || 'COMP';
      const query = (byId('studio-symbol-search')?.value || '').trim().toLowerCase();
      const symbols = Tokens.symbolsForMode ? Tokens.symbolsForMode(mode) : (Tokens.SYMBOL_PALETTE || []);
      const matches = symbols.filter((item) => !query ||
        `${item.category} ${tr(item.category)} ${item.label} ${item.insert} ${item.desc} ${tr(item.desc)}`.toLowerCase().includes(query));
      setText(byId('studio-symbol-count'), tt('studio.symbolCount', {
        mode, matches: matches.length, total: symbols.length
      }));
      palette.replaceChildren();
      if (!matches.length) {
        const empty = doc.createElement('span');
        empty.className = 'palette-empty';
        empty.textContent = tr('找不到符合的指令或符號。');
        palette.append(empty);
        return;
      }
      let category = '';
      let grid = null;
      for (const item of matches) {
        const translatedCategory = tr(item.category);
        if (translatedCategory !== category) {
          category = translatedCategory;
          const heading = doc.createElement('span');
          heading.className = 'symbol-category';
          heading.textContent = category;
          palette.append(heading);
        }
        const button = doc.createElement('button');
        button.type = 'button';
        button.className = 'symbol-insert';
        button.title = `${item.label} — ${tr(item.desc)}`;
        button.dataset.insert = item.insert;
        button.append(doc.createTextNode(item.label));
        if (item.label !== item.insert) {
          const code = doc.createElement('code');
          code.textContent = item.insert;
          button.append(code);
        }
        palette.append(button);
      }
      void grid;
    }
    function saveSlot(runAfter = false) {
      const values = editorValues();
      const all = Storage.loadWorkspace().slots;
      const otherBytes = Object.entries(all).reduce((sum, [slot, data]) => slot === model.activeSlot ? sum : sum + Tokens.countBytes(data.code), 0);
      const report = Tokens.checkCompliance(values.code, values.mode, otherBytes, Boolean(byId('chk-unlock-680')?.checked));
      const allowOver680 = Boolean(byId('chk-unlock-680')?.checked);
      const total = Tokens.countBytes(values.code) + otherBytes;
      if (!allowOver680 && total > 680) {
        renderCompliance();
        byId('studio-compliance')?.focus();
        return false;
      }
      const saved = Storage.saveSlot(model.activeSlot, {
        title: all[model.activeSlot]?.title || `Program ${model.activeSlot}`,
        ...values
      });
      model.workspace = saved;
      renderCompliance();
      showProgramHint();
      if (runAfter) {
        toggleModal('studio-modal', false);
        runSlot(model.activeSlot);
      }
      return true;
    }

    function exportText() {
      const text = Storage.exportSlotText({ title: `Program ${model.activeSlot}`, ...editorValues() });
      downloadFile(`${model.activeSlot}.txt`, text, 'text/plain;charset=utf-8');
    }

    function exportJson() {
      const data = Storage.loadWorkspace();
      downloadFile('fx50-workspace.json', Storage.exportWorkspaceJson(data), 'application/json;charset=utf-8');
    }

    function downloadFile(name, text, type) {
      if (!root.Blob || !root.URL || !root.URL.createObjectURL) return;
      const url = root.URL.createObjectURL(new Blob([text], { type }));
      const link = doc.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      root.setTimeout(() => root.URL.revokeObjectURL(url), 0);
    }

    function applyPreset() {
      const id = byId('studio-preset-select')?.value;
      const library = Presets.PROGRAM_LIBRARY || Presets.SCHOOL_PRESETS || [];
      const preset = library.find((item) => item.id === id);
      if (!preset) return;
      byId('studio-code').value = preset.code;
      byId('studio-mode').value = preset.mode;
      byId('studio-angle').value = preset.angleUnit;
      byId('studio-hints').value = preset.inputGuide || '';
      renderCompliance();
    }

    function keyElementFor(key) {
      return doc.querySelector(`[data-key="${CSS.escape(key)}"]`);
    }

    function keyLabel(button) {
      return button?.querySelector('.key-main')?.textContent.trim() || button?.dataset.key || '';
    }

    function shiftAction(key) {
      const shifted = {
        'ab/c': 'fraction', sqrt: '³√(', x2: '³', x3: '³√(', inv: '!', pow: 'ˣ√(', log: '10^(', ln: 'e^(', neg: '∠',
        dms: '←', sin: 'sin⁻¹(', cos: 'cos⁻¹(', tan: 'tan⁻¹(', 'M+': 'M-', mul: 'nPr', div: 'nCr',
        lparen: '%', rparen: 'Abs(', comma: ':', add: 'Pol(', sub: 'Rec(', '0': 'Rnd(', dot: 'Ran#', EXP: 'π'
      };
      return shifted[key];
    }

    function alphaAction(button, key) {
      if (Object.hasOwn(alphaMap, key)) {
        const value = alphaMap[key];
        return value === 'i' && model.state.mode !== 'CMPLX' ? null : value;
      }
      const secondary = button?.querySelector('.secondary-alpha')?.textContent.trim();
      if (secondary && /^[A-Z]$/.test(secondary)) return secondary;
      if (key === 'dot') return ':';
      if (key === 'M+') return 'M+';
      return null;
    }

    function handleModeButton() {
      if (model.shifted) {
        model.shifted = false;
        model.pendingSetup = true;
        model.buffer = '';
        model.cursor = 0;
        setText(lcdTop, '1:Deg 2:Rad 3:Gra 4:Fix 5:Sci 6:Norm');
      } else {
        model.pendingMode = true;
        model.buffer = '';
        model.cursor = 0;
        setText(lcdTop, '1:COMP 2:CMPLX 3:BASE 4:SD 5:REG 6:PRGM');
      }
      displayIndicators();
    }

    function pressKey(key, button) {
      if (!key) return;
      soundClick();
      model.blink = true;
      if (key === 'ON' && !model.waitingForKeymap) {
        resetAll();
        scheduleDraw();
        return;
      }
      const before = { length: model.buffer.length, cursor: model.cursor, shifted: model.shifted };
      processKey(key, button);
      logAfterKey(key, button, before);
      scheduleDraw();
    }

    function processKey(key, button) {
      if (model.waitingForKeymap) {
        const mapping = model.waitingForKeymap;
        model.keymap = mergeKeymap(model.keymap, { [mapping]: key });
        model.waitingForKeymap = null;
        writeSetting('keymap', model.keymap);
        renderKeymapLabels();
        return;
      }
      if (model.errorLocked && (key === 'REPLAY_LEFT' || key === 'REPLAY_RIGHT')) { recoverFromError(); return; }
      if (model.errorLocked && key !== 'AC') return;
      if (key === 'SHIFT') {
        model.shifted = !model.shifted;
        model.alpha = false;
        displayIndicators();
        return;
      }
      if (key === 'ALPHA') {
        model.alpha = !model.alpha;
        model.shifted = false;
        model.hyp = false;
        displayIndicators();
        return;
      }
      if (key === 'ON') {
        resetAll();
        return;
      }
      if (key === 'AC') {
        if (model.runner) abortProgram(true);
        else clearError();
        model.pendingMode = model.pendingSetup = model.pendingRcl = model.pendingStore = model.pendingProg = false;
        model.pendingClearMenu = model.pendingDrgMenu = false;
        model.pendingStatMenu = '';
        model.pendingDigits = '';
        model.shifted = model.alpha = model.hyp = false;
        displayIndicators();
        return;
      }
      if (key === 'MODE') { handleModeButton(); return; }
      if (key === 'Prog') {
        if (model.runner && model.shifted) {
          model.shifted = false;
          abortProgram(true);
          return;
        }
        if (model.runner) return;
        model.pendingProg = true;
        model.buffer = '';
        setText(lcdTop, 'PRGM 1:P1 2:P2 3:P3 4:P4');
        displayIndicators();
        model.shifted = false;
        return;
      }
      if (key === '9' && model.shifted) {
        model.shifted = false;
        model.pendingClearMenu = true;
        model.buffer = '';
        model.cursor = 0;
        setText(lcdTop, '1:Mcl  2:Mode  3:All');
        displayIndicators();
        return;
      }
      if ((key === '1' || key === '2') && model.shifted) {
        model.shifted = false;
        model.pendingStatMenu = key === '1' ? 'S-SUM' : 'S-VAR';
        setText(lcdTop, key === '1' ? '1:Σx²  2:Σx  3:n' : '1:x̄  2:σx  3:sx');
        displayIndicators();
        return;
      }
      if (key === 'FMLA') {
        model.shifted = model.alpha = false;
        const note = tr('FMLA 內建公式庫 v1 尚未啟用；請按 Prog 執行 P1–P4');
        setText(lcdTop, 'FMLA N/A');
        byId('teaching-hint-card')?.replaceChildren(doc.createTextNode(note));
        displayIndicators();
        return;
      }
      if (key === 'RCL') {
        model.pendingStore = model.shifted;
        model.pendingRcl = !model.shifted;
        model.shifted = false;
        setText(lcdTop, model.pendingStore ? 'STO → A–M' : 'RCL A–M');
        displayIndicators();
        return;
      }
      if ((key === 'REPLAY_LEFT' || key === 'REPLAY_RIGHT') && turnLcdPage(key === 'REPLAY_LEFT' ? -1 : 1)) return;
      if (key.startsWith('REPLAY_')) {
        if (key === 'REPLAY_LEFT') moveCursor(-1);
        else if (key === 'REPLAY_RIGHT') moveCursor(1);
        else if (key === 'REPLAY_UP') updateCursorHistory(-1);
        else if (key === 'REPLAY_DOWN') updateCursorHistory(1);
        else if (key === 'REPLAY_CENTER') executeExpression();
        return;
      }
      if (key === 'DEL') { deleteAtCursor(); return; }
      if (key === 'EXE' && model.shifted) { toggleComplexDisplay(); model.shifted = false; displayIndicators(); return; }
      if (key === 'EXE') { executeExpression(); model.shifted = model.alpha = model.hyp = false; displayIndicators(); return; }
      if (key === 'Ans') {
        if (model.shifted) {
          model.shifted = false;
          model.pendingDrgMenu = true;
          model.buffer = '';
          model.cursor = 0;
          setText(lcdTop, '1:°  2:ʳ  3:ᵍ');
          displayIndicators();
          return;
        }
        model.hyp = false; insertText('Ans'); displayIndicators(); return;
      }
      if (key === 'M+') {
        if (model.alpha) {
          model.alpha = false;
          insertText('M');
          displayIndicators();
          return;
        }
        if (['SD', 'REG'].includes(model.state.mode)) runStatEntry();
        else {
          const command = model.shifted ? 'M-' : 'M+';
          try { Engine.evaluateExpression(command, model.state); renderResult(model.state.vars.M); }
          catch (error) { showError(error); }
          model.shifted = false;
          updateWatcher();
        }
        return;
      }
      if (key === 'ab/c') {
        if (!model.buffer && model.lastResult?.fractionFormatted) {
          if (model.shifted) model.showFraction = !model.showFraction;
          else if (model.showFraction && model.fractionStyle === 'improper') model.fractionStyle = 'mixed';
          else {
            model.showFraction = true;
            model.fractionStyle = 'improper';
          }
          renderResult(model.lastResult.value);
        } else insertText('┘');
        model.shifted = false;
        displayIndicators();
        return;
      }
      if (/^VAR:/.test(key)) {
        const variable = key.slice(4);
        if (model.pendingStore) {
          model.state.vars[variable] = model.state.vars.Ans;
          model.pendingStore = false;
          renderResult(model.state.vars[variable]);
          updateWatcher();
        } else if (model.pendingRcl) {
          model.pendingRcl = false;
          insertText(variable);
        } else insertText(variable);
        return;
      }

      if (model.pendingRcl || model.pendingStore) {
        const secondary = alphaAction(button, key);
        const variable = /^[A-DXYM]$/i.test(key) ? key.toUpperCase()
          : secondary && /^[A-DXYM]$/.test(secondary) ? secondary : null;
        if (variable) {
          if (model.pendingStore) {
            model.state.vars[variable] = model.state.vars.Ans;
            renderResult(model.state.vars[variable]);
          } else insertText(variable);
          model.pendingRcl = model.pendingStore = false;
          updateWatcher();
        }
        return;
      }

      if (model.pendingProg && /^[1-4]$/.test(key)) { model.pendingProg = false; runSlot(`P${key}`); return; }
      if (model.pendingStatMenu && /^[1-3]$/.test(key)) {
        const values = model.pendingStatMenu === 'S-SUM' ? ['Σx²', 'Σx', 'n'] : ['x̄', 'σx', 'sx'];
        const value = values[Number(key) - 1];
        model.pendingStatMenu = '';
        setText(lcdTop, value);
        insertText(value);
        displayIndicators();
        return;
      }
      if (model.pendingMode || model.pendingSetup || model.pendingDigits || model.pendingClearMenu || model.pendingDrgMenu) {
        if (/^[0-9]$/.test(key)) {
          const selection = key;
          const wasPendingMode = model.pendingMode;
          const wasPendingSetup = model.pendingSetup;
          if (wasPendingMode || wasPendingSetup) {
            model.buffer = selection;
            handleMenuSelection(selection);
          } else handleMenuSelection(selection);
          return;
        }
      }

      if (key === 'hyp') {
        if (model.alpha) {
          model.alpha = false;
          insertText('C');
          displayIndicators();
          return;
        }
        model.hyp = !model.hyp;
        model.shifted = false;
        displayIndicators();
        return;
      }

      if (model.shifted) {
        const action = model.hyp && ['sin', 'cos', 'tan'].includes(key)
          ? `${key}h⁻¹(`
          : shiftAction(key);
        model.shifted = false;
        if (['sin', 'cos', 'tan'].includes(key)) model.hyp = false;
        if (action === 'fraction') {
          if (!model.buffer && model.lastResult?.fractionFormatted) {
            model.showFraction = !model.showFraction;
            renderResult(model.lastResult.value);
          } else insertText('┘');
        } else if (action) insertText(action);
        displayIndicators();
        return;
      }
      if (model.alpha) {
        const value = alphaAction(button, key);
        model.alpha = false;
        if (value) insertText(value);
        displayIndicators();
        return;
      }
      if (key === 'ENG' && model.state.mode === 'CMPLX') {
        insertText('i');
        model.shifted = false;
        displayIndicators();
        return;
      }
      const inserts = {
        mul: '×', div: '÷', add: '+', sub: '−', dot: '.', comma: ',', lparen: '(', rparen: ')',
        sqrt: '√(', x2: '²', x3: '³', inv: '⁻¹', pow: '^(', log: 'log(', ln: 'ln(', neg: '−', dms: '°',
        sin: model.hyp ? 'sinh(' : 'sin(',
        cos: model.hyp ? 'cosh(' : 'cos(',
        tan: model.hyp ? 'tanh(' : 'tan(',
        ENG: 'ᴇ', EXP: 'ᴇ'
      };
      if (['sin', 'cos', 'tan'].includes(key)) model.hyp = false;
      if (Object.hasOwn(inserts, key)) insertText(inserts[key]);
      else if (/^[0-9]$/.test(key)) insertText(key);
      else if (/^[A-DXYM]$/i.test(key)) insertText(key.toUpperCase());
      model.shifted = false;
      displayIndicators();
    }

    function runBatchTest() {
      const output = byId('quick-test-output');
      if (!output) return;
      const workspace = Storage.loadWorkspace();
      const slot = workspace.slots[model.activeSlot];
      const editing = byId('studio-modal') && !byId('studio-modal').hidden;
      const draft = editing ? editorValues() : slot;
      const code = draft?.code || '';
      const mode = draft?.mode || 'COMP';
      const angle = draft?.angleUnit || 'Deg';
      const inputs = parseBatchInputs(byId('quick-test-input')?.value || '');
      const result = Interpreter.runBatch(code, mode, angle, inputs);
      const lines = [`Outputs: ${result.outputs.length ? result.outputs.join(' · ') : '(none)'}`, `finalAns: ${result.finalAns}`];
      if (result.error) lines.push(`Error: ${result.error}`);
      output.textContent = lines.join('\n');
      output.classList.toggle('is-invalid', !result.ok);
      output.classList.toggle('is-valid', result.ok);
    }

    function renderKeymapLabels() {
      for (const keyNode of select('[data-keymap]')) {
        const target = keyNode.dataset.keymap;
        if (target === 'variable' || target === 'number-operator') {
          const actions = target === 'variable'
            ? ['VAR:A', 'VAR:B', 'VAR:C', 'VAR:D', 'VAR:X', 'VAR:Y', 'VAR:M']
            : ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'add', 'sub', 'mul', 'div'];
          keyNode.removeAttribute('data-keymap');
          keyNode.replaceChildren();
          for (const action of actions) {
            const binding = doc.createElement('button');
            binding.type = 'button';
            binding.className = 'keymap-binding';
            binding.dataset.keymap = action;
            const entry = Object.entries(model.keymap).find(([, value]) => value === action);
            const label = action.startsWith('VAR:') ? action.slice(4) : ({ add: '+', sub: '−', mul: '×', div: '÷' }[action] || action);
            binding.textContent = `${label}: ${entry ? entry[0] === ' ' ? 'Space' : entry[0] : '—'}`;
            keyNode.append(binding, doc.createTextNode(' '));
          }
          continue;
        }
        const entries = Object.entries(model.keymap).filter(([, value]) => value === target);
        if (entries.length) keyNode.textContent = entries.map(([key]) => key === ' ' ? 'Space' : key).join(' · ');
      }
    }

    function handleKeyboard(event) {
      if (model.waitingForKeymap) {
        if (event.key === 'Escape') {
          model.waitingForKeymap = null;
          setText(byId('keymap-title'), tr('自訂鍵盤'));
          renderKeymapLabels();
          return;
        }
        event.preventDefault();
        const key = event.key.length === 1 ? event.key : event.key;
        model.keymap = mergeKeymap(model.keymap, { [key]: model.waitingForKeymap });
        model.waitingForKeymap = null;
        writeSetting('keymap', model.keymap);
        renderKeymapLabels();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) && !target.closest('#keymap-modal')) return;
      if (target?.closest('.modal-backdrop')) return;
      if (event.key === 'ArrowLeft') { event.preventDefault(); pressKey('REPLAY_LEFT', keyElementFor('REPLAY_LEFT')); return; }
      if (event.key === 'ArrowRight') { event.preventDefault(); pressKey('REPLAY_RIGHT', keyElementFor('REPLAY_RIGHT')); return; }
      if (event.key === 'ArrowUp') { event.preventDefault(); pressKey('REPLAY_UP', keyElementFor('REPLAY_UP')); return; }
      if (event.key === 'ArrowDown') { event.preventDefault(); pressKey('REPLAY_DOWN', keyElementFor('REPLAY_DOWN')); return; }
      const mapping = model.keymap[event.key] || model.keymap[event.key.toLowerCase()];
      if (!mapping) return;
      event.preventDefault();
      if (mapping.startsWith('VAR:')) pressKey(mapping, keyElementFor(mapping.slice(4)));
      else pressKey(mapping, keyElementFor(mapping));
    }

    function toggleLock() {
      const locked = !doc.body.classList.contains('is-locked');
      doc.body.classList.toggle('is-locked', locked);
      const overlay = byId('lock-overlay');
      if (overlay) overlay.hidden = !locked;
      byId('btn-lock')?.setAttribute('aria-pressed', String(locked));
    }

    function bind() {
      byId('calc-keypad')?.addEventListener('click', (event) => {
        const button = event.target.closest('[data-key]');
        if (!button) return;
        pressKey(button.dataset.key, button);
      });
      doc.addEventListener('keydown', handleKeyboard);
      byId('btn-teaching-mode')?.addEventListener('click', () => { writeSetting('teachingMode', !model.settings.teachingMode); applyModes(); });
      byId('btn-projection')?.addEventListener('click', () => { writeSetting('projectionMode', !model.settings.projectionMode); applyModes(); });
      byId('btn-sound')?.addEventListener('click', () => { writeSetting('soundEnabled', !model.settings.soundEnabled); applyModes(); });
      byId('btn-clean-mode')?.addEventListener('click', () => { writeSetting('cleanMode', !model.settings.cleanMode); applyModes(); });
      byId('btn-language')?.addEventListener('click', () => {
        if (!I18n) return;
        I18n.toggle();
        applyLanguage();
      });
      byId('btn-lock')?.addEventListener('click', toggleLock);
      byId('lock-overlay')?.addEventListener('click', (event) => { if (!event.target.closest('#btn-lock')) { event.preventDefault(); event.stopPropagation(); } });
      byId('btn-keymap')?.addEventListener('click', () => toggleModal('keymap-modal', true));
      byId('btn-keymap-close')?.addEventListener('click', () => toggleModal('keymap-modal', false));
      byId('keymap-modal')?.addEventListener('click', (event) => {
        if (event.target === byId('keymap-modal')) toggleModal('keymap-modal', false);
        const keyNode = event.target.closest('[data-keymap]');
        if (keyNode) {
          model.waitingForKeymap = keyNode.dataset.keymap;
          keyNode.textContent = tr('按下新快捷鍵…');
        }
      });
      byId('btn-keymap-reset')?.addEventListener('click', () => {
        model.keymap = { ...DEFAULT_KEYMAP };
        writeSetting('keymap', model.keymap, { replaceKeymap: true });
        renderKeymapLabels();
      });
      byId('btn-log-pause')?.addEventListener('click', () => {
        model.logPaused = !model.logPaused;
        const pause = byId('btn-log-pause');
        pause?.setAttribute('aria-pressed', String(model.logPaused));
        const text = pause?.querySelector('.btn-text');
        if (text) text.textContent = model.logPaused ? tr('繼續記錄') : tr('暫停記錄');
        if (!model.logPaused) model.logBreak = true;
        setText(byId('keystroke-last'), model.logPaused
          ? tr('記錄已暫停 · 修正計算器後再繼續')
          : tr('已繼續記錄 · 下一鍵開始新段'));
      });
      byId('btn-log-break')?.addEventListener('click', () => {
        if (!model.logRows.length) return;
        model.logBreak = true;
        setText(byId('keystroke-last'), tt('log.breakHint', { n: model.logRows.length + 1 }));
      });
      byId('btn-log-latest')?.addEventListener('click', () => {
        const node = byId('keystroke-log');
        if (node) node.scrollTop = node.scrollHeight;
        const latest = byId('btn-log-latest');
        if (latest) latest.hidden = true;
      });
      byId('keystroke-log')?.addEventListener('scroll', () => {
        const latest = byId('btn-log-latest');
        const node = byId('keystroke-log');
        if (latest && node) latest.hidden = logAtEnd(node);
      });
      byId('keystroke-log')?.addEventListener('click', (event) => {
        const remove = event.target.closest && event.target.closest('.log-line-delete');
        if (remove) deleteLogRow(Number(remove.dataset.row));
      });
      byId('btn-log-delete-last')?.addEventListener('click', () => {
        const row = model.logRows[model.logRows.length - 1];
        if (!row) return;
        saveLogUndo();
        row.keys.pop();
        if (!row.keys.length) model.logRows.pop();
        renderLog();
        setText(byId('keystroke-last'), tr('已刪除末鍵紀錄；實際輸入請用 DEL 修正'));
      });
      byId('btn-log-undo')?.addEventListener('click', () => {
        if (!model.logUndo) return;
        model.logRows = model.logUndo;
        model.logUndo = null;
        const lastRow = model.logRows[model.logRows.length - 1];
        model.logBreak = !lastRow || lastRow.keys.at(-1)?.id === 'EXE';
        renderLog();
        setText(byId('keystroke-last'), tr('已復原紀錄；計算器未更改'));
      });
      byId('btn-log-clear')?.addEventListener('click', () => {
        clearLog(true);
        setText(byId('keystroke-last'), tr('已清除紀錄；可按復原刪除還原'));
      });
      byId('chk-log-autoclear')?.addEventListener('change', (event) => { model.logAutoClear = Boolean(event.target.checked); });
      byId('btn-quick-test')?.addEventListener('click', runBatchTest);
      byId('btn-studio')?.addEventListener('click', () => { model.workspace = Storage.loadWorkspace(); loadSlotIntoEditor(model.activeSlot); toggleModal('studio-modal', true); });
      byId('btn-preset-library')?.addEventListener('click', () => toggleModal('preset-library-modal', true));
      byId('btn-preset-library-close')?.addEventListener('click', () => toggleModal('preset-library-modal', false));
      byId('preset-library-list')?.addEventListener('click', (event) => {
        const button = event.target.closest('[data-preset-id]');
        if (button) injectPresetIntoSlot(button.dataset.presetId);
      });
      byId('preset-library-modal')?.addEventListener('click', (event) => {
        if (event.target === byId('preset-library-modal')) toggleModal('preset-library-modal', false);
      });
      byId('btn-studio-close')?.addEventListener('click', () => toggleModal('studio-modal', false));
      byId('studio-modal')?.addEventListener('click', (event) => { if (event.target === byId('studio-modal')) toggleModal('studio-modal', false); });
      for (const tab of select('.studio-slot-tab')) tab.addEventListener('click', () => loadSlotIntoEditor(tab.dataset.slot));
      for (const id of ['studio-code', 'studio-mode', 'chk-unlock-680']) byId(id)?.addEventListener('input', renderCompliance);
      byId('studio-mode')?.addEventListener('input', renderSymbolPalette);
      byId('studio-mode')?.addEventListener('change', renderSymbolPalette);
      byId('studio-issues')?.addEventListener('click', (event) => {
        const row = event.target.closest && event.target.closest('.issue-row');
        const field = byId('studio-code');
        if (!row || !field) return;
        const start = Number(row.dataset.start);
        if (!(start >= 0)) return;
        field.focus();
        if (field.setSelectionRange) field.setSelectionRange(start, Math.max(start, Number(row.dataset.end)));
      });
      byId('studio-angle')?.addEventListener('change', renderCompliance);
      for (const snippet of select('.snippet-btn')) snippet.addEventListener('click', () => insertIntoEditor(snippet.dataset.insert));
      byId('studio-symbol-search')?.addEventListener('input', renderSymbolPalette);
      byId('studio-symbol-palette')?.addEventListener('click', (event) => {
        const button = event.target.closest('[data-insert]');
        if (button) {
          insertIntoEditor(button.dataset.insert);
          setText(byId('studio-symbol-inserted'), tt('studio.symbolInserted', { text: button.dataset.insert }));
        }
      });
      byId('btn-load-preset')?.addEventListener('click', applyPreset);
      byId('btn-studio-save')?.addEventListener('click', () => saveSlot(false));
      byId('btn-studio-save-run')?.addEventListener('click', () => saveSlot(true));
      byId('btn-studio-undo')?.addEventListener('click', () => {
        const restored = Storage.undoSlot(model.activeSlot);
        if (restored) loadSlotIntoEditor(model.activeSlot);
      });
      byId('btn-export-txt')?.addEventListener('click', exportText);
      byId('btn-export-json')?.addEventListener('click', exportJson);
      byId('btn-import-json')?.addEventListener('click', () => byId('import-file-input')?.click());
      byId('import-file-input')?.addEventListener('change', async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
          model.workspace = Storage.importWorkspaceJson(await file.text());
          model.keymap = mergeKeymap(DEFAULT_KEYMAP, model.workspace.settings.keymap);
          model.settings = { ...model.workspace.settings, keymap: model.keymap };
          if (MODES.includes(model.settings.mode)) model.state.mode = model.settings.mode;
          if (['Deg', 'Rad', 'Gra'].includes(model.settings.angleUnit)) model.state.angleUnit = model.settings.angleUnit;
          loadSlotIntoEditor(model.activeSlot);
          applyModes();
          renderKeymapLabels();
          updateWatcher();
        } catch (error) { setText(byId('studio-compliance'), error.message); }
        event.target.value = '';
      });
      for (const modal of select('.modal-backdrop')) {
        modal.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !model.waitingForKeymap) toggleModal(modal.id, false); });
      }
    }

    model.keymap = mergeKeymap(DEFAULT_KEYMAP, savedSettings.keymap);
    model.settings = { ...savedSettings, keymap: model.keymap };
    if (MODES.includes(savedSettings.mode)) state.mode = savedSettings.mode;
    if (['Deg', 'Rad', 'Gra'].includes(savedSettings.angleUnit)) state.angleUnit = savedSettings.angleUnit;
    populatePresets();
    populatePresetLibrary();
    renderSymbolPalette();
    loadSlotIntoEditor(model.activeSlot);
    bind();
    applyModes();
    renderKeymapLabels();
    renderLog();
    setText(lcdTop, '');
    renderResult(0);
    applyLanguage();

    if (painter && typeof globalThis.requestAnimationFrame === 'function' && typeof globalThis.setInterval === 'function') {
      globalThis.setInterval(() => { model.blink = !model.blink; scheduleDraw(); }, 500);
    }
    scheduleDraw();

    return { model, pressKey, runSlot, runBatchTest, updateWatcher, abortProgram, recoverFromError, deleteLogRow, lcdView, applyLanguage };
  }

  return { DEFAULT_KEYMAP, mergeKeymap, parseBatchInputs, formatValue, start };
});
