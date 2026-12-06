const assert = require('node:assert/strict');
const Engine = require('../js/math_engine.js');
const Interpreter = require('../js/interpreter.js');

function run(code, inputs = [], maxSteps = 50000, mode = 'COMP', angleUnit = 'Deg') {
  return Interpreter.runBatch(code, mode, angleUnit, inputs, maxSteps);
}

// Inputs evaluate as expressions, update both the requested variable and Ans,
// while ◢ pauses only the current result.
{
  const result = run('?→A:?→B:A+B◢A−B', [7, 3]);
  assert.equal(result.ok, true);
  assert.deepEqual(result.outputs, ['10']);
  assert.equal(result.finalAns, '4');
  assert.equal(result.vars.A, 7);
  assert.equal(result.vars.B, 3);
  assert.equal(result.vars.Ans, 4);
  assert.ok(result.steps > 0);
}

// The batch runner must also support a caller driving pauses explicitly.
{
  const state = Engine.createState();
  const runner = new Interpreter.ProgramRunner(Interpreter.compileProgram('?→A:A×2◢'), state);
  assert.deepEqual(runner.stepUntilPause(), { status: 'INPUT', promptVar: 'A', steps: 1 });
  runner.submitInput('3+4');
  assert.equal(state.vars.A, 7);
  assert.equal(state.vars.Ans, 7);
  assert.deepEqual(runner.stepUntilPause(), { status: 'DISPLAY', displayValue: '14', steps: 2 });
  runner.continueDisplay();
  assert.equal(runner.stepUntilPause().status, 'DONE');
}
{
  const result = run('π→D:?→D:D◢', ['']);
  assert.deepEqual(result.outputs, ['3.141592654']);
  assert.equal(result.vars.D, Math.PI);
  assert.equal(result.vars.Ans, Math.PI);
  assert.deepEqual(run('π→D:?→D:D◢', ['   ']).outputs, ['3.141592654']);
}

// If/Then/Else and nested If blocks execute only their selected branch.
assert.deepEqual(run('?→A:If A>0:Then 10◢:Else 20◢:IfEnd', [5]).outputs, ['10']);
assert.deepEqual(run('?→A:If A>0:Then 10◢:Else 20◢:IfEnd', [-2]).outputs, ['20']);
const nestedIf = '?→A:If A>0:Then If A>3:Then 1◢:Else 2◢:IfEnd:Else 3◢:IfEnd';
assert.deepEqual(run(nestedIf, [5]).outputs, ['1']);
assert.deepEqual(run(nestedIf, [2]).outputs, ['2']);
assert.deepEqual(run(nestedIf, [-1]).outputs, ['3']);

// Single-line conditionals run or skip the following action up to a boundary.
assert.deepEqual(run('?→A:A>0⇒1◢A≤0⇒2◢', [5]).outputs, ['1']);
assert.deepEqual(run('?→A:A>0⇒1◢A≤0⇒2◢', [0]).outputs, ['2']);
assert.deepEqual(run('?→A:A⇒1◢', ['0┘1']).outputs, []);

const chained = '?→A:?→B:A>0⇒B>0⇒1◢:2◢';
assert.deepEqual(run(chained, [1, 1]).outputs, ['1', '2']);
assert.deepEqual(run(chained, [1, 0]).outputs, ['2']);
assert.deepEqual(run(chained, [0, 1]).outputs, ['2']);
assert.deepEqual(run('?→A:A>0⇒A<5⇒Goto 1:9◢:Lbl 1:7◢', [3]).outputs, ['7']);
assert.deepEqual(run('?→A:A>0⇒A<5⇒Goto 1:9◢:Lbl 1:7◢', [8]).outputs, ['9', '7']);
assert.deepEqual(run('?→A:A⇒A+1⇒Ans+1◢', [4]).outputs, ['6']);
{
  const state = Engine.createState('CMPLX');
  state.vars.Ans = { re: 1, im: 1 };
  const runner = new Interpreter.ProgramRunner(
    Interpreter.compileProgram('Ans≠Conjg(Ans⇒1◢'), state
  );
  assert.deepEqual(runner.stepUntilPause(), { status: 'DISPLAY', displayValue: '1', steps: 3 });
}
assert.deepEqual(run('√(Abs(-9◢').outputs, ['3']);
assert.deepEqual(run('If 1:Then 5◢:Else 6').outputs, ['5']);
assert.equal(run('If 0:Then 5◢:Else 6').finalAns, '6');

// For loops honor inclusive bounds and negative steps.
assert.deepEqual(run('For 1→A To 3:A◢:Next').outputs, ['1', '2', '3']);
assert.deepEqual(run('For 3→A To 1 Step -1:A◢:Next').outputs, ['3', '2', '1']);
assert.deepEqual(run('1┘2 DT:n◢Σx◢', [], 50000, 'SD').outputs, ['1', '0.5']);
assert.deepEqual(run('For 1→A To 2 Step 1┘2:A◢:Next').outputs, ['1', '1.5', '2']);
assert.deepEqual(run('For 1→A To A+2:A◢:Next').outputs, ['1', '2', '3']);

// While loops re-evaluate their conditions; Break exits the innermost loop.
{
  const result = run('?→A:While A<3:A+1→A:WhileEnd:A◢', [0]);
  assert.equal(result.ok, true);
  assert.deepEqual(result.outputs, ['3']);
  assert.equal(result.vars.A, 3);
}
{
  const result = run('While 1:A+1→A:Break:WhileEnd:A◢');
  assert.equal(result.ok, true);
  assert.deepEqual(result.outputs, ['1']);
  assert.equal(result.vars.A, 1);
}

// Labels and gotos loop with clean block unwinding; missing labels are Go ERROR.
assert.deepEqual(run('Lbl 1:A+1→A:If A<3:Then Goto 1:IfEnd:A◢').outputs, ['3']);
assert.deepEqual(run('While 1:A+1→A:Goto 2:WhileEnd:Lbl 2:A◢').outputs, ['1']);
const missingLabel = run('Goto 9');
assert.equal(missingLabel.ok, false);
assert.equal(missingLabel.error, 'Go ERROR');

// : and ◢ both end expressions; DISPLAY can occur in the middle of a program.
{
  const result = run('?→A:?→B:A◢B÷2÷A◢−Ans→X', [4, 12]);
  assert.equal(result.ok, true);
  assert.deepEqual(result.outputs, ['4', '1.5']);
  assert.equal(result.vars.X, -1.5);
  assert.equal(result.finalAns, '-1.5');
}

// Calculator commands update the shared engine state.
{
  const state = Engine.createState('SD');
  const runner = new Interpreter.ProgramRunner(
    Interpreter.compileProgram('ClrStat:5 DT:7 DT:n◢'), state
  );
  const pause = runner.stepUntilPause();
  assert.equal(pause.status, 'DISPLAY');
  assert.equal(pause.displayValue, '2');
  assert.equal(state.stat.length, 2);
}
{
  const result = run('?→A:?→B:A>0⇒A,B DT:n◢', [1, 2], 50000, 'REG');
  assert.equal(result.ok, true);
  assert.deepEqual(result.outputs, ['1']);
  assert.equal(result.vars.Ans, 1);
}
assert.equal(run('Fix 2:1÷3◢Norm 1').outputs[0], '0.33');
assert.equal(run('Rad:π◢', [], 50000, 'COMP', 'Deg').outputs[0], '3.141592654');
assert.deepEqual(run('1◢Rad:sin(π÷2)◢').outputs, ['1', '1']);
assert.deepEqual(run('1⇒Rad:sin(π÷2)◢').outputs, ['1']);
assert.equal(run('Hex:15◢', [], 50000, 'BASE').outputs[0], 'F');

// maxSteps yields instead of monopolizing the event loop; abort is immediate.
{
  const state = Engine.createState();
  const runner = new Interpreter.ProgramRunner(
    Interpreter.compileProgram('While 1:A+1→A:WhileEnd'), state
  );
  assert.deepEqual(runner.stepUntilPause(200), { status: 'YIELD', steps: 200 });
  runner.abort();
  assert.equal(runner.stepUntilPause().status, 'DONE');
}
{
  const runner = new Interpreter.ProgramRunner(
    Interpreter.compileProgram('A+1→A'), Engine.createState()
  );
  assert.deepEqual(runner.stepUntilPause(1), { status: 'DONE', steps: 1 });
}
assert.equal(run('While 1:A+1→A:WhileEnd', [], 200).ok, false);

// Task 2: errors carry the source offset of the failing statement.
{
  let caught;
  try { Interpreter.compileProgram('?→A:\n?→'); } catch (error) { caught = error; }
  assert.equal(caught.message, 'Syntax ERROR');
  assert.equal(caught.at, 5, 'points at the second ?');

  caught = null;
  try { Interpreter.compileProgram('For 1→A To 3:A'); } catch (error) { caught = error; }
  assert.equal(caught.at, 0, 'an unclosed For points at the For');

  caught = null;
  try { Interpreter.compileProgram('1:IfEnd'); } catch (error) { caught = error; }
  assert.equal(caught.at, 2);

  const compiled = Interpreter.compileProgram('?→A:A+1◢');
  assert.deepEqual(compiled.instructions.map((instruction) => instruction.pos), [0, 4, 4]);

  const missing = run('1:Goto 9');
  assert.equal(missing.ok, false);
  assert.equal(missing.errorAt, 2, 'Go ERROR points at the Goto');

  const math = run('?→A:\nA÷0', [1]);
  assert.equal(math.ok, false);
  assert.equal(math.error, 'Math ERROR');
  assert.equal(math.errorAt, 5, 'Math ERROR points at the failing statement');

  const syntax = run('1:2+*');
  assert.equal(syntax.ok, false);
  assert.equal(syntax.errorAt, 4, 'engine syntax errors point at the offending token');

  const input = run('?→A:A◢', ['*']);
  assert.equal(input.ok, false);
  assert.equal(input.errorAt, 0, 'a bad ?-input points at the ? statement');

  const compileFail = run('?→');
  assert.equal(compileFail.ok, false);
  assert.equal(compileFail.errorAt, 0);

  const runner = new Interpreter.ProgramRunner(Interpreter.compileProgram('Goto 9'), Engine.createState());
  const failed = runner.stepUntilPause();
  assert.equal(failed.status, 'ERROR');
  assert.equal(failed.at, 0);
  assert.equal(runner.stepUntilPause().at, 0, 'the position survives repeated polling');
}

console.log('All interpreter tests passed.');
