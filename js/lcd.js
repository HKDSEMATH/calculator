/*
 * LCD renderer and character fonts for the fx-50FH II simulator.
 * Adapted from throwingogo-hub/fx-50fh-ii (CalcX) js/lcd.js and js/font.js,
 * MIT License, Copyright (c) 2026 throwingogo-hub.
 * Permission notice: https://github.com/throwingogo-hub/fx-50fh-ii/blob/main/LICENSE
 * Changes: plain-script (UMD) wrapper, multi-row top line, scroll windowing helpers.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.FX50 = root.FX50 || {};
    root.FX50.Lcd = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const FRACTION_SEPARATOR = '\u2518';

  const G = {
    // Powers use five upper rows; ordinary digits use all seven rows.
    // The reciprocal's short minus and compact 1 share a single LCD cell.
    '⁻¹': ['...#.', '..##.', '##.#.', '...#.', '..###', '.....', '.....'],
    'ˣ': ['#.#..', '.#...', '#.#..', '.....', '.....', '.....', '.....'],
    // EXP is a compact, baseline-aligned capital E on the physical LCD.
    'ᴇ': ['.....', '.....', '###..', '#....', '###..', '#....', '###..'],
    'ʳ': ['.##..', '.#.#.', '.#...', '.#...', '.....', '.....', '.....'],
    'ᵍ': ['.###.', '.#.#.', '.###.', '...#.', '.###.', '.....', '.....'],
    ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
    '▮': ['.###.', '.###.', '.###.', '.###.', '.###.', '.###.', '.###.'],
    // The physical 10^( key uses a compact lower-aligned 10 in one LCD cell.
    '₁₀': ['.....', '.....', '#.###', '#.#.#', '#.#.#', '#.#.#', '#.###'],

    // ---- digits ---------------------------------------------------------------
    '0': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    '3': ['#####', '...#.', '..##.', '....#', '....#', '#...#', '.###.'],
    '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
    '7': ['#####', '....#', '...#.', '...#.', '..#..', '..#..', '..#..'],
    '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],

    // ---- upper case -----------------------------------------------------------
    A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    D: ['###..', '#..#.', '#...#', '#...#', '#...#', '#..#.', '###..'],
    E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
    H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    J: ['....#', '....#', '....#', '....#', '#...#', '#...#', '.###.'],
    K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
    N: ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
    O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
    X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],

    // ---- lower case -----------------------------------------------------------
    a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####'],
    b: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'],
    c: ['.....', '.....', '.###.', '#....', '#....', '#...#', '.###.'],
    d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
    e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.'],
    f: ['..##.', '.#..#', '.#...', '####.', '.#...', '.#...', '.#...'],
    g: ['.....', '.....', '.####', '#...#', '.####', '....#', '.###.'],
    h: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#'],
    i: ['..#..', '.....', '.##..', '..#..', '..#..', '..#..', '.###.'],
    j: ['...#.', '.....', '...#.', '...#.', '...#.', '#..#.', '.##..'],
    k: ['#....', '#....', '#..#.', '#.#..', '##...', '#.#..', '#..#.'],
    l: ['.##..', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#...#', '#...#'],
    n: ['.....', '.....', '####.', '#...#', '#...#', '#...#', '#...#'],
    o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
    p: ['.....', '.....', '####.', '#...#', '####.', '#....', '#....'],
    q: ['.....', '.....', '.####', '#...#', '.####', '....#', '....#'],
    r: ['.....', '.....', '#.##.', '##..#', '#....', '#....', '#....'],
    s: ['.....', '.....', '.####', '#....', '.###.', '....#', '####.'],
    t: ['.#...', '.#...', '####.', '.#...', '.#...', '.#..#', '..##.'],
    u: ['.....', '.....', '#...#', '#...#', '#...#', '#...#', '.####'],
    v: ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    w: ['.....', '.....', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'],
    x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
    y: ['.....', '.....', '#...#', '#...#', '.####', '....#', '.###.'],
    z: ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####'],

    // ---- punctuation ----------------------------------------------------------
    '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
    ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
    ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
    ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.#...'],
    '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
    '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
    "'": ['..#..', '..#..', '.....', '.....', '.....', '.....', '.....'],
    '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
    '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
    ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
    '[': ['.###.', '.#...', '.#...', '.#...', '.#...', '.#...', '.###.'],
    ']': ['.###.', '...#.', '...#.', '...#.', '...#.', '...#.', '.###.'],
    '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
    '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
    '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
    '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
    '\\': ['#....', '#....', '.#...', '..#..', '...#.', '....#', '....#'],
    '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
    '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
    '_': ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
    '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
    '%': ['##...', '##..#', '...#.', '..#..', '.#...', '#..##', '...##'],
    '~': ['.....', '.....', '.##.#', '#..#.', '.....', '.....', '.....'],
    '^': ['..#..', '.#.#.', '#...#', '.....', '.....', '.....', '.....'],

    // ---- operators and calculator symbols -------------------------------------
    '×': ['.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '.....'],
    '÷': ['.....', '..#..', '.....', '#####', '.....', '..#..', '.....'],
    '−': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
    '√': ['...##', '...#.', '...#.', '...#.', '#..#.', '#.#..', '.##..'],
    'π': ['.....', '#####', '.#.#.', '.#.#.', '.#.#.', '.#.#.', '.....'],
    '°': ['.##..', '#..#.', '.##..', '.....', '.....', '.....', '.....'],
    '′': ['..#..', '..#..', '.....', '.....', '.....', '.....', '.....'],
    '″': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
    // Physical fraction separator: lower horizontal stroke, right vertical.
    '┘': ['.....', '.....', '....#', '....#', '....#', '....#', '#####'],
    '∠': ['.....', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    '→': ['.....', '..#..', '...#.', '#####', '...#.', '..#..', '.....'],
    '⇒': ['..#..', '...#.', '#####', '.....', '#####', '...#.', '..#..'],
    '←': ['.....', '..#..', '.#...', '#####', '.#...', '..#..', '.....'],
    '⇔': ['.....', '..#..', '.#..#', '#####', '.#..#', '..#..', '.....'],
    // the program output command
    '◢': ['.....', '....#', '...##', '..###', '.####', '#####', '.....'],
    '≠': ['....#', '...#.', '#####', '..#..', '#####', '.#...', '#....'],
    '≤': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '#####'],
    '≥': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '#####'],

    // ---- greek and superscripts ----------------------------------------------
    'Σ': ['#####', '#....', '.#...', '..#..', '.#...', '#....', '#####'],
    'σ': ['.....', '.....', '.####', '#.#..', '#..#.', '#..#.', '.##..'],
    'θ': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '.###.'],
    'ε': ['..###', '.#...', '.#...', '###..', '.#...', '.#...', '..###'],
    'μ': ['.....', '#...#', '#...#', '#...#', '#...#', '#####', '#....'],
    'ħ': ['#....', '#.#..', '####.', '#.#.#', '#...#', '#...#', '#...#'],
    'ρ': ['.....', '.....', '.###.', '#...#', '####.', '#....', '#....'],
    'λ': ['##...', '.#...', '.#...', '.##..', '#..#.', '#..#.', '#...#'],
    'γ': ['.....', '#...#', '#...#', '.#.#.', '..#..', '.#...', '##...'],
    'α': ['.....', '.....', '.#..#', '#..#.', '#..#.', '#..#.', '.##.#'],
    'φ': ['..#..', '.###.', '#.#.#', '#.#.#', '#.#.#', '.###.', '..#..'],
    'Ω': ['.###.', '#...#', '#...#', '#...#', '.#.#.', '.#.#.', '##.##'],
    '∞': ['.....', '.....', '##.##', '#.#.#', '##.##', '.....', '.....'],
    '¹': ['.#...', '##...', '.#...', '.#...', '###..', '.....', '.....'],
    '²': ['###..', '..#..', '###..', '#....', '###..', '.....', '.....'],
    '³': ['###..', '..#..', '.##..', '..#..', '###..', '.....', '.....'],
    '⁴': ['#..#.', '#..#.', '#####', '...#.', '...#.', '.....', '.....'],
    '⁻': ['.....', '.....', '.###.', '.....', '.....', '.....', '.....'],
    '‾': ['#####', '.....', '.....', '.....', '.....', '.....', '.....'],
    '̄': ['#####', '.....', '.....', '.....', '.....', '.....', '.....'],
    '̂': ['..#..', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
    'ȳ': ['#####', '.....', '#...#', '#...#', '.####', '....#', '.###.'],
    'x̂': ['..#..', '.#.#.', '.....', '#...#', '.#.#.', '.#.#.', '#...#'],
    'ŷ': ['..#..', '.#.#.', '.....', '#...#', '.#.#.', '..#..', '.#...'],
    '□': ['#####', '#...#', '#...#', '#...#', '#...#', '#...#', '#####'],
    '▶': ['.#...', '.##..', '.###.', '.####', '.###.', '.##..', '.#...'],
    '◀': ['...#.', '..##.', '.###.', '####.', '.###.', '..##.', '...#.'],
    '▲': ['..#..', '..#..', '.###.', '.###.', '#####', '.....', '.....'],
    '▼': ['.....', '.....', '#####', '.###.', '.###.', '..#..', '..#..']
  };

  /** Column bytes for one character: 5 entries, bit 0 = top row. */
  const COLS = {};
  for (const [ch, rows] of Object.entries(G)) {
    const cols = [0, 0, 0, 0, 0];
    rows.forEach((row, r) => {
      for (let c = 0; c < 5; c++) if (row[c] === '#') cols[c] |= 1 << r;
    });
    COLS[ch] = cols;
  }

  const FALLBACK = COLS['?'];

  /** The 5 column bytes for `ch`, or a question mark when it is not in the set. */
  function glyph(ch) {
    return COLS[ch] || FALLBACK;
  }

  function hasGlyph(ch) {
    return COLS[ch] !== undefined;
  }

  const COMBINING_LCD_MARKS = new Set(['̄', '̂']);

  /** Split text into physical LCD cells, composing supported marks over the prior glyph. */
  function lcdTextCells(text) {
    const cells = [];
    for (const ch of [...String(text || '')]) {
      if (ch === '₀' && cells[cells.length - 1] === '₁') cells[cells.length - 1] += ch;
      else if (ch === '¹' && cells[cells.length - 1] === '⁻') cells[cells.length - 1] += ch;
      else if (COMBINING_LCD_MARKS.has(ch) && cells.length) cells[cells.length - 1] += ch;
      else cells.push(ch);
    }
    return cells;
  }

  /** One or more glyph layers drawn in the same physical LCD cell. */
  function glyphLayers(cell) {
    if (COLS[cell]) return [COLS[cell]];
    return [...String(cell || ' ')].map(glyph);
  }

  // Display spelling only; token source text, byte counts and evaluation stay intact.
  function displayTokenText(token) {
    if (token.id === 'neg') return '−';
    if (token.id === 'EXP') return 'ᴇ';
    if (token.id === 'cbrt') return '³√(';
    return token.id === 'exp10' ? '₁₀^(' : token.s;
  }

  // ---- the large lower line ---------------------------------------------------
  // Seven-segment masks, bit 0 = a (top) then b c d e f g clockwise from top
  // right, matching the order the renderer draws them in.
  const SEG = {
    '0': 0x3f, '1': 0x06, '2': 0x5b, '3': 0x4f, '4': 0x66,
    '5': 0x6d, '6': 0x7d, '7': 0x07, '8': 0x7f, '9': 0x6f,
    A: 0x77, B: 0x7c, C: 0x39, D: 0x5e, E: 0x79, F: 0x71,
    P: 0x73, b: 0x7c, d: 0x5e, ' ': 0x00, '-': 0x40, '−': 0x40, E_: 0x79
  };


  const GLASS = { x: 145, y: 288, w: 588, h: 245 };

  const M = {
    // indicator strip
    indY: 309.65, indDot: 2.77, indH: 20.66,
    // upper dot-matrix line
    // measured off the photograph: cells on a 33.7 px pitch, elements on a
    // 6.05 x 8.9 grid. Adjacent lit elements touch to form the continuous,
    // squared-off strokes visible on the real LCD.
    l1X: 191.15, l1Y: 340.64, l1Cell: 31.11, l1DotW: 5.59, l1DotH: 8.76, l1Cols: 16,
    // lower segment line: 37 x 91 digits on a 48.3 px pitch, as measured
    signX: 163.46,
    l2X: 205.92, l2Y: 415.91, l2Pitch: 44.59, l2W: 34.15, l2H: 89.54, l2Cells: 10,
    labX: 154.23, labW: 48,
    // Program run-mode and REG type menus, calibrated from three fx-50FH II photos.
    modeTextX: -3, modeTextY: -2, modeDigitX: -4, modeDigitY: -3,
    modeArrowInset: 18, modeArrowY: 36,
    // exponent field: a fixed "x10" legend with raised small digits above it
    expX: 645.31, expY: 422.8, expDot: 4.25, expDigitX: 5.54,
    expLegendY: 466.09, expLegendDot: 4.25
  };

  const ON = '#22282b';
  // A bounded visual preference, not a claim about physical LCD voltage/steps.
  // Keep the historical ink exactly at the default middle position.
  function contrastInk(level = 8) {
    const value = Number.isFinite(level) ? Math.max(0, Math.min(16, level)) : 8;
    if (value === 8) return ON;
    const change = value < 8 ? (8 - value) * 11 : (8 - value) * 3;
    return '#' + [34, 40, 43].map(n => Math.max(0, Math.min(255, Math.round(n + change))).toString(16).padStart(2, '0')).join('');
  }

  // BASE integers retain the native decimal-point segment without changing the
  // numeric formatting/evaluation payload. Shared with the accessible readout.
  function lowerDisplayText(view) {
    const text = view.line2 || '';
    return (view.baseLabel || view.integerPoint) && /^-?[0-9A-F]+$/.test(text) ? text + '.' : text;
  }
  // Unlit segments are not drawn at all. Overlapping hexagons accumulate alpha,
  // so even a very low opacity ghost reads as a second row of digits.
  const OFF = null;
  const BG0 = '#dfeae7';
  const BG1 = '#cfdcda';
  const MATTE_GLASS = '#d7e3e0';

  // Fixed slots keep the strip inside the glass. Mutually exclusive states share
  // a slot. CMPLX / D / R⇔I follow the supplied physical-screen photos; exact
  // positions of the other annunciators still need photographic calibration.
  const INDICATOR_X = {
    // The physical HYP photo places "hyp" above the input's left edge.
    // Reserve separate slots for memory/recall so simultaneous flags do not overlap.
    S: 8, A: 31, hyp: 46, M: 88, STO: 112, RCL: 112, FMLA: 156, PRGM: 283, P: 371,
    SD: 225, REG: 225, CMPLX: 225, '▮': 208, Disp: 330,
    D: 414, R: 414, G: 414, FIX: 440, SCI: 440, 'r∠θ': 476, 'R⇔I': 518
  };

  const INDICATORS = [
    'S', 'A', 'hyp', 'M', 'STO', 'RCL', 'SD', 'REG', 'CMPLX', 'FMLA', 'PRGM', 'P',
    'D', 'R', 'G', 'FIX', 'SCI', 'i', '∠', 'r∠θ', 'R⇔I', '▮', 'Disp'
  ];

  class LCD {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
      this.resize();
    }

    resize() {
      const { canvas } = this;
      canvas.width = Math.round(GLASS.w * this.dpr);
      canvas.height = Math.round(GLASS.h * this.dpr);
    }

    /**
     * @param {object} v
     *   indicators  Set of indicator labels that are lit
     *   line1       string (already windowed to 16 columns)
     *   cursor      column index of the cursor on line 1, or -1
     *   cursorKind  'insert' | 'overwrite' | 'full'
     *   left        small label at the left of line 2 (e.g. "f", "Ans")
     *   line2       up to 10 cells; '.' attaches to the previous cell
     *   exp         exponent string such as "-03", or ''
     *   scrollLeft/scrollRight  show the ◀ / ▶ scroll arrows
     */
    render(v) {
      const c = this.ctx;
      this.ink = contrastInk(v.contrast);
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.paper = this.canvas.parentElement?.dataset.finish === 'toned' ? MATTE_GLASS : BG0;
      if (this.paper === MATTE_GLASS) {
        c.fillStyle = this.paper;
      } else {
        const grad = c.createLinearGradient(0, 0, 0, GLASS.h);
        grad.addColorStop(0, BG0);
        grad.addColorStop(1, BG1);
        c.fillStyle = grad;
      }
      c.fillRect(0, 0, GLASS.w, GLASS.h);

      this.#indicators(v.indicators || new Set());
      this.#line1(v);
      if (!v.resultFlash) this.#line2(v);
    }

    // ---- indicator strip ----------------------------------------------------
    #indicators(lit) {
      for (const label of INDICATORS) {
        if (['i','∠','Disp'].includes(label)) continue;
        const x = INDICATOR_X[label], y = M.indY - GLASS.y;
        const slot = label === 'P' ? [...lit].find((name) => /^P[1-4]$/.test(name)) : null;
        const on = lit.has(label) || !!slot;
        const w = this.#smallText(x, y, slot || label, on, M.indDot, 1.85);
        if (on && ['P', 'D', 'R', 'G'].includes(label)) {
          const c = this.ctx, edge = 1.5;
          c.fillStyle = this.ink;
          c.fillRect(x - 3, y - 2, w + 6, edge);
          c.fillRect(x - 3, y + M.indDot * 7 + 1, w + 6, edge);
          c.fillRect(x - 3, y - 2, edge, M.indDot * 7 + 4.5);
          c.fillRect(x + w + 1.5, y - 2, edge, M.indDot * 7 + 4.5);
        }
      }
      // Physical CMPLX results place the imaginary marker at the lower right.
      this.#smallText(GLASS.w - (lit.has('Disp') ? 75 : 20), GLASS.h - 22, 'i', lit.has('i'), M.indDot);
      this.#smallText(10, GLASS.h - 30, '∠', lit.has('∠'), 3.5);
      if (lit.has('Disp')) {
        // G7 shows the imaginary marker to the left of the fixed Disp badge.
        const x = GLASS.w - 49, y = GLASS.h - 25;
        this.ctx.fillStyle = this.ink;
        this.ctx.fillRect(x - 3, y - 2, 44, 20);
        const ink = this.ink; this.ink = this.paper;
        this.#smallText(x, y, 'Disp', true, 2.2, 1.7);
        this.ink = ink;
      }
    }

    // Unlit indicators are simply absent, the way they are on the real glass.
    #smallText(x, y, text, on, dot, dotW = dot) {
      const c = this.ctx;
      const width = text.length * 6 * dotW - dotW;
      if (!on) return width;
      c.fillStyle = this.ink;
      let cx = x;
      for (const ch of text) {
        const cols = glyph(ch);
        for (let i = 0; i < 5; i++) {
          for (let r = 0; r < 7; r++) {
            if (cols[i] & (1 << r)) {
              c.fillRect(cx + i * dotW, y + r * dot, dotW, dot);
            }
          }
        }
        cx += 6 * dotW;
      }
      return cx - x - dotW;
    }

    // ---- upper dot-matrix line ---------------------------------------------
    #line1(v) {
      const c = this.ctx;
      const columns = v.matrixColumns || (Array.isArray(v.line2Cells) ? 16 : M.l1Cols);
      const cellPitch = columns === 16 ? 31.11 : M.l1Cell;
      const dotWidth = columns === 16 ? 5.59 : M.l1DotW;
      const text = lcdTextCells(v.line1 || '').slice(0, columns);
      while (text.length < columns) text.push(' ');
      const y0 = M.l1Y - GLASS.y + (v.modeMenuLayout ? M.modeTextY : 0);
      const x0 = M.l1X - GLASS.x + (v.modeMenuLayout ? M.modeTextX : 0);
      const blink = v.blinkOn !== false;

      for (let col = 0; col < columns; col++) {
        const cx = x0 + col * cellPitch;
        const isCursor = col === v.cursor;
        const layers = glyphLayers(text[col]);
        const kind = v.cursorKind || 'insert';

        // cursor rendering: a vertical bar sits between cells (insert mode),
        // an underline sits below the cell (overwrite), a full block replaces it.
        if (isCursor && blink && kind === 'full') {
          c.fillStyle = this.ink;
          c.fillRect(cx, y0, dotWidth * 5, M.l1DotH * 7);
          continue;
        }

        c.fillStyle = this.ink;
        for (const cols of layers) {
          for (let i = 0; i < 5; i++) {
            for (let r = 0; r < 7; r++) {
              if (cols[i] & (1 << r)) {
                c.fillRect(cx + i * dotWidth, y0 + r * M.l1DotH,
                  dotWidth, M.l1DotH);
              }
            }
          }
        }
        if (isCursor && blink) {
          if (kind === 'overwrite') {
            c.fillRect(cx, y0 + 6 * M.l1DotH, dotWidth * 5, M.l1DotH * 0.9);
          } else {
            c.fillRect(cx - 2, y0, 3.2, M.l1DotH * 7);
          }
        }
      }

      // scroll arrows in the margins
      if (v.menuVerticalArrows) {
        this.#smallText(GLASS.w - 26, y0 + 8, '▲', true, 4);
        this.#smallText(GLASS.w - 26, y0 + 26, '▼', true, 4);
      }
      if (v.modeMenuLayout) {
        const arrowY = M.l1Y - GLASS.y + M.modeArrowY;
        if (v.scrollLeft) this.#modeMenuArrow(false, arrowY);
        if (v.scrollRight) this.#modeMenuArrow(true, arrowY);
      } else {
        if (v.scrollLeft) this.#smallText(6, y0 + 18, '◀', true, 4);
        if (v.scrollRight) this.#smallText(GLASS.w - 26, y0 + 18, '▶', true, 4);
      }
      if (v.histUp) this.#smallText(GLASS.w - 26, 4, '▲', true, 4);
      if (v.histDown) this.#smallText(GLASS.w - (v.indicators?.has('i') ? 48 : 26), GLASS.h - 24, '▼', true, 4);
    }

    #modeMenuArrow(right, y) {
      const c = this.ctx;
      const points = [[9, 0], [9, 5], [16, 5], [16, 13], [9, 13], [9, 18]];
      const tip = right ? GLASS.w - M.modeArrowInset : M.modeArrowInset;
      const direction = right ? -1 : 1;
      c.fillStyle = this.ink;
      c.beginPath();
      c.moveTo(tip, y + 9);
      for (const [x, dy] of points) c.lineTo(tip + direction * x, y + dy);
      c.closePath();
      c.fill();
    }

    // ---- lower segment line -------------------------------------------------
    #line2(v) {
      const c = this.ctx;
      if (v.left) this.#smallText(M.labX - GLASS.x, M.l2Y - GLASS.y + 12, v.left, true, 4.4);

      // Menus provide ten fixed physical cells. Calculation results instead use
      // the normal right-aligned payload where '.' rides with the preceding cell.
      const fixed = Array.isArray(v.line2Cells);
      const raw = lowerDisplayText(v);
      const negative = !fixed && raw.startsWith('-');
      const payload = negative ? raw.slice(1) : raw;
      const cells = fixed
        ? v.line2Cells.slice(0, M.l2Cells).map((ch) => ({ ch, dp: false }))
        : [];
      if (!fixed) {
        for (const ch of payload) {
          if ((ch === '.' || ch === ',') && cells.length) cells[cells.length - 1].dp = true;
          else cells.push({ ch, dp: false });
        }
      }
      const start = fixed ? 0 : Math.max(0, M.l2Cells - cells.length);
      const y = M.l2Y - GLASS.y + (v.modeMenuLayout ? M.modeDigitY : 0);
      const firstCellX = M.l2X - GLASS.x + (v.modeMenuLayout ? M.modeDigitX : 0);

      // Short negative results place the sign immediately before the digits;
      // a full ten-digit mantissa uses the extra sign position.
      if (negative) {
        const signX = start > 0 ? M.l2X + (start - 1) * M.l2Pitch : M.signX;
        this.#cell(signX - GLASS.x, y, M.l2W * 0.72, M.l2H, { ch: '-', dp: false });
      }

      for (let i = 0; i < cells.length && start + i < M.l2Cells; i++) {
        const x = firstCellX + (start + i) * M.l2Pitch;
        this.#cell(x, y, M.l2W, M.l2H, cells[i]);
      }

      // Dedicated number-system label at the right of the result, not an
      // exponent or an angle unit. H position follows the supplied hardware photo.
      if (v.baseLabel) this.#smallText(GLASS.w - 34, M.expY - GLASS.y, v.baseLabel, true, 5);

      // The exponent is not a bare number. The glass carries a fixed "x10"
      // legend low on the right, with the exponent's own digits set small and
      // raised above it, so a result reads as 1.672621777 x10^-27.
      if (v.exp) {
        const e = v.exp;
        const ex = M.expX - GLASS.x;
        this.#smallText(ex, M.expLegendY - GLASS.y, '×10', true, M.expLegendDot);
        let dx = ex + M.expDigitX;
        for (const ch of e) {
          dx += this.#smallText(dx, M.expY - GLASS.y, ch, true, M.expDot) + M.expDot;
        }
      }
    }

    // One large character cell: seven hexagonal segments, plus the hand-drawn
    // glyphs that are not segment shapes (fraction bar, degree tick, i, ∠).
    #cell(x, y, w, h, cell) {
      const c = this.ctx;
      const ch = cell.ch;
      const t = h * 0.105;              // stroke thickness
      const g = t * 0.16;               // gap between neighbouring segments
      const slant = h * 0.05;           // the digits lean slightly to the right

      // shear so the top of the cell sits slightly right of the bottom
      const P = (px, py) => [x + px + (1 - py / h) * slant, y + py];
      const poly = (pts) => {
        c.beginPath();
        pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
        c.closePath();
        c.fill();
      };
      const horiz = (yc) => poly([
        P(t / 2 + g, yc - t / 2), P(w - t / 2 - g, yc - t / 2), P(w - g, yc),
        P(w - t / 2 - g, yc + t / 2), P(t / 2 + g, yc + t / 2), P(g, yc)
      ]);
      const vert = (xc, y0, y1) => poly([
        P(xc - t / 2, y0 + t / 2 + g), P(xc, y0 + g), P(xc + t / 2, y0 + t / 2 + g),
        P(xc + t / 2, y1 - t / 2 - g), P(xc, y1 - g), P(xc - t / 2, y1 - t / 2 - g)
      ]);

      if (ch === FRACTION_SEPARATOR || ch === '⌐') {
        // Physical-screen photos show a lower-right corner (segments c + d),
        // aligned with the digit baseline.
        c.fillStyle = this.ink;
        vert(w - t / 2, h / 2, h);
        horiz(h - t / 2);
        return;
      }
      if (ch === '°') { this.#degree(x, y, w, h); return; }
      if (ch === 'i') { this.#imag(x, y, w, h); return; }
      if (ch === '∠') { this.#angle(x, y, w, h); return; }
      if (ch === 'π') {
        // SD data-edit input displays the literal constant before EXE.
        // Do not use the unsupported-character fallback (a minus stroke).
        c.fillStyle = this.ink;
        horiz(t / 2);
        vert(t / 2, 0, h);
        vert(w - t / 2, 0, h);
        return;
      }

      const mask = SEG[ch] !== undefined ? SEG[ch] : (ch === ' ' ? 0 : SEG['-']);
      c.fillStyle = this.ink;
      const on = (bit) => (mask & (1 << bit)) !== 0;

      if (on(0)) horiz(t / 2);                 // a
      if (on(1)) vert(w - t / 2, 0, h / 2);    // b
      if (on(2)) vert(w - t / 2, h / 2, h);    // c
      if (on(3)) horiz(h - t / 2);             // d
      if (on(4)) vert(t / 2, h / 2, h);        // e
      if (on(5)) vert(t / 2, 0, h / 2);        // f
      if (on(6)) horiz(h / 2);                 // g

      if (cell.dp) {
        c.fillStyle = this.ink;
        const r = w * 0.1;
        c.beginPath();
        c.arc(x + w + r * 1.6, y + h - r, r, 0, Math.PI * 2);
        c.fill();
      }
    }

    #degree(x, y, w, h) {
      const c = this.ctx;
      c.fillStyle = this.ink;
      c.lineWidth = h * 0.075;
      c.strokeStyle = this.ink;
      c.beginPath();
      c.arc(x + w * 0.45, y + h * 0.2, w * 0.22, 0, Math.PI * 2);
      c.stroke();
    }

    #imag(x, y, w, h) {
      const c = this.ctx;
      c.fillStyle = this.ink;
      const t = w * 0.2;
      c.fillRect(x + w * 0.4, y + h * 0.34, t, h * 0.62);
      c.fillRect(x + w * 0.4, y + h * 0.14, t, t * 0.9);
    }

    #angle(x, y, w, h) {
      const c = this.ctx;
      c.strokeStyle = this.ink;
      c.lineWidth = h * 0.08;
      c.beginPath();
      c.moveTo(x + w * 0.9, y + h * 0.2);
      c.lineTo(x + w * 0.1, y + h * 0.92);
      c.lineTo(x + w * 0.92, y + h * 0.92);
      c.stroke();
    }
  }

  // ---- helpers used by the app (not part of the reference renderer) -------------
  const COLUMNS = 16;

  // Sixteen-cell window onto the entry line that always keeps the cursor in view.
  function windowLine(text, cursor) {
    const source = String(text == null ? '' : text);
    const at = Number.isFinite(cursor) && cursor >= 0 ? Math.min(cursor, source.length) : -1;
    if (source.length < COLUMNS) return { line1: source, cursor: at, scrollLeft: false, scrollRight: false };
    const start = at < COLUMNS ? 0 : at - (COLUMNS - 1);
    return {
      line1: source.slice(start, start + COLUMNS).padEnd(COLUMNS, ' '),
      cursor: at < 0 ? -1 : at - start,
      scrollLeft: start > 0,
      scrollRight: start + COLUMNS < source.length
    };
  }

  // Menu prompts are longer than one row; the real LCD shows them a page at a time.
  function paginate(text) {
    const words = String(text == null ? '' : text).split(/\s+/).filter(Boolean);
    if (!words.length) return [''];
    const pages = [];
    let page = '';
    const flush = () => { if (page) pages.push(page); page = ''; };
    for (let word of words) {
      while (word.length > COLUMNS) {
        flush();
        pages.push(word.slice(0, COLUMNS));
        word = word.slice(COLUMNS);
      }
      if (!page) page = word;
      else if (page.length + 1 + word.length <= COLUMNS) page += ' ' + word;
      else { flush(); page = word; }
    }
    flush();
    return pages;
  }

  // Results the ten seven-segment cells can show go on the big line; anything else
  // (complex numbers, error messages) is shown on the dot-matrix line.
  function splitResult(text) {
    const value = String(text == null ? '' : text).trim();
    if (!value) return { line2: '', exp: '', line1: null };
    const scientific = /^(-?[0-9]+(?:\.[0-9]*)?)E(-?)([0-9]+)$/.exec(value);
    if (scientific) return { line2: scientific[1], exp: scientific[2] + scientific[3].padStart(2, '0'), line1: null };
    if (/^-?[0-9A-F]+(?:\.[0-9]*)?$/.test(value) || /^-?[0-9]+(?:\u2518[0-9]+)+$/.test(value)) {
      return { line2: value, exp: '', line1: null };
    }
    return { line2: '', exp: '', line1: value };
  }

  function indicatorSet(state) {
    const s = state || {};
    const lit = new Set();
    if (s.shifted) lit.add('S');
    if (s.alpha) lit.add('A');
    if (s.hyp) lit.add('hyp');
    if (s.memory) lit.add('M');
    if (s.store) lit.add('STO');
    if (s.recall) lit.add('RCL');
    if (s.angleUnit === 'Deg') lit.add('D');
    else if (s.angleUnit === 'Rad') lit.add('R');
    else if (s.angleUnit === 'Gra') lit.add('G');
    if (/^Fix/.test(s.displayMode || '')) lit.add('FIX');
    else if (/^Sci/.test(s.displayMode || '')) lit.add('SCI');
    if (['CMPLX', 'SD', 'REG'].includes(s.mode)) lit.add(s.mode);
    if (s.display) lit.add('Disp');
    if (/^P[1-4]$/.test(s.program || '')) { lit.add(s.program); lit.add('PRGM'); }
    if (s.complexPart === 'polar') lit.add('r\u2220\u03b8');
    else if (s.complexPart === 'real' || s.complexPart === 'imag') lit.add('R\u21d4I');
    if (s.imaginary) lit.add('i');
    return lit;
  }

  return {
    GLASS, LCD, SEG, INDICATORS, FRACTION_SEPARATOR,
    glyph, hasGlyph, lcdTextCells, glyphLayers, displayTokenText, contrastInk, lowerDisplayText,
    windowLine, paginate, splitResult, indicatorSet
  };
});
