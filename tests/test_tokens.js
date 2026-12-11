const assert = require('node:assert/strict');
const Tokens = require('../js/tokens.js');

// ':' and '◢' each cost one byte under the referenced fx50 checker model.
assert.equal(Tokens.countBytes('?→A:?→B:A+B◢'), 12);
assert.equal(Tokens.countBytes('180M+1'), 6);
assert.equal(Tokens.countBytes('10→M+'), 4);
assert.equal(Tokens.countBytes('1E3'), 3);
assert.equal(Tokens.countBytes('1E(–)7'), 4);
assert.equal(Tokens.countBytes('8E−5'), 4, 'a capital E with a true minus is one EXP number');
assert.equal(Tokens.checkCompliance('8E−5', 'COMP').ok, true,
  'Program Studio accepts a capital E as the small EXP E, including with a true minus');
assert.equal(Tokens.checkCompliance('?→E:E+1', 'COMP').ok, false,
  'a standalone E is still a forbidden variable');
const radiansMarker = Tokens.tokenize('πʳ');
assert.deepEqual(radiansMarker.map((token) => token.text), ['π', 'ʳ']);
assert.notEqual(radiansMarker[1].kind, 'unknown');

const spacedTokens = Tokens.tokenize('M + 1 E 3');
assert.deepEqual(spacedTokens.map((token) => token.text), ['M', '+', '1', 'E', '3']);
assert.equal(Tokens.countBytes('M +'), 1, 'whitespace is ignored, so a trailing M + is the one-byte memory key (as in code_diff_visualizer.html)');
assert.deepEqual(spacedTokens.map((token) => token.pos), [0, 2, 4, 6, 8]);
const offsetTokens = Tokens.tokenize('  M +');
assert.deepEqual(offsetTokens.map((token) => token.pos), [2], 'M + is one memory key; its position is the M');
const unicodeMemoryKey = Tokens.tokenize('10→M−');
assert.equal(unicodeMemoryKey.at(-1).text, 'M−');
assert.equal(Tokens.countBytes('10→M−'), 4);

const nestedLoops = Tokens.checkCompliance('For 1→A To 2:While 1:WhileEnd:Next', 'COMP');
assert.equal(nestedLoops.ok, false);
assert.match(nestedLoops.fails.join(' '), /nested loop/i);

assert.equal(Tokens.checkCompliance('If 1:Else:Then:IfEnd', 'COMP').ok, false);
assert.equal(Tokens.checkCompliance('If 1:Then:Else:Else:IfEnd', 'COMP').ok, false);
assert.equal(Tokens.checkCompliance('If 1:Then:Else:IfEnd', 'COMP').ok, true);

const fixWithoutNorm = Tokens.checkCompliance('Fix 0:A÷B=Rnd(A÷B)⇒888◢', 'COMP');
assert.equal(fixWithoutNorm.ok, false);
assert.match(fixWithoutNorm.fails.join(' '), /Norm 1/);

const forbiddenVariable = Tokens.checkCompliance('?→E:E+1', 'COMP');
assert.equal(forbiddenVariable.ok, false);
assert.match(forbiddenVariable.fails.join(' '), /E/);

assert.equal(Tokens.checkCompliance('?→A:Conjg(A)', 'COMP').ok, false);
assert.equal(Tokens.checkCompliance('?→A:Conjg(A)', 'CMPLX').ok, true);

const overCapacity = Tokens.checkCompliance('?→A:A+1', 'COMP', 675, false);
assert.equal(overCapacity.ok, false);
const allowedOverCapacity = Tokens.checkCompliance('?→A:A+1', 'COMP', 675, true);
assert.equal(allowedOverCapacity.ok, true);
assert.ok(allowedOverCapacity.warns.length > 0);

assert.ok(Array.isArray(Tokens.SYMBOL_PALETTE));
assert.ok(Tokens.SYMBOL_PALETTE.length > 0);
for (const symbol of Tokens.SYMBOL_PALETTE) {
  assert.ok('category' in symbol);
  assert.ok('label' in symbol);
  assert.ok('insert' in symbol);
  assert.ok('desc' in symbol);
}

assert.deepEqual(Tokens.tokenize('πr').map((token) => token.text), ['π', 'ʳ'],
  'a plain r after π is the radian mark, not the REG correlation coefficient');
assert.equal(Tokens.checkCompliance('?→C:πr→B', 'COMP').ok, true,
  'πr is accepted in COMP mode as the radian mark');
assert.equal(Tokens.checkCompliance('?→C:r', 'REG').ok, true,
  'a standalone r stays the REG correlation coefficient');

assert.ok(Tokens.SYMBOL_PALETTE.some((symbol) => symbol.insert === 'ʳ'),
  'the symbol palette offers the radian mark used by trig programs such as P6');

// Task 1: positions and byte ranges for compliance issues.
{
  const where = Tokens.locate('?→A:\nsin(B', 5);
  assert.equal(where.line, 2);
  assert.equal(where.column, 1);
  assert.equal(where.start, 5);
  assert.equal(where.end, 9, 'a sin( token spans four characters');
  assert.equal(where.byteStart, 5, '?→A: is four bytes, so sin( starts at byte 5');
  assert.equal(where.byteEnd, 5, 'sin( is one byte');

  const forbidden = Tokens.checkCompliance('?→E:1', 'COMP');
  assert.ok(Array.isArray(forbidden.issues));
  assert.equal(forbidden.issues[0].severity, 'fail');
  assert.equal(forbidden.issues[0].start, 2);
  assert.equal(forbidden.issues[0].line, 1);
  assert.equal(forbidden.issues[0].byteStart, 3);

  const nested = Tokens.checkCompliance('For 1→A To 2:While 1:WhileEnd:Next', 'COMP');
  const nestedIssue = nested.issues.find((issue) => /nested loop/i.test(issue.message));
  assert.equal(nestedIssue.start, 'For 1→A To 2:'.length, 'points at the inner While');

  const fix = Tokens.checkCompliance('1:Fix 0:2', 'COMP');
  const fixIssue = fix.issues.find((issue) => /Norm 1/.test(issue.message));
  assert.equal(fixIssue.start, 2, 'points at Fix');

  const capacity = Tokens.checkCompliance('?→A:A+1', 'COMP', 675, false);
  const capacityIssue = capacity.issues.find((issue) => /Total capacity/.test(issue.message));
  assert.equal(capacityIssue.start, -1, 'whole-program issues are not tied to a place');

  const multi = Tokens.checkCompliance('\n  ?→E:?→F', 'COMP');
  assert.equal(multi.issues.filter((issue) => /Forbidden variables/.test(issue.message)).length, 2,
    'every occurrence is reported');
  assert.equal(multi.issues[0].line, 2);
  assert.equal(multi.issues[0].column, 5);
  for (const message of multi.fails) assert.equal(typeof message, 'string');
}

// Byte counts follow code_diff_visualizer.html (the school reference counter).
{
  const sample = '1+i→X:ᴇ3→A:A²→B:Fix 0:?→M:?→Y:YM–:Rnd(M÷B→C:BC\n' +
    'M–:Rnd(M÷A→D:ADM–:Norm 1:C=0⇒iD→C:CConjg(D:Ans–Conjg(Ans→Y:CConjg(\n' +
    'M÷Y:Ans+Conjg(Ans◢MConjg(D÷Y:Ans+Conjg(Ans';
  assert.equal(Tokens.countBytes(sample), 99, 'M followed by an en dash is M and a minus: two bytes, not one memory key');
  assert.equal(Tokens.countBytes('YM–:'), 4);
  assert.equal(Tokens.countBytes('YM-:'), 3, 'a hyphen after M is still the M- memory key');
  assert.equal(Tokens.countBytes('YM−:'), 3, 'a true minus sign after M is still the M- memory key');
  assert.equal(Tokens.countBytes('10^(2)'), 3, '10^( is one key');
  assert.equal(Tokens.countBytes('Deg:Rad:Gra'), 5, 'angle commands are one byte each');
  assert.equal(Tokens.countBytes('Conj\ng(A'), 2, 'a keyword broken by a line wrap is still one token');
  assert.equal(Tokens.countBytes('If A\nThen\nIfEnd'), 4);
  assert.equal(Tokens.countBytes('M + 1 E 3'), 5, 'spaces still separate ordinary tokens');
  assert.deepEqual(Tokens.tokenize('Conj\ng(A').map((token) => [token.text, token.pos]), [['Conjg(', 0], ['A', 7]]);
}

// Task 5: grouped, mode-aware symbol palette.
{
  assert.ok(Tokens.SYMBOL_PALETTE.length >= 100, `palette has ${Tokens.SYMBOL_PALETTE.length} symbols`);
  const modes = ['COMP', 'CMPLX', 'BASE', 'SD', 'REG'];
  const texts = (mode) => Tokens.symbolsForMode(mode).map((item) => item.insert);
  assert.ok(texts('COMP').includes('sin('));
  assert.ok(!texts('COMP').includes('Σx'), 'SD symbols are hidden in COMP');
  assert.ok(texts('SD').includes('Σx'));
  assert.ok(!texts('SD').includes('Σy'), 'REG-only symbols are hidden in SD');
  assert.ok(texts('REG').includes('Σy'));
  assert.ok(texts('CMPLX').includes('Conjg('));
  assert.ok(!texts('COMP').includes('Conjg('));
  assert.ok(texts('BASE').includes('And'));
  assert.ok(!texts('COMP').includes('And'));
  assert.ok(texts('COMP').includes('Norm 1'));
  assert.ok(texts('COMP').includes('ʳ'));

  // Lone block keywords legitimately fail construct checks; only mode, variable and character rejections matter here.
  const harmful = /Forbidden|Unknown|Unsupported|Invalid|-only tokens/;
  const categories = new Set();
  for (const mode of modes) {
    for (const item of Tokens.symbolsForMode(mode)) {
      categories.add(item.category);
      assert.equal(typeof item.category, 'string');
      const report = Tokens.checkCompliance(item.insert, mode);
      const bad = report.fails.filter((message) => harmful.test(message));
      assert.deepEqual(bad, [], `${JSON.stringify(item.insert)} must be accepted in ${mode}`);
      assert.ok(!Tokens.tokenize(item.insert).some((token) => token.kind === 'unknown'),
        `${JSON.stringify(item.insert)} tokenizes cleanly`);
    }
  }
  assert.ok(categories.size >= 8, `palette is grouped into ${categories.size} categories`);
  assert.equal(new Set(Tokens.SYMBOL_PALETTE.map((item) => `${item.category}|${item.insert}`)).size,
    Tokens.SYMBOL_PALETTE.length, 'no duplicate entries within a category');
}

assert.deepEqual(
  Tokens.tokenize('M+ᴇ(–)3').map((token) => token.text),
  ['M', '+', 'ᴇ', '(–)', '3'],
  'M+ followed by EXP tokenises as M plus EXP'
);

console.log('All tokenization and compliance tests passed.');
