const assert = require('node:assert/strict');
const Tokens = require('../js/tokens.js');
const Interpreter = require('../js/interpreter.js');
const { SCHOOL_PRESETS } = require('../js/presets.js');

assert.ok(SCHOOL_PRESETS.length >= 12, 'the school preset library should include the canonical programs');
const presetP7 = SCHOOL_PRESETS.find((preset) => preset.id === 'P7');
assert.ok(presetP7.code.includes('ᴇ−7'));
assert.equal(presetP7.bytes, 43);

// Source: Math Calculator/Programs/Group by MC,M-L,LQ, one DOCX per program.
// Byte counts are recomputed from the simulator token model. The source documents
// label P2 as 99 B and P10 as 155 B; their own row totals disagree with the token
// model, so the recomputed values are asserted here and the difference is reported.
const SOURCE_CATALOG = [
  { id: 'P1', title: 'Simultaneous Equations, Quadratic & Completing the Square', mode: 'CMPLX', bytes: 265 },
  { id: 'P2', title: 'Identities', mode: 'CMPLX', bytes: 96 },
  { id: 'P3', title: 'Scale of Map', mode: 'COMP', bytes: 63 },
  { id: 'P4', title: 'Linear Programming', mode: 'SD', bytes: 251 },
  { id: 'P5', title: 'Polynomial Division Deg 3+4', mode: 'COMP', bytes: 83 },
  { id: 'P6', title: 'Solving Simple Trigonometric Equations', mode: 'COMP', bytes: 306 },
  { id: 'P7', title: 'Change of Subject', mode: 'CMPLX', bytes: 43 },
  { id: 'P8', title: 'Circle-Line Intersection', mode: 'CMPLX', bytes: 244 },
  { id: 'P9', title: 'Sequences', mode: 'COMP', bytes: 154 },
  { id: 'P10', title: 'Logarithmic Transformation', mode: 'CMPLX', bytes: 161 },
  { id: 'P11', title: 'Rotation, Reflection, Equation of Straight Line', mode: 'COMP', bytes: 122 },
  { id: 'P12', title: 'Simplify Polynomials', mode: 'CMPLX', bytes: 245 },
  { id: 'Z-1', title: 'Polynomial Division Lite', mode: 'COMP', bytes: 63 },
  { id: 'Z-2', title: 'Percentage', mode: 'CMPLX', bytes: 259 },
  { id: 'Z-3', title: 'Polynomial Division Full', mode: 'COMP', bytes: 198 }
];

assert.deepEqual(
  SCHOOL_PRESETS.map((preset) => preset.id),
  SOURCE_CATALOG.map((entry) => entry.id),
  'the library follows P1–P12 then Z-1–Z-3'
);

const requiredFields = ['id', 'title', 'mode', 'angleUnit', 'code', 'bytes', 'inputGuide', 'sampleTests'];
const presetById = new Map();
for (const preset of SCHOOL_PRESETS) {
  for (const field of requiredFields) {
    assert.ok(Object.hasOwn(preset, field), `${preset.id || '(unknown preset)'} is missing ${field}`);
  }
  assert.equal(typeof preset.id, 'string');
  assert.equal(typeof preset.title, 'string');
  assert.equal(typeof preset.mode, 'string');
  assert.equal(typeof preset.angleUnit, 'string');
  assert.equal(typeof preset.code, 'string');
  assert.equal(preset.bytes, Tokens.countBytes(preset.code), `${preset.id} byte count must come from the calculator token model`);
  assert.ok(Array.isArray(preset.sampleTests), `${preset.id} sampleTests must be an array`);
  assert.ok(!presetById.has(preset.id), `duplicate preset id: ${preset.id}`);
  presetById.set(preset.id, preset);
}

for (const expected of SOURCE_CATALOG) {
  const preset = presetById.get(expected.id);
  assert.ok(preset, `missing source preset ${expected.id}`);
  assert.equal(preset.title, expected.title, `${expected.id} title follows the source document`);
  assert.equal(preset.mode, expected.mode, `${expected.id} mode follows the source document`);
  assert.equal(preset.bytes, expected.bytes, `${expected.id} recomputed bytes follow the source program`);
}

const coreIds = ['P1', 'P3', 'P4', 'P5', 'P8', 'P11', 'Z-1', 'Z-3'];
const exercised = new Set();
const failures = [];
for (const id of coreIds) {
  const preset = presetById.get(id);
  assert.ok(preset, `missing core preset ${id}`);
  for (const sample of preset.sampleTests) {
    if (!sample.expectedOutputs) continue;
    exercised.add(id);
    const result = Interpreter.runBatch(
      preset.code,
      preset.mode,
      preset.angleUnit,
      sample.inputs
    );
    const outputsMatch = JSON.stringify(result.outputs) === JSON.stringify(sample.expectedOutputs);
    const finalAnsMatch = sample.expectedFinalAns === undefined || result.finalAns === sample.expectedFinalAns;
    if (!result.ok || !outputsMatch || !finalAnsMatch) {
      failures.push({
        id,
        name: sample.name,
        inputs: sample.inputs,
        expectedOutputs: sample.expectedOutputs,
        ...(sample.expectedFinalAns === undefined ? {} : { expectedFinalAns: sample.expectedFinalAns }),
        checks: { outputsMatch, finalAnsMatch },
        actual: { ok: result.ok, outputs: result.outputs, finalAns: result.finalAns, error: result.error }
      });
    }
  }
}

assert.ok(exercised.size >= 8, `expected real end-to-end cases for at least 8 core presets; got ${[...exercised].join(', ')}`);
assert.deepEqual(failures, [], `school program regressions:\n${JSON.stringify(failures, null, 2)}`);

// P4 must also cover all 4-constraint vertex pairs (including 1st & 4th constraint intersection).
{
  const p4 = presetById.get('P4');
  assert.match(p4.inputGuide, /Objective.*first/i, 'P4 guide must tell users to enter the objective first');
  assert.match(p4.inputGuide, /ax\+by\+c\s*≤\s*0/i, 'P4 guide must document ax+by+c <= 0');
  const fourIneq = Interpreter.runBatch(
    p4.code, p4.mode, p4.angleUnit,
    ['8', '-6', '11', '-1', '0', '0', '0', '-1', '0', '1', '0', '-2', '0', '1', '-2']
  );
  assert.equal(fourIneq.ok, true);
  assert.deepEqual(fourIneq.outputs, ['-1']);
  assert.equal(fourIneq.finalAns, '27');
}

console.log(`School preset end-to-end tests passed (${SCHOOL_PRESETS.length} presets; ${exercised.size} core programs).`);
