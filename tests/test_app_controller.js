const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Tokens = require('../js/tokens.js');
const Engine = require('../js/math_engine.js');
const Interpreter = require('../js/interpreter.js');
require('../js/lcd.js');
const Storage = require('../js/storage.js');
const Presets = require('../js/presets.js');
const I18n = require('../js/i18n.js');
const App = require('../js/app.js');

assert.deepEqual(App.parseBatchInputs('1, -3\n2'), ['1', '-3', '2']);
assert.deepEqual(App.parseBatchInputs(''), []);
assert.deepEqual(App.mergeKeymap({ Enter: 'EXE' }, { Escape: 'AC' }), {
  Enter: 'EXE', Escape: 'AC'
});
assert.equal(App.DEFAULT_KEYMAP.Enter, 'EXE');
assert.equal(App.DEFAULT_KEYMAP.Backspace, 'DEL');
assert.equal(App.DEFAULT_KEYMAP.Escape, 'AC');
assert.equal(App.DEFAULT_KEYMAP[' '], 'SHIFT');

class FakeClassList {
  constructor() { this.values = new Set(); }
  toggle(name, force = !this.values.has(name)) {
    if (force) this.values.add(name);
    else this.values.delete(name);
    return force;
  }
  add(...names) { for (const name of names) this.values.add(name); }
  remove(...names) { for (const name of names) this.values.delete(name); }
  contains(name) { return this.values.has(name); }
}

class FakeElement {
  constructor(id = '') {
    this.id = id;
    this.value = '';
    this.textContent = '';
    this.dataset = {};
    this.style = {};
    this.attributes = {};
    this.classList = new FakeClassList();
    this.listeners = {};
    this.hidden = false;
    this.children = [];
    this.className = '';
  }
  addEventListener(type, listener) { this.listeners[type] = listener; }
  append(...items) { this.children.push(...items); }
  appendChild(item) { this.children.push(item); return item; }
  replaceChildren(...items) { this.children = items; this.textContent = items.map((item) => item.textContent || '').join(''); }
  querySelector() { return null; }
  closest(selector) { return selector === '[data-preset-id]' && this.dataset.presetId ? this : null; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  removeAttribute(name) { delete this.attributes[name]; }
  dispatch(type, event = {}) {
    const listener = this.listeners[type];
    if (listener) listener({ target: this, preventDefault() {}, stopPropagation() {}, ...event });
  }
  focus() {}
}

async function testControllerRegressions() {
  // P10 (Logarithmic Transformation) is the current source program with an omitted IfEnd.
  const p10 = Presets.SCHOOL_PRESETS.find((preset) => preset.id === 'P10');
  Storage.saveSlot('P1', {
    title: 'Watcher regression', mode: 'COMP', angleUnit: 'Deg',
    code: '?→A:A+1◢Ans×2◢', notes: '', hints: ''
  });
  Storage.saveSlot('P3', {
    title: p10.title, mode: p10.mode, angleUnit: p10.angleUnit,
    code: p10.code, notes: '', hints: ''
  });
  Storage.saveSettings({ keymap: { F1: 'AC' } });

  const elements = new Map([
    'lcd-top', 'lcd-bottom', 'studio-code', 'studio-notes', 'studio-hints',
    'studio-mode', 'studio-angle', 'studio-compliance', 'studio-byte-counter',
    'chk-unlock-680', 'btn-studio-save', 'btn-studio-save-run', 'import-file-input'
  ].map((id) => [id, new FakeElement(id)]));
  const activeTab = new FakeElement();
  activeTab.dataset.slot = 'P3';
  const doc = {
    body: { classList: new FakeClassList() },
    getElementById(id) { return elements.get(id) || null; },
    querySelector(selector) { return selector === '.studio-slot-tab.is-active' ? activeTab : null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    createElement() { return new FakeElement(); },
    createTextNode(text) { return { textContent: String(text) }; }
  };
  const app = App.start(doc);
  assert.ok(app);

  elements.get('btn-studio-save').dispatch('click');
  assert.equal(Storage.loadWorkspace().slots.P3.code, p10.code,
    'valid preset code with an omitted IfEnd should remain saveable');
  assert.match(elements.get('studio-compliance').textContent, /Unclosed construct/,
    'compliance issues should still be reported without blocking save');
  elements.get('btn-studio-save-run').dispatch('click');
  assert.equal(app.model.runner.pendingInput, 'A', 'valid preset code with an omitted IfEnd should remain runnable');

  app.runSlot('P1');
  assert.equal(elements.get('lcd-top').textContent, 'A? ▏');
  app.pressKey('4');
  assert.equal(elements.get('lcd-top').textContent, 'A? 4▏', 'the input prompt should remain visible while typing');
  app.pressKey('EXE');
  assert.equal(app.model.runner.displayPaused, true);
  assert.equal(app.model.runner.stepUntilPause().displayValue, '5');
  assert.equal(app.model.state.vars.Ans, 5);
  app.updateWatcher();
  assert.equal(app.model.state.vars.Ans, 5, 'watcher updates must preserve Ans between program steps');
  app.pressKey('EXE');
  assert.equal(app.model.runner.stepUntilPause().displayValue, '10');
  assert.equal(app.model.state.vars.Ans, 10);

  const varsBeforeStats = { ...app.model.state.vars };
  const evaluateExpression = Engine.evaluateExpression;
  let statReads = 0;
  try {
    Engine.evaluateExpression = (...args) => {
      statReads += 1;
      return evaluateExpression(...args);
    };
    app.model.state.mode = 'COMP';
    app.updateWatcher();
    assert.equal(statReads, 0, 'non-stat modes should not evaluate stat summaries');
    app.model.state.mode = 'SD';
    app.updateWatcher();
    assert.equal(statReads, 22, 'SD mode should read all stat summaries');
    assert.deepEqual(app.model.state.vars, varsBeforeStats, 'stat watcher reads must not mutate variables or Ans');
  } finally {
    Engine.evaluateExpression = evaluateExpression;
    app.model.state.mode = 'COMP';
  }

  app.pressKey('SHIFT');
  app.pressKey('Ans');
  assert.equal(app.model.shifted, false, 'Ans should consume the shifted state');

  app.pressKey('AC');
  app.pressKey('hyp');
  app.pressKey('sin');
  assert.equal(app.model.buffer, 'sinh(');
  app.pressKey('AC');
  app.pressKey('hyp');
  app.pressKey('SHIFT');
  app.pressKey('cos');
  assert.equal(app.model.buffer, 'cosh⁻¹(');

  app.pressKey('AC');
  app.pressKey('ALPHA');
  app.pressKey('rparen');
  assert.equal(app.model.buffer, 'X');
  app.pressKey('AC');
  app.pressKey('ALPHA');
  app.pressKey('comma');
  assert.equal(app.model.buffer, 'Y');
  app.pressKey('AC');
  app.model.state.mode = 'CMPLX';
  app.pressKey('ALPHA');
  app.pressKey('ENG');
  assert.equal(app.model.buffer, 'i');

  const imported = Storage.loadWorkspace();
  imported.settings.soundEnabled = true;
  imported.settings.projectionMode = true;
  imported.settings.keymap = { F2: 'EXE' };
  const importInput = elements.get('import-file-input');
  await importInput.listeners.change({
    target: { files: [{ text: async () => Storage.exportWorkspaceJson(imported) }], value: 'backup.json' }
  });
  assert.equal(app.model.settings.soundEnabled, true, 'imported settings should be applied to the controller');
  assert.equal(doc.body.classList.contains('projection-mode'), true, 'imported UI settings should be reapplied');
  assert.equal(app.model.keymap.F2, 'EXE');
  assert.equal(app.model.keymap.F1, undefined, 'import should replace stale custom key bindings');
}

function makeInteractionApp(extraIds = []) {
  Storage.saveSettings({ soundEnabled: false, keymap: App.DEFAULT_KEYMAP });
  const ids = [
    'lcd-top', 'lcd-bottom', 'calc-keypad', 'btn-preset-library',
    'preset-library-modal', 'preset-library-slot', 'preset-library-list', ...extraIds
  ];
  const elements = new Map(ids.map((id) => [id, new FakeElement(id)]));
  elements.get('preset-library-slot').value = 'P1';
  const doc = {
    body: { classList: new FakeClassList() },
    __fx50AppStarted: false,
    getElementById(id) { return elements.get(id) || null; },
    querySelector(selector) { return selector === '.studio-slot-tab.is-active' ? null : null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    createElement() { return new FakeElement(); },
    createTextNode(text) { return { textContent: String(text) }; }
  };
  return { app: App.start(doc), doc, elements };
}

function testFx50FaceplateAndShiftAlphaShortcuts() {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  for (const id of ['btn-teaching-mode', 'btn-keymap', 'btn-projection', 'btn-sound', 'btn-clean-mode', 'btn-lock', 'btn-studio', 'btn-preset-library']) {
    assert.match(html, new RegExp(`id="${id}"`), `toolbar keeps #${id}`);
  }
  assert.match(html, /程式庫\s*·\s*一鍵注入/);
  assert.match(html, /data-insert="ʳ"/, 'Program Studio offers a one-click radian-mark insert');
  assert.doesNotMatch(html, /香港版|按鍵區|KEYPAD|POWERED FOR LEARNING|Natural Display|15-digit 2-line LCD/);
  assert.match(html, /class="function-grid"[^>]*aria-label="科學函數按鍵"/);
  assert.match(html, /class="function-top-grid"/);
  assert.match(html, /class="number-grid"/);
  const keysIn = (className) => {
    const block = html.match(new RegExp(`<div class="${className}"[^>]*>([\\s\\S]*?)<\\/div>`));
    assert.ok(block, `${className} exists`);
    return [...block[1].matchAll(/data-key="([^"]+)"/g)].map((match) => match[1]);
  };
  assert.deepEqual(keysIn('function-top-grid'), ['Prog', 'FMLA', 'inv', 'x3']);
  assert.deepEqual(keysIn('function-grid'), ['ab/c', 'sqrt', 'x2', 'pow', 'log', 'ln', 'neg', 'dms', 'hyp', 'sin', 'cos', 'tan', 'RCL', 'ENG', 'lparen', 'rparen', 'comma', 'M+']);
  assert.deepEqual(keysIn('number-grid'), ['7', '8', '9', 'DEL', 'AC', '4', '5', '6', 'mul', 'div', '1', '2', '3', 'add', 'sub', '0', 'dot', 'EXP', 'Ans', 'EXE']);
  assert.match(html, /id="lcd-indicators"[^]*?data-indicator="S"[^]*?data-indicator="Disp"/);
  const keyMarkup = (key) => html.match(new RegExp(`<button\\b[^>]*data-key="${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>[\\s\\S]*?<\\/button>`))?.[0] || '';
  for (const [key, labels] of Object.entries({
    inv: ['x!', 'LOGIC', 'x⁻¹'], x3: ['³√', 'x³'], ab: ['d/c'], x2: ['DEC'], pow: ['ˣ√', 'HEX'],
    log: ['10ˣ', 'BIN'], ln: ['eˣ', 'OCT', '>e<'], neg: ['∠', '>A<'], dms: ['←', '>B<'],
    hyp: ['>C<'], sin: ['sin⁻¹', '>D<'], cos: ['cos⁻¹', '>E<'], tan: ['tan⁻¹', '>F<'],
    RCL: ['STO'], ENG: ['←', '>i<'], lparen: ['%', 'arg'], rparen: ['Abs', '>X<'], comma: [':', '>Y<', 'Conjg'],
    'M+': ['M−', '>M<', 'DT / CL'], 1: ['S-SUM'], 2: ['S-VAR'], 3: ['P-CMD'], add: ['Pol', '►r∠θ'], sub: ['Rec', '►a+bi'],
    0: ['Rnd'], dot: ['Ran#'], EXP: ['π'], Ans: ['DRG►'], EXE: ['Re⇔Im']
  })) {
    const markup = key === 'ab' ? keyMarkup('ab/c') : keyMarkup(key);
    for (const label of labels) assert.ok(markup.includes(label), `data-key ${key} secondary/main label ${label}`);
  }
  assert.match(html, /id="lcd-top"[^>]*class="[^"]*lcd-input/);
  assert.match(html, /id="lcd-bottom"[^>]*class="[^"]*lcd-result/);
  for (const key of ['inv', 'x3', 'ab/c', 'sqrt', 'x2', 'pow', 'log', 'ln', 'neg', 'dms', 'hyp', 'sin', 'cos', 'tan', 'RCL', 'ENG', 'lparen', 'rparen', 'comma', 'M+', '7', '9', 'DEL', 'AC', 'mul', 'div', '1', 'add', 'sub', '0', 'dot', 'EXP', 'Ans', 'EXE']) {
    assert.match(html, new RegExp(`data-key="${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`), `faceplate has ${key} key`);
  }

  const { app, elements } = makeInteractionApp();
  app.pressKey('inv');
  assert.equal(app.model.buffer, '⁻¹');
  app.pressKey('AC');
  app.pressKey('SHIFT'); app.pressKey('inv');
  assert.equal(app.model.buffer, '!');
  app.pressKey('AC'); app.pressKey('x3');
  assert.equal(app.model.buffer, '³');
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('x3');
  assert.equal(app.model.buffer, '³√(');

  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('0');
  assert.equal(app.model.buffer, 'Rnd(');
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('dot');
  assert.equal(app.model.buffer, 'Ran#');
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('lparen');
  assert.equal(app.model.buffer, '%');
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('rparen');
  assert.equal(app.model.buffer, 'Abs(');
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('comma');
  assert.equal(app.model.buffer, ':');
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('add');
  assert.equal(app.model.buffer, 'Pol(');
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('sub');
  assert.equal(app.model.buffer, 'Rec(');
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('EXP');
  assert.equal(app.model.buffer, 'π');

  app.model.state.vars.A = 27;
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('9');
  assert.match(elements.get('lcd-top').textContent, /1:Mcl.*2:Mode.*3:All/);
  app.pressKey('1');
  assert.equal(app.model.state.vars.A, 0, 'CLR > Mcl clears calculator memory');
  app.model.state.mode = 'SD';
  app.model.state.vars.B = 12;
  app.pressKey('SHIFT'); app.pressKey('9'); app.pressKey('2');
  assert.equal(app.model.state.mode, 'COMP', 'CLR > Mode returns to COMP');
  app.model.state.vars.B = 12;
  app.pressKey('SHIFT'); app.pressKey('9'); app.pressKey('3');
  assert.equal(app.model.state.vars.B, 0, 'CLR > All clears variables');

  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('Ans');
  assert.match(elements.get('lcd-top').textContent, /1:°\s+2:ʳ\s+3:ᵍ/);
  app.pressKey('2');
  assert.equal(app.model.state.angleUnit, 'Rad');
  app.pressKey('SHIFT'); app.pressKey('1');
  assert.match(elements.get('lcd-top').textContent, /Σx².*Σx.*n/);
  app.pressKey('1');
  assert.equal(app.model.buffer, 'Σx²');
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('2');
  assert.match(elements.get('lcd-top').textContent, /x̄.*σx.*sx/);
  app.pressKey('2');
  assert.equal(app.model.buffer, 'σx');
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('1'); app.pressKey('2');
  assert.equal(app.model.buffer, 'Σx');
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('1'); app.pressKey('3');
  assert.equal(app.model.buffer, 'n');
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('2'); app.pressKey('1');
  assert.equal(app.model.buffer, 'x̄');
  app.pressKey('AC'); app.pressKey('SHIFT'); app.pressKey('2'); app.pressKey('3');
  assert.equal(app.model.buffer, 'sx');

  app.model.state.mode = 'CMPLX';
  app.model.lastResult = { value: { kind: 'complex', re: 3, im: 4 }, formatted: '3+4i' };
  app.pressKey('SHIFT'); app.pressKey('EXE');
  assert.equal(elements.get('lcd-top').textContent, 'r∠θ');
  assert.match(elements.get('lcd-bottom').textContent, /^5∠/);
  app.pressKey('SHIFT'); app.pressKey('EXE');
  assert.equal(elements.get('lcd-top').textContent, 'Re');
  app.model.state.mode = 'COMP';

  app.runSlot('P1');
  assert.ok(app.model.runner, 'a program can be running before SHIFT+Prog');
  app.pressKey('SHIFT'); app.pressKey('Prog');
  assert.equal(app.model.runner, null, 'SHIFT+Prog aborts the active program');

  const alphaCases = [['ln', 'e'], ['neg', 'A'], ['dms', 'B'], ['hyp', 'C'], ['sin', 'D'], ['rparen', 'X'], ['comma', 'Y'], ['M+', 'M']];
  for (const [key, expected] of alphaCases) {
    app.pressKey('AC'); app.pressKey('ALPHA'); app.pressKey(key);
    assert.equal(app.model.buffer, expected, `ALPHA+${key} inserts ${expected}`);
  }
}

function testFractionKeyShowsImproperFraction() {
  const { app, elements } = makeInteractionApp();
  const bottom = () => elements.get('lcd-bottom').textContent;
  app.pressKey('7');
  app.pressKey('ab/c');
  app.pressKey('3');
  assert.equal(app.model.buffer, '7┘3');
  app.pressKey('EXE');
  assert.equal(app.model.showFraction, false, 'a fresh result starts in decimal view');
  const decimal = bottom();
  app.pressKey('ab/c');
  assert.equal(bottom(), '7┘3', 'a b/c shows the improper fraction first');
  app.pressKey('ab/c');
  assert.equal(bottom(), '2┘1┘3', 'the next press shows the mixed number');
  app.pressKey('ab/c');
  assert.equal(bottom(), '7┘3', 'then back to the improper fraction');
  app.pressKey('SHIFT');
  app.pressKey('ab/c');
  assert.equal(bottom(), decimal, 'SHIFT+a b/c (d/c) toggles back to the decimal');
  app.pressKey('SHIFT');
  app.pressKey('ab/c');
  assert.equal(bottom(), '7┘3', 'd/c returns to the last fraction form');
  app.pressKey('AC');
  app.pressKey('ab/c');
  assert.equal(app.model.buffer, '┘', 'with no result the key still inserts a fraction bar');
}

function testKeySoundAudio() {
  const record = { contexts: 0, oscillators: [], gains: [], resumes: 0 };
  class FakeGainParam {
    constructor() { this.values = []; this.times = []; }
    setValueAtTime(value, time) { this.values.push(value); this.times.push(time); }
    exponentialRampToValueAtTime(value, time) { this.values.push(value); this.times.push(time); }
  }
  class FakeAudioContext {
    constructor() {
      record.contexts += 1;
      this.currentTime = 10;
      this.state = 'suspended';
      this.destination = { id: 'destination' };
      record.lastContext = this;
    }
    resume() { record.resumes += 1; this.state = 'running'; return Promise.resolve(); }
    createOscillator() {
      const oscillator = {
        type: '', frequency: new FakeGainParam(), connected: null,
        connect(node) { this.connected = node; return node; },
        start() { this.started = true; },
        stop(time) { this.stoppedAt = time; }
      };
      record.oscillators.push(oscillator);
      return oscillator;
    }
    createGain() {
      const gain = {
        gain: new FakeGainParam(), connected: null,
        connect(node) { this.connected = node; return node; }
      };
      record.gains.push(gain);
      return gain;
    }
  }

  const originalAudioContext = globalThis.AudioContext;
  try {
    globalThis.AudioContext = FakeAudioContext;

    const silent = makeInteractionApp();
    silent.app.model.settings.soundEnabled = false;
    silent.app.pressKey('7');
    assert.equal(record.contexts, 0, 'disabled sound must not create an AudioContext');
    assert.equal(record.oscillators.length, 0, 'disabled sound must not create audio nodes');

    const audible = makeInteractionApp();
    audible.app.model.settings.soundEnabled = true;
    audible.app.pressKey('7');
    assert.equal(record.contexts, 1, 'enabled sound creates one AudioContext');
    assert.equal(record.resumes, 1, 'a suspended context is resumed');
    assert.equal(record.oscillators.length, 1, 'one keypress creates one oscillator');
    const oscillator = record.oscillators[0];
    const gain = record.gains[0];
    assert.equal(oscillator.type, 'triangle');
    assert.equal(oscillator.connected, gain, 'oscillator connects through the gain node');
    assert.equal(gain.connected, record.lastContext.destination, 'gain connects to the destination');
    assert.ok(gain.gain.values.includes(0.14), `envelope peak should be 0.14, got ${gain.gain.values.join(', ')}`);
    assert.ok(Math.abs(oscillator.stoppedAt - 10.045) < 1e-9, `oscillator should stop at +45 ms, got ${oscillator.stoppedAt}`);
    assert.ok(
      gain.gain.times.some((time) => Math.abs(time - 10.045) < 1e-9),
      `final gain ramp should end at +45 ms, got ${gain.gain.times.join(', ')}`
    );

    const unavailable = makeInteractionApp();
    unavailable.app.model.settings.soundEnabled = true;
    delete globalThis.AudioContext;
    unavailable.app.pressKey('7');
    assert.equal(unavailable.app.model.buffer, '7', 'keypress still works without Web Audio');
  } finally {
    if (originalAudioContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = originalAudioContext;
  }
}

function testPresetLibraryOneClickInjection() {
  const { app, elements } = makeInteractionApp();
  elements.get('preset-library-modal').hidden = true;
  const trigger = elements.get('btn-preset-library');
  trigger.dispatch('click');
  assert.equal(elements.get('preset-library-modal').hidden, false, 'library button opens the preset chooser');
  const list = elements.get('preset-library-list');
  const library = Presets.PROGRAM_LIBRARY || Presets.SCHOOL_PRESETS;
  assert.equal(list.children.length, library.length, 'all 15 library programs are offered');
  elements.get('preset-library-slot').value = 'P2';
  const target = list.children.find((item) => item.dataset.presetId === library[0].id);
  assert.ok(target, 'preset is available as a one-click action');
  list.dispatch('click', { target });
  assert.equal(Storage.loadWorkspace().slots.P2.code, library[0].code,
    'choosing a preset injects it directly into the selected P1–P4 slot');
  assert.equal(elements.get('preset-library-modal').hidden, true, 'library closes after injection');
  assert.equal(app.model.activeSlot, 'P2');
}

function testProgramLibraryCatalog() {
  const library = Presets.PROGRAM_LIBRARY;
  if (!library) return; // V1 keeps the legacy school preset library.
  assert.ok(Array.isArray(library), 'PROGRAM_LIBRARY is available');
  assert.equal(library.length, 15, 'the top-level Programs folder has 15 programs');
  assert.deepEqual(library.map((item) => item.id),
    ['P1', 'P2', 'P2.1', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10', 'P11', 'P12', 'P13', 'P14']);
  for (const item of library) {
    assert.ok(item.title && item.code && item.inputGuide, `${item.id} has a title, code and guide`);
    assert.equal(item.bytes, Tokens.countBytes(item.code), `${item.id} byte count matches its code`);
    assert.ok(['COMP', 'CMPLX', 'SD'].includes(item.mode), `${item.id} has a supported mode`);
    assert.equal(item.angleUnit, 'Deg');
  }
}

function testProgramLibraryP5CircleLine() {
  if (!Presets.PROGRAM_LIBRARY) return;
  const program = Presets.PROGRAM_LIBRARY.find((item) => item.id === 'P5');
  assert.ok(program, 'P5 is in the V2 program library');
  assert.equal(program.bytes, 266, 'P5 uses the updated Circle-Line code');
  const result = Interpreter.runBatch(program.code, program.mode, program.angleUnit,
    ['-4', '6', '-12', '1', '2', '6']);
  assert.equal(result.ok, true, 'P5 runs the worked example without an error');
  assert.deepEqual(result.outputs, ['2', '-3', '5', '6', '0', '2', '2']);
  assert.equal(Number(result.finalAns), 2);
}

function testLegacySchoolPresetFallback() {
  const saved = Presets.PROGRAM_LIBRARY;
  try {
    Presets.PROGRAM_LIBRARY = undefined;
    const { app, elements } = makeInteractionApp();
    elements.get('btn-preset-library').dispatch('click');
    const list = elements.get('preset-library-list');
    assert.equal(list.children.length, Presets.SCHOOL_PRESETS.length,
      'V1 falls back to the legacy school presets');
    const target = list.children[0];
    assert.equal(target.dataset.presetId, Presets.SCHOOL_PRESETS[0].id);
    elements.get('preset-library-slot').value = 'P1';
    list.dispatch('click', { target });
    assert.equal(Storage.loadWorkspace().slots.P1.code, Presets.SCHOOL_PRESETS[0].code,
      'the fallback injects the legacy program');
  } finally {
    Presets.PROGRAM_LIBRARY = saved;
  }
}

function testComplexModeInsertsIWithEngKey() {
  const { app } = makeInteractionApp();
  app.model.state.mode = 'CMPLX';
  app.pressKey('ENG');
  assert.equal(app.model.buffer, 'i', 'ENG alone inserts i in CMPLX mode');
  app.pressKey('AC');
  app.pressKey('ALPHA');
  app.pressKey('ENG');
  assert.equal(app.model.buffer, 'i', 'ALPHA + ENG still inserts i in CMPLX mode');
  app.pressKey('AC');
  app.model.state.mode = 'COMP';
  app.pressKey('ENG');
  assert.equal(app.model.buffer, 'ᴇ', 'ENG alone still inserts the EXP token in COMP mode');
}

function testLanguageToggle() {
  Storage.saveSlot('P1', { title: '', mode: 'COMP', angleUnit: 'Deg', code: '', notes: '', hints: '' });
  const ids = ['keystroke-log', 'keystroke-last', 'teaching-hint-card', 'quick-test-output', 'btn-language'];
  const { app, elements } = makeInteractionApp(ids);
  I18n.setLanguage('zh', { updateUrl: false });
  app.applyLanguage();
  assert.equal(elements.get('keystroke-last').textContent, '按下計算機按鍵，輸入記錄會在此顯示。');
  assert.equal(elements.get('btn-language').attributes['aria-label'], '切換至英文');

  I18n.setLanguage('en', { updateUrl: false });
  app.applyLanguage();
  assert.equal(I18n.current, 'en');
  assert.equal(elements.get('keystroke-last').textContent, 'Press a calculator key; the input log will appear here.');
  assert.match(elements.get('teaching-hint-card').textContent, /Hints and program input guidance/);
  assert.equal(elements.get('btn-language').attributes['aria-label'], 'Switch to Chinese');
  assert.equal(elements.get('quick-test-output').textContent, 'Test results will appear here.');

  I18n.setLanguage('zh', { updateUrl: false });
  app.applyLanguage();
  assert.equal(elements.get('keystroke-last').textContent, '按下計算機按鍵，輸入記錄會在此顯示。');
  assert.equal(elements.get('btn-language').attributes['aria-label'], '切換至英文');
}

function testErrorReplayReturnsToTheFailure() {
  const studioIds = ['studio-modal', 'studio-code', 'studio-mode', 'studio-angle', 'studio-notes', 'studio-hints',
    'studio-error-notice', 'studio-compliance', 'studio-byte-counter', 'teaching-hint-card'];
  const open = () => {
    const made = makeInteractionApp(studioIds);
    const code = made.elements.get('studio-code');
    code.setSelectionRange = function setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; };
    made.elements.get('studio-modal').hidden = true;
    return made;
  };

  // A program that fails to compile returns to the failing statement in Program Studio.
  Storage.saveSlot('P1', { title: 'Broken', mode: 'COMP', angleUnit: 'Deg', code: '?→A:?→', notes: '', hints: '' });
  let { app, elements } = open();
  app.runSlot('P1');
  assert.equal(app.model.errorLocked, true);
  assert.equal(app.model.lastError.kind, 'program');
  assert.equal(app.model.lastError.slot, 'P1');
  assert.equal(app.model.lastError.at, 4);
  assert.match(elements.get('lcd-bottom').textContent, /◀ ▶/, 'the LCD tells the user how to return');
  app.pressKey('7');
  assert.equal(app.model.errorLocked, true, 'other keys stay locked');
  app.pressKey('REPLAY_RIGHT');
  assert.equal(app.model.errorLocked, false);
  assert.equal(elements.get('studio-modal').hidden, false, 'Program Studio opens');
  assert.equal(elements.get('studio-code').value, '?→A:?→');
  assert.equal(elements.get('studio-code').selectionStart, 4);
  assert.equal(elements.get('studio-code').selectionEnd, 5, 'the bad ? is selected');
  assert.match(elements.get('studio-error-notice').textContent, /Syntax ERROR · P1 · 第 1 行 · byte 5 · 「\?」/);
  assert.equal(elements.get('studio-error-notice').hidden, false);

  // The same replay works with the left arrow.
  ({ app, elements } = open());
  app.runSlot('P1');
  app.pressKey('REPLAY_LEFT');
  assert.equal(elements.get('studio-modal').hidden, false);

  // A runtime Math error points at the failing statement, not only at compile errors.
  Storage.saveSlot('P1', { title: 'Divide', mode: 'COMP', angleUnit: 'Deg', code: '?→A:\nA÷0◢', notes: '', hints: '' });
  ({ app, elements } = open());
  app.runSlot('P1');
  app.pressKey('1');
  app.pressKey('EXE');
  assert.equal(app.model.errorLocked, true);
  assert.equal(app.model.lastError.at, 5);
  app.pressKey('REPLAY_RIGHT');
  assert.equal(elements.get('studio-code').selectionStart, 5);
  assert.match(elements.get('studio-error-notice').textContent, /Math ERROR · P1 · 第 2 行 · byte 5/);

  // A bad ?-input returns to the ? statement.
  Storage.saveSlot('P1', { title: 'Ask', mode: 'COMP', angleUnit: 'Deg', code: '?→A:A◢', notes: '', hints: '' });
  ({ app, elements } = open());
  app.runSlot('P1');
  app.pressKey('mul');
  app.pressKey('EXE');
  assert.equal(app.model.errorLocked, true, 'the failed input locks the keypad');
  app.pressKey('REPLAY_RIGHT');
  assert.equal(elements.get('studio-code').selectionStart, 0);
  assert.equal(elements.get('studio-code').selectionEnd, 1);

  // A mistyped calculation returns the cursor to the offending character.
  ({ app, elements } = open());
  app.pressKey('1'); app.pressKey('add'); app.pressKey('mul');
  app.pressKey('EXE');
  assert.equal(app.model.errorLocked, true);
  assert.equal(app.model.lastError.kind, 'calc');
  app.pressKey('REPLAY_LEFT');
  assert.equal(app.model.errorLocked, false);
  assert.equal(app.model.buffer, '1+×', 'the entry is restored');
  assert.equal(app.model.cursor, 2, 'the cursor sits on the bad ×');
  assert.equal(elements.get('studio-modal').hidden, true, 'calculator entries do not open Program Studio');

  // Leading spaces do not shift the cursor.
  ({ app } = open());
  app.pressKey('AC');
  app.model.buffer = '  1+×'; app.model.cursor = 5;
  app.pressKey('EXE');
  app.pressKey('REPLAY_RIGHT');
  assert.equal(app.model.cursor, 4);

  // ◀ ▶ without an error still move the cursor as before.
  ({ app } = open());
  app.pressKey('1'); app.pressKey('2');
  app.pressKey('REPLAY_LEFT');
  assert.equal(app.model.cursor, 1);
}

function testSessionLogRows() {
  const ids = ['keystroke-log', 'keystroke-last', 'btn-log-pause', 'btn-log-break', 'btn-log-latest',
    'btn-log-delete-last', 'btn-log-undo', 'btn-log-clear', 'chk-log-autoclear'];
  const { app, elements } = makeInteractionApp(ids);
  const model = app.model;
  const click = (id) => elements.get(id).dispatch('click');
  const toggle = (id, checked) => elements.get(id).dispatch('change', { target: { checked } });
  const rowIds = () => model.logRows.map((row) => row.keys.map((key) => key.id));
  model.settings.teachingMode = false;

  for (const key of ['1', 'add', '2', 'EXE', '3']) app.pressKey(key);
  assert.deepEqual(rowIds(), [['1', 'add', '2', 'EXE'], ['3']], 'every EXE ends a row, even with teaching mode off');
  assert.deepEqual(model.logRows.flatMap((row) => row.keys.map((key) => key.step)), [1, 2, 3, 4, 5]);
  assert.equal(elements.get('keystroke-last').textContent, '第 5 步：3');
  assert.equal(elements.get('keystroke-log').children.length, 2, 'one DOM row per EXE');

  click('btn-log-pause');
  app.pressKey('4'); app.pressKey('EXE');
  assert.deepEqual(rowIds(), [['1', 'add', '2', 'EXE'], ['3']], 'paused keys are not recorded');
  assert.equal(model.buffer, '', 'pausing the log does not stop the calculator');
  click('btn-log-pause');
  app.pressKey('5');
  assert.deepEqual(rowIds().at(-1), ['5'], 'resuming starts a new row');

  click('btn-log-break');
  app.pressKey('6');
  assert.deepEqual(rowIds().slice(-2), [['5'], ['6']], '分段 starts a new row');

  const bufferBefore = model.buffer;
  click('btn-log-delete-last');
  assert.deepEqual(rowIds().at(-1), ['5']);
  assert.equal(model.buffer, bufferBefore, 'deleting a log key never edits the calculator');
  click('btn-log-undo');
  assert.deepEqual(rowIds().at(-1), ['6'], '復原刪除 restores the key');

  click('btn-log-clear');
  assert.equal(model.logRows.length, 0);
  assert.equal(elements.get('btn-log-undo').disabled, false);
  click('btn-log-undo');
  assert.deepEqual(rowIds().at(-1), ['6'], 'a cleared log can be restored');

  app.deleteLogRow(0);
  assert.deepEqual(rowIds()[0], ['3'], 'a row can be deleted without touching the others');
  click('btn-log-undo');
  assert.deepEqual(rowIds()[0], ['1', 'add', '2', 'EXE']);

  toggle('chk-log-autoclear', true);
  app.pressKey('7'); app.pressKey('AC');
  assert.equal(model.logRows.length, 0, 'AC clears the log when 「AC 清紀錄」 is on');
  toggle('chk-log-autoclear', false);

  app.pressKey('AC'); click('btn-log-clear');
  app.pressKey('sin');
  assert.equal(model.buffer, 'sin(');
  for (let i = 0; i < 3; i++) app.pressKey('DEL');
  assert.deepEqual(rowIds(), [['sin']], 'the sin( chip stays until all four characters are deleted');
  app.pressKey('DEL');
  assert.deepEqual(rowIds(), [], 'the fourth DEL removes the chip');
  assert.equal(model.buffer, '');

  app.pressKey('1'); app.pressKey('2'); app.pressKey('REPLAY_LEFT'); app.pressKey('DEL');
  assert.deepEqual(rowIds().flat().at(-1), 'DEL', 'a DEL away from the end of the line is logged as a key');

  const plain = new FakeElement(); plain.dataset.key = '8';
  app.pressKey('8', plain);
  assert.equal(plain.classList.contains('is-recent'), false, 'no red frame when teaching mode is off');
  model.settings.teachingMode = true;
  const framed = new FakeElement(); framed.dataset.key = '9';
  app.pressKey('9', framed);
  assert.equal(framed.classList.contains('is-recent'), true, 'teaching mode frames the latest key');
  assert.equal(framed.dataset.step, String(model.step));
}

function testOnButtonClearsEverything() {
  const ids = ['keystroke-log', 'keystroke-last', 'btn-log-pause', 'btn-log-break', 'btn-log-latest',
    'btn-log-delete-last', 'btn-log-undo', 'btn-log-clear', 'chk-log-autoclear',
    'teaching-hint-card', 'quick-test-input', 'quick-test-output'];
  const { app, elements } = makeInteractionApp(ids);
  const model = app.model;
  model.settings.teachingMode = false;

  for (const key of ['1', 'add', '2', 'EXE']) app.pressKey(key);
  assert.ok(model.logRows.length > 0, 'the key log has content before ON');
  model.state.vars.A = 42;
  model.state.vars.M = 7;
  model.state.vars.Ans = 9;
  model.state.mode = 'SD';
  model.logPaused = true;
  model.shifted = true;
  model.alpha = true;
  elements.get('teaching-hint-card').textContent = 'program hint';
  elements.get('quick-test-input').value = '1,2';
  elements.get('quick-test-output').textContent = 'Outputs: 5';
  elements.get('btn-log-pause').setAttribute('aria-pressed', 'true');

  app.pressKey('ON');

  assert.equal(model.logRows.length, 0, 'ON clears the key demonstration log');
  assert.equal(model.logUndo, null, 'ON clears the log without leaving an undo copy');
  assert.equal(elements.get('keystroke-last').textContent, '按下計算機按鍵，輸入記錄會在此顯示。');
  assert.equal(elements.get('keystroke-log').textContent, '按下計算機按鍵，輸入記錄會在此顯示。');
  assert.equal(model.buffer, '', 'ON clears the calculator entry');
  assert.equal(model.cursor, 0);
  assert.equal(elements.get('lcd-top').textContent, '\u00a0');
  assert.equal(elements.get('lcd-bottom').textContent, '0.');
  assert.equal(model.state.mode, 'COMP', 'ON returns the calculator to COMP');
  assert.equal(model.state.vars.A, 42, 'ON preserves variable memory');
  assert.equal(model.state.vars.M, 7, 'ON preserves M');
  assert.equal(model.state.vars.Ans, 9, 'ON preserves Ans');
  assert.equal(model.shifted, false);
  assert.equal(model.alpha, false);
  assert.equal(model.logPaused, false, 'ON resumes the log');
  assert.equal(elements.get('btn-log-pause').attributes['aria-pressed'], 'false');
  assert.match(elements.get('teaching-hint-card').textContent, /提示及程式輸入指引會在此顯示/);
  assert.equal(elements.get('quick-test-input').value, '');
  assert.equal(elements.get('quick-test-output').textContent, '測試結果會顯示在此。');
}

function testSessionLogCap() {
  const { app } = makeInteractionApp(['keystroke-log']);
  app.model.settings.teachingMode = false;
  for (let i = 0; i < 1100; i++) app.pressKey('1');
  const total = app.model.logRows.reduce((sum, row) => sum + row.keys.length, 0);
  assert.equal(total, 1000, 'the log keeps the newest 1000 keys');
  assert.equal(app.model.step, 1000);
}

function testStudioDiagnosticsAndPalette() {
  const ids = ['studio-modal', 'studio-code', 'studio-mode', 'studio-angle', 'studio-notes', 'studio-hints', 'studio-compliance',
    'studio-byte-counter', 'studio-issues', 'studio-symbol-palette', 'studio-symbol-search', 'studio-symbol-count',
    'studio-symbol-inserted', 'chk-unlock-680', 'studio-error-notice'];
  Storage.saveSlot('P1', { title: 'Diag', mode: 'COMP', angleUnit: 'Deg', code: '', notes: '', hints: '' });
  Storage.saveSlot('P2', { title: '', mode: 'COMP', angleUnit: 'Deg', code: '', notes: '', hints: '' });
  Storage.saveSlot('P3', { title: '', mode: 'COMP', angleUnit: 'Deg', code: '', notes: '', hints: '' });
  Storage.saveSlot('P4', { title: '', mode: 'COMP', angleUnit: 'Deg', code: '', notes: '', hints: '' });
  const { app, elements } = makeInteractionApp(ids);
  const code = elements.get('studio-code');
  code.setSelectionRange = function setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; };
  code.focus = function focus() { this.focused = true; };
  elements.get('studio-mode').value = 'COMP';
  elements.get('studio-angle').value = 'Deg';
  elements.get('chk-unlock-680').checked = false;
  const issueRows = () => elements.get('studio-issues').children.filter((child) => child.dataset && child.dataset.start != null);
  const input = () => code.dispatch('input');

  code.value = '?→E:1';
  input();
  const forbiddenRow = issueRows().find((row) => /Forbidden variables/.test(row.textContent));
  assert.ok(forbiddenRow, 'the forbidden variable E is listed');
  assert.equal(forbiddenRow.dataset.start, '2');
  assert.equal(forbiddenRow.dataset.end, '3');
  assert.match(forbiddenRow.textContent, /第 1 行 · byte 3/);
  assert.ok(issueRows().length >= 2, 'every distinct problem gets its own row');
  assert.match(elements.get('studio-byte-counter').textContent, new RegExp(`${issueRows().length} 個問題$`));
  assert.doesNotMatch(elements.get('studio-byte-counter').textContent, /剩/);
  elements.get('studio-issues').dispatch('click', { target: { closest: () => forbiddenRow } });
  assert.equal(code.selectionStart, 2);
  assert.equal(code.selectionEnd, 3, 'clicking an issue selects the offending characters');
  assert.equal(code.focused, true);

  code.value = '?→A:A+1';
  input();
  assert.equal(issueRows().length, 0, 'a clean program shows no issues');
  assert.match(elements.get('studio-byte-counter').textContent, /剩 \d+ bytes$/);

  code.value = '?→A:\n?→';
  input();
  const syntax = issueRows().find((row) => /Syntax ERROR/.test(row.textContent));
  assert.ok(syntax, 'a compile Syntax ERROR becomes an issue row');
  assert.equal(syntax.dataset.start, '5');
  assert.match(syntax.textContent, /第 2 行/);

  elements.get('studio-mode').value = 'COMP';
  const count = elements.get('studio-symbol-count').textContent;
  assert.match(count, /^COMP · \d+ \/ \d+ 個符號$/);
  const palette = elements.get('studio-symbol-palette');
  const buttons = () => palette.children.filter((child) => child.dataset && child.dataset.insert != null);
  assert.ok(buttons().length >= 80, 'COMP palette lists many symbols');
  assert.ok(buttons().some((button) => button.dataset.insert === 'sin('));
  assert.ok(!buttons().some((button) => button.dataset.insert === 'Σx'), 'SD symbols are hidden in COMP');
  assert.ok(palette.children.some((child) => child.className === 'symbol-category'), 'symbols are grouped');

  elements.get('studio-mode').value = 'SD';
  elements.get('studio-mode').dispatch('input');
  assert.ok(buttons().some((button) => button.dataset.insert === 'Σx'), 'switching mode refreshes the palette');
  assert.match(elements.get('studio-symbol-count').textContent, /^SD · /);
  elements.get('studio-mode').value = 'COMP';
  elements.get('studio-mode').dispatch('input');

  elements.get('studio-symbol-search').value = 'sin';
  elements.get('studio-symbol-search').dispatch('input');
  assert.ok(buttons().length > 0 && buttons().length < 20, 'search narrows the palette');
  assert.match(elements.get('studio-symbol-count').textContent, /^COMP · \d+ \/ \d+ 個符號$/);
  elements.get('studio-symbol-search').value = '';
  elements.get('studio-symbol-search').dispatch('input');

  code.value = '';
  code.selectionStart = 0; code.selectionEnd = 0;
  const sin = buttons().find((button) => button.dataset.insert === 'sin(');
  palette.dispatch('click', { target: { closest: () => sin } });
  assert.equal(code.value, 'sin(');
  assert.equal(elements.get('studio-symbol-inserted').textContent, '已插入：sin(');
}

function testLcdCanvasShowsTheCalculatorScreen() {
  const painted = { rects: 0 };
  const ctx = {
    setTransform() {}, createLinearGradient() { return { addColorStop() {} }; },
    fillRect() { painted.rects++; }, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, arc() {}, stroke() {}
  };
  const canvas = new FakeElement('lcd');
  canvas.getContext = () => ctx;
  canvas.parentElement = { dataset: {} };
  const { app, elements } = makeInteractionApp([]);
  // makeInteractionApp builds its own document; rebuild one that owns a canvas.
  const ids = ['lcd-top', 'lcd-bottom', 'calc-keypad', 'preset-library-modal', 'preset-library-slot', 'preset-library-list'];
  const map = new Map(ids.map((id) => [id, new FakeElement(id)]));
  map.set('lcd', canvas);
  const doc = {
    body: { classList: new FakeClassList() }, __fx50AppStarted: false,
    getElementById(id) { return map.get(id) || null; },
    querySelector() { return null; }, querySelectorAll() { return []; }, addEventListener() {},
    createElement() { return new FakeElement(); }, createTextNode(text) { return { textContent: String(text) }; }
  };
  const screen = App.start(doc);
  void app; void elements;
  const view = () => screen.lcdView();

  assert.equal(view().line1, '', 'the empty calculator shows a blank top line');
  assert.equal(view().line2, '0.', 'and the reference 0. on the big line');
  assert.ok(view().indicators.has('D'), 'degrees indicator is lit');
  assert.ok(painted.rects > 0 || canvas.width > 0, 'the canvas is sized and painted');
  assert.equal(canvas.width, 588, 'the canvas uses the reference glass size');
  assert.equal(canvas.height, 245);

  for (const key of ['1', '2', 'add', '3']) screen.pressKey(key);
  assert.equal(view().line1, '12+3');
  assert.equal(view().cursor, 4);
  assert.equal(view().line2, '', 'typing clears the big line, like the real calculator');
  screen.pressKey('EXE');
  assert.equal(view().line1, '12+3', 'the expression stays on the top line');
  assert.equal(view().line2, '15');
  assert.equal(view().cursor, -1);

  screen.pressKey('AC');
  for (const key of ['1', '0', 'pow', '2', '5']) screen.pressKey(key);
  assert.equal(view().line1, '10^(25');
  screen.pressKey('EXE');
  assert.equal(view().line2, '1');
  assert.equal(view().exp, '25', 'big results use the 7-segment mantissa and small x10 exponent');

  screen.pressKey('AC');
  for (const key of ['1', 'div', '3']) screen.pressKey(key);
  screen.pressKey('EXE');
  assert.equal(view().line2, '0.3333333333');

  screen.pressKey('AC');
  screen.pressKey('SHIFT');
  assert.ok(view().indicators.has('S'));
  screen.pressKey('AC');
  assert.ok(!view().indicators.has('S'));
  screen.pressKey('hyp');
  assert.ok(view().indicators.has('hyp'));
  screen.pressKey('AC');

  // a long entry scrolls instead of being clipped
  for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '1', '2', '3', '4', '5', '6', '7', '8']) screen.pressKey(key);
  assert.equal(view().line1.length, 16);
  assert.equal(view().scrollLeft, true);
  assert.equal(view().cursor, 15);
  screen.pressKey('AC');

  // errors show the message and how to go back
  for (const key of ['1', 'add', 'mul']) screen.pressKey(key);
  screen.pressKey('EXE');
  assert.equal(view().line1, 'Math ERROR'.replace('Math', 'Syntax'));
  assert.equal(view().line2, '');
  assert.match(view().left, /AC:Cancel/);
  screen.pressKey('AC');

  // menus are paged on the dot-matrix line, and the arrows turn the page
  screen.pressKey('Prog');
  assert.equal(view().line1, 'PRGM 1:P1 2:P2');
  assert.equal(view().scrollRight, true);
  assert.equal(view().scrollLeft, false);
  screen.pressKey('REPLAY_RIGHT');
  assert.equal(view().line1, '3:P3 4:P4');
  assert.equal(view().scrollLeft, true);
  screen.pressKey('REPLAY_LEFT');
  assert.equal(view().line1, 'PRGM 1:P1 2:P2');
  screen.pressKey('AC');

  // complex values do not fit seven segments, so they use the dot-matrix line
  screen.model.state.mode = 'CMPLX';
  for (const key of ['1', 'add', 'ALPHA', 'ENG']) screen.pressKey(key);
  screen.pressKey('EXE');
  assert.equal(view().line1, '1+i');
  assert.equal(view().line2, '');
  assert.ok(view().indicators.has('CMPLX'));
}

testControllerRegressions().then(() => {
  testLcdCanvasShowsTheCalculatorScreen();
  testSessionLogRows();
  testOnButtonClearsEverything();
  testComplexModeInsertsIWithEngKey();
  testSessionLogCap();
  testFx50FaceplateAndShiftAlphaShortcuts();
  testFractionKeyShowsImproperFraction();
  testPresetLibraryOneClickInjection();
  testProgramLibraryCatalog();
  testProgramLibraryP5CircleLine();
  testLegacySchoolPresetFallback();
  testLanguageToggle();
  testKeySoundAudio();
  testErrorReplayReturnsToTheFailure();
  testStudioDiagnosticsAndPalette();
  console.log('App controller helper and regression tests passed.');
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
