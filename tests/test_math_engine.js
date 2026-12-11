const assert = require('node:assert/strict');
const Tokens = require('../js/tokens.js');
const Engine = require('../js/math_engine.js');

function close(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${actual} to be within ${tolerance} of ${expected}`);
}

function numeric(value) {
  if (typeof value === 'number') return value;
  if (value && typeof value.num === 'number' && typeof value.den === 'number') return value.num / value.den;
  if (value && typeof value.re === 'number' && typeof value.im === 'number' && value.im === 0) return value.re;
  assert.fail(`expected a real numeric value, got ${JSON.stringify(value)}`);
}

function run(expression, state) {
  return Engine.evaluateExpression(expression, state);
}

function resultNumber(expression, state, expected, tolerance) {
  close(numeric(run(expression, state).value), expected, tolerance);
}

// The 10^( key (and typing 10^( ) is one token and still evaluates as a power of ten.
assert.equal(Engine.evaluateExpression('10^(2)', Engine.createState()).value, 100);
assert.equal(Engine.evaluateExpression('10^(25', Engine.createState()).value, 1e25);
assert.equal(Engine.evaluateExpression('2×10^(3)', Engine.createState()).value, 2000);
assert.equal(Engine.evaluateExpression('10^(-2)', Engine.createState()).value, 0.01);

// Task 2: Syntax ERROR carries the character offset of the offending token.
{
  const probe = Engine.createState();
  const errorAt = (expression) => {
    try { Engine.evaluateExpression(expression, probe); } catch (error) { return error.at; }
    return 'no error';
  };
  assert.equal(errorAt('1+*'), 2);
  assert.equal(errorAt('1+'), 2, 'running out of input points just after the last token');
  assert.equal(errorAt('2)'), 1, 'a stray token after a complete expression');
  assert.equal(errorAt('3→E'), 2);
  assert.equal(errorAt('1: 2+*'), 5, 'offsets are relative to the whole expression');
  assert.equal(errorAt('sin(30)+*'), 8, 'merged function tokens keep their offsets');
}

const state = Engine.createState();
assert.equal(state.mode, 'COMP');
assert.equal(state.angleUnit, 'Deg');
assert.deepEqual(Object.keys(state.vars).sort(), ['A', 'Ans', 'B', 'C', 'D', 'M', 'X', 'Y'].sort());

state.vars.A = 5;
resultNumber('1÷2A', state, 0.1);
state.vars.M = 2;
resultNumber('180M+1', state, 361);
resultNumber('−2²', state, -4);
resultNumber('(−2)²', state, 4);
resultNumber('tan⁻¹ 1', state, 45);
state.vars.Y = 9;
resultNumber('√Y', state, 3);
state.vars.D = 2;
state.vars.Y = 3;
resultNumber('D³Y', state, 24);
resultNumber('7!', state, 5040);
resultNumber('sin 30', state, 0.5);
resultNumber('log 100', state, 2);
resultNumber('ln e', state, 1);
assert.equal(typeof run('Ran#', state).value, 'number');
close(numeric(run('e^(2)', state).value), Math.exp(2));
close(numeric(run('e^(1+1)', state).value), Math.exp(2));
close(numeric(run('e^2', state).value), Math.exp(2));
close(numeric(run('2e^(2)', state).value), 2 * Math.exp(2));
close(numeric(run('e^(1)e^(2)', state).value), Math.exp(3));
close(numeric(run('ᴇ6', state).value), 1e6);
close(numeric(run('ᴇ−7', state).value), 1e-7, 1e-20);
close(numeric(run('ᴇ(–)3', state).value), 1e-3, 1e-15);
state.vars.D = 2;
close(numeric(run('ᴇ6D', state).value), 2000000);
close(numeric(run('ᴇ4(2)', state).value), 20000);
resultNumber('2sin(30)', state, 1);
resultNumber('(A+1)(B+1)', state, 6);
resultNumber('log(2, 8)', state, 3);
resultNumber('3ˣ√(8)', state, 2);

run('Fix 0', state);
assert.equal(state.displayMode, 'Fix');
assert.equal(state.displayDigits, 0);
resultNumber('Rnd(3.6)', state, 4);
assert.equal(typeof run('Rnd(3┘2)', state).value, 'number');
resultNumber('Rnd(3┘2)', state, 2);
state.vars.X = 6;
state.vars.M = 3;
resultNumber('X÷M=Rnd(X÷M)', state, 1);
state.vars.X = 7;
resultNumber('X÷M=Rnd(X÷M)', state, 0);
run('Norm 1', state);
assert.equal(state.displayMode, 'Norm1');
resultNumber('Rnd(1.234567890123)', state, 1.23456789, 1e-12);
run('Fix 2', state);
assert.equal(run('1.2', state).formatted, '1.20');
run('Sci 2', state);
assert.equal(run('1.2', state).formatted, '1.20×10^0');
run('Norm 1', state);

const halfAndThird = run('1┘2+1┘3', state);
assert.equal(halfAndThird.value.kind, 'frac');
assert.equal(Engine.formatValue(halfAndThird.value, state, true), '5┘6');
assert.equal(halfAndThird.formatted, '0.8333333333');
const improper = run('7┘3', state);
assert.equal(Engine.formatValue(improper.value, state, true), '2┘1┘3');
assert.equal(Engine.formatValue(improper.value, state, true, 'improper'), '7┘3');
assert.equal(Engine.formatValue(run('−7┘3', state).value, state, true, 'improper'), '−7┘3');
assert.equal(Engine.formatValue(run('6┘3', state).value, state, true, 'improper'), '2');
assert.equal(Engine.formatValue(run('2┘3', state).value, state, true, 'improper'), '2┘3');
assert.throws(() => run('1┘0', state), /Math ERROR/);
const tooLargeNumerator = run('10000000000┘1', state).value;
assert.equal(typeof tooLargeNumerator, 'number');
close(numeric(tooLargeNumerator), 10000000000);
const unsafeDenominator = run('1┘9007199254740992', state).value;
assert.equal(typeof unsafeDenominator, 'number');
close(numeric(unsafeDenominator), 1 / 9007199254740992, 1e-30);
const largeAdd = run('9000000000┘1+9000000000┘1', state).value;
assert.equal(typeof largeAdd, 'number');
close(numeric(largeAdd), 18000000000);
const largeSubtract = run('9000000000┘1−(−9000000000┘1)', state).value;
assert.equal(typeof largeSubtract, 'number');
close(numeric(largeSubtract), 18000000000);
const unsafeProduct = run('9000000000┘1×9000000000┘1', state).value;
assert.equal(typeof unsafeProduct, 'number');
close(numeric(unsafeProduct), 81000000000000000000, 20000);
const largeQuotient = run('9000000000┘1÷1┘2', state).value;
assert.equal(typeof largeQuotient, 'number');
close(numeric(largeQuotient), 18000000000);
const boundedAdd = run('1┘100+1┘101', state).value;
assert.equal(typeof boundedAdd, 'number');
close(numeric(boundedAdd), 1 / 100 + 1 / 101);
const boundedSubtract = run('1┘100−1┘101', state).value;
assert.equal(typeof boundedSubtract, 'number');
close(numeric(boundedSubtract), 1 / 100 - 1 / 101);
const boundedProduct = run('1┘101×1┘101', state).value;
assert.equal(typeof boundedProduct, 'number');
close(numeric(boundedProduct), 1 / 10201);
const boundedQuotient = run('1┘9998÷2┘9999', state).value;
assert.equal(typeof boundedQuotient, 'number');
close(numeric(boundedQuotient), 9999 / 19996);
close(numeric(run('1┘10000+1┘2', state).value), 0.5001);
const multiStatementFraction = run('1┘2:1┘2+1┘3', state);
assert.equal(multiStatementFraction.fractionFormatted, '5┘6');
assert.equal(multiStatementFraction.value.kind, 'frac');

const schoolPresetState = Engine.createState();
const presetFirstResult = run('2→A:3→B:-2→M:1→Y:A┘Y', schoolPresetState);
assert.equal(schoolPresetState.vars.Ans.kind, 'frac');
assert.equal(numeric(presetFirstResult.value), 2);
const presetSecondResult = run('(B−AnsM)┘Y', schoolPresetState);
assert.equal(numeric(presetSecondResult.value), 7);

const fractionOpsState = Engine.createState();
fractionOpsState.vars.A = run('1┘2', fractionOpsState).value;
close(numeric(run('A^2', fractionOpsState).value), 0.25);
const fractionPolarState = Engine.createState();
close(numeric(run('Pol(3┘2,4┘2)', fractionPolarState).value), 2.5);
close(numeric(run('Rec(2,60┘1)', fractionPolarState).value), 1);

const stored = run('12→A', state);
assert.equal(numeric(state.vars.A), 12);
assert.equal(numeric(state.vars.Ans), 12);
assert.equal(numeric(stored.value), 12);
state.vars.M = 10;
run('3 M+', state);
assert.equal(numeric(state.vars.M), 13);
assert.equal(numeric(state.vars.Ans), 3);
run('M+', state);
assert.equal(numeric(state.vars.M), 16);

Engine.clearMemory(state);
for (const name of ['A', 'B', 'C', 'D', 'X', 'Y', 'M', 'Ans']) assert.equal(numeric(state.vars[name]), 0);

const cmplx = Engine.createState('CMPLX');
const complexExp = run('e^(1+2i)', cmplx).value;
close(complexExp.re, Math.exp(1) * Math.cos(2));
close(complexExp.im, Math.exp(1) * Math.sin(2));
let complexResult = run('(1+2i)(3−4i)', cmplx);
assert.equal(complexResult.formatted, '11+2i');
complexResult = run('Conjg(3+4i)', cmplx);
assert.equal(complexResult.formatted, '3−4i');
assert.equal(run('Abs(3+4i)', cmplx).formatted, '5');
assert.equal(run('arg(1+i)', cmplx).formatted, '45');
assert.equal(run('2∠30', cmplx).formatted, '1.732050808+i');
assert.equal(run('√(-4)', cmplx).formatted, '2i');
assert.throws(() => run('√(-4)', Engine.createState('COMP')), /Math ERROR/);

const sd = Engine.createState('SD');
Engine.addStatData(sd, 10);
Engine.addStatData(sd, 20);
Engine.addStatData(sd, 30);
assert.equal(numeric(run('n', sd).value), 3);
assert.equal(numeric(run('x̄', sd).value), 20);
assert.equal(numeric(run('minX', sd).value), 10);
assert.equal(numeric(run('maxX', sd).value), 30);
assert.equal(numeric(run('Med', sd).value), 20);
Engine.clearStat(sd);
assert.equal(sd.stat.length, 0);

const reg = Engine.createState('REG');
Engine.addStatData(reg, 1, 2);
Engine.addStatData(reg, 2, 4);
Engine.addStatData(reg, 3, 6);
close(numeric(run('a', reg).value), 0);
close(numeric(run('b', reg).value), 2);
close(numeric(run('r', reg).value), 1);

const base = Engine.createState('BASE');
resultNumber('10 And 12', base, 8);
run('Hex', base);
assert.equal(run('A+5', base).formatted, 'F');

const polar = Engine.createState();
assert.equal(numeric(run('Pol(3, 4)', polar).value), 5);
close(numeric(polar.vars.X), 5);
close(numeric(polar.vars.Y), 53.1301023542, 1e-8);
assert.equal(run('Rec(5, 53.1301023542)', polar).formatted, '3');

const tokenInput = Tokens.tokenize('2+3');
assert.equal(numeric(Engine.evaluateExpression(tokenInput, state).value), 5);

const radianPi = Engine.createState();
resultNumber('πr', radianPi, 180, 1e-9);
const radianPiRad = Engine.createState('COMP', 'Rad');
close(numeric(run('πr', radianPiRad).value), Math.PI, 1e-9);

// Casio 15-digit decimal (BCD-style) arithmetic avoids binary64 drift in M+9%→M and 50M=Rnd(50M).
{
  const bcd = Engine.createState('SD');
  run('Fix 0', bcd);
  bcd.vars.M = 799939989;
  for (let i = 0; i < 4; i++) run('M+9%→M', bcd);
  assert.equal(bcd.vars.M, 799939989.36);
  assert.equal(numeric(run('50M=Rnd(50M)', bcd).value), 1);
  run('Norm 1', bcd);
}

console.log('All expression-engine tests passed.');
