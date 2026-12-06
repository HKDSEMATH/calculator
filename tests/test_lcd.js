const assert = require('node:assert/strict');
const Lcd = require('../js/lcd.js');

// The glass and drawing metrics must match the reference LCD (CalcX) exactly.
assert.deepEqual(Lcd.GLASS, { x: 145, y: 288, w: 588, h: 245 });
assert.equal(typeof Lcd.LCD, 'function');
assert.ok(Lcd.SEG['8'] === 0x7f);
assert.deepEqual(Lcd.glyph('A'), [0x7e, 0x09, 0x09, 0x09, 0x7e], 'A is the reference 5x7 dot-matrix letter');

// Top line is a 16-column window with scroll arrows.
{
  const view = Lcd.windowLine('1+2', 3);
  assert.equal(view.line1, '1+2');
  assert.equal(view.cursor, 3);
  assert.equal(view.scrollLeft, false);
  assert.equal(view.scrollRight, false);
}
{
  const text = '1234567890123456789';
  const end = Lcd.windowLine(text, text.length);
  assert.equal(end.line1.length, 16, 'never more than sixteen cells');
  assert.equal(end.line1, text.slice(-15) + ' ', 'the window follows the cursor and leaves a cell for it');
  assert.equal(end.cursor, 15);
  assert.equal(end.scrollLeft, true);
  assert.equal(end.scrollRight, false);
  const start = Lcd.windowLine(text, 0);
  assert.equal(start.line1, text.slice(0, 16));
  assert.equal(start.scrollLeft, false);
  assert.equal(start.scrollRight, true);
  const middle = Lcd.windowLine(text, 8);
  assert.equal(middle.cursor, 8);
}
assert.deepEqual(Lcd.windowLine('', 0), { line1: '', cursor: 0, scrollLeft: false, scrollRight: false });
assert.equal(Lcd.windowLine('x', -1).cursor, -1, 'cursor -1 means no cursor');

// Long menu texts are split on word boundaries into pages of at most sixteen cells.
assert.deepEqual(Lcd.paginate('Syntax ERROR'), ['Syntax ERROR']);
assert.deepEqual(Lcd.paginate('PRGM 1:P1 2:P2 3:P3 4:P4'), ['PRGM 1:P1 2:P2', '3:P3 4:P4']);
assert.deepEqual(Lcd.paginate('1:COMP 2:CMPLX 3:BASE 4:SD 5:REG 6:PRGM'), ['1:COMP 2:CMPLX', '3:BASE 4:SD', '5:REG 6:PRGM']);
assert.deepEqual(Lcd.paginate('1:Mcl  2:Mode  3:All'), ['1:Mcl 2:Mode', '3:All']);
assert.deepEqual(Lcd.paginate(''), ['']);
assert.deepEqual(Lcd.paginate('ABCDEFGHIJKLMNOPQRST'), ['ABCDEFGHIJKLMNOP', 'QRST'], 'an unbreakable word is cut at sixteen');
for (const page of Lcd.paginate('1:Deg 2:Rad 3:Gra 4:Fix 5:Sci 6:Norm')) assert.ok(page.length <= 16);

// A calculation result is split into ten 7-segment cells and an exponent.
assert.deepEqual(Lcd.splitResult('0.'), { line2: '0.', exp: '', line1: null });
assert.deepEqual(Lcd.splitResult('0'), { line2: '0', exp: '', line1: null });
assert.deepEqual(Lcd.splitResult('-0.3333333333'), { line2: '-0.3333333333', exp: '', line1: null });
assert.deepEqual(Lcd.splitResult('1E25'), { line2: '1', exp: '25', line1: null });
assert.deepEqual(Lcd.splitResult('1.2676506E30'), { line2: '1.2676506', exp: '30', line1: null });
assert.deepEqual(Lcd.splitResult('1.5E-7'), { line2: '1.5', exp: '-07', line1: null });
assert.deepEqual(Lcd.splitResult('1┘2'), { line2: '1┘2', exp: '', line1: null });
assert.deepEqual(Lcd.splitResult('FF'), { line2: 'FF', exp: '', line1: null });
assert.deepEqual(Lcd.splitResult(''), { line2: '', exp: '', line1: null });
assert.equal(Lcd.splitResult('3+4i').line1, '3+4i', 'complex values do not fit seven segments: use the dot-matrix line');
assert.equal(Lcd.splitResult('3+4i').line2, '');
assert.equal(Lcd.splitResult('5∠53.13010235').line1, '5∠53.13010235');
assert.equal(Lcd.splitResult('4i').line1, '4i');
assert.equal(Lcd.splitResult('Math ERROR').line1, 'Math ERROR');

// Every character the calculator can put in the top line has a dot-matrix glyph.
for (const ch of '0123456789+-×÷().,=<>?:→⇒◢≠≤≥²³√π°ʳᴇ┘ ∠') assert.ok(Lcd.hasGlyph(ch) || ch === '-', `glyph for ${ch}`);

// The indicator set mirrors the app state.
{
  const lit = Lcd.indicatorSet({ shifted: true, alpha: false, hyp: true, memory: true, store: false, recall: true,
    angleUnit: 'Rad', displayMode: 'Fix2', mode: 'CMPLX', display: true, program: 'P3', complexPart: 'real' });
  for (const name of ['S', 'hyp', 'M', 'RCL', 'R', 'FIX', 'CMPLX', 'Disp', 'P3', 'PRGM']) assert.ok(lit.has(name), `${name} lit`);
  for (const name of ['A', 'D', 'G', 'STO', 'SCI', 'SD', 'REG']) assert.ok(!lit.has(name), `${name} unlit`);
  const sci = Lcd.indicatorSet({ displayMode: 'Sci3', angleUnit: 'Deg', mode: 'SD' });
  assert.ok(sci.has('SCI') && sci.has('D') && sci.has('SD') && !sci.has('FIX'));
  const norm = Lcd.indicatorSet({ displayMode: 'Norm1', angleUnit: 'Gra', mode: 'COMP' });
  assert.ok(norm.has('G') && !norm.has('FIX') && !norm.has('SCI') && !norm.has('PRGM'));
}

// A recording canvas proves render() really paints the big digits and the dot matrix.
{
  const calls = { fillRect: 0, polygons: 0, arcs: 0 };
  const ctx = {
    setTransform() {}, createLinearGradient() { return { addColorStop() {} }; },
    fillRect() { calls.fillRect++; }, beginPath() {}, moveTo() {}, lineTo() { calls.polygons++; },
    closePath() {}, fill() {}, arc() { calls.arcs++; }, stroke() {}
  };
  const canvas = { getContext: () => ctx, parentElement: { dataset: {} }, width: 0, height: 0 };
  globalThis.window = { devicePixelRatio: 2 };
  const lcd = new Lcd.LCD(canvas);
  assert.equal(canvas.width, 588 * 2, 'the canvas backing store is the reference glass size at 2x');
  assert.equal(canvas.height, 245 * 2);
  lcd.render({ line1: '12+3', cursor: 4, line2: '0', indicators: new Set(['D']), exp: '' });
  assert.ok(calls.fillRect > 20, 'dot-matrix cells were painted');
  assert.ok(calls.polygons >= 12, 'seven-segment polygons were painted for the result digit');
  delete globalThis.window;
}

console.log('All LCD renderer tests passed.');
