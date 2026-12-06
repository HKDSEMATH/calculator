(function (root, factory) {
  const Tokens = typeof module !== 'undefined' && module.exports
    ? require('./tokens.js')
    : root && root.FX50 && root.FX50.Tokens;
  const MathEngine = typeof module !== 'undefined' && module.exports
    ? require('./math_engine.js')
    : root && root.FX50 && root.FX50.MathEngine;
  const api = factory(Tokens, MathEngine);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.FX50 = root.FX50 || {};
    root.FX50.Interpreter = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Tokens, MathEngine) {
  'use strict';

  const VARIABLES = new Set(['A', 'B', 'C', 'D', 'X', 'Y', 'M']);
  const CLOSERS = new Set(['Then', 'Else', 'IfEnd', 'Next', 'WhileEnd', 'DT']);
  const EXPRESSION_BOUNDARIES = new Set([':', '◢', '⇒', ...CLOSERS]);

  function syntaxError(at) {
    const error = new Error('Syntax ERROR');
    if (Number.isFinite(at)) error.at = at;
    return error;
  }

  function tokenText(tokens, index) {
    return tokens[index] && tokens[index].text;
  }

  function numericValue(value) {
    if (value && typeof value === 'object') {
      if (value.kind === 'frac') return Number(value.num) / Number(value.den);
      if (value.kind === 'real') return Number(value.value ?? value.real ?? value.re ?? value.num);
      if (value.kind === 'base') return Number(value.value ?? value.decimal ?? value.num);
    }
    return Number(value);
  }

  function isOpening(token) {
    return token === '(' || (typeof token === 'string' && token.endsWith('('));
  }

  function splitTopLevel(tokens, delimiter) {
    const parts = [];
    let start = 0;
    let depth = 0;
    for (let i = 0; i < tokens.length; i++) {
      const text = tokens[i].text;
      if (isOpening(text)) depth++;
      else if (text === ')') depth = Math.max(0, depth - 1);
      else if (text === delimiter && depth === 0) {
        parts.push(tokens.slice(start, i));
        start = i + 1;
      }
    }
    parts.push(tokens.slice(start));
    return parts;
  }

  function normalizeModeCommands(source, rawTokens) {
    const result = [];
    const names = ['Deg', 'Rad', 'Gra'];
    for (let i = 0; i < rawTokens.length; i++) {
      const token = rawTokens[i];
      const previous = result[result.length - 1];
      const atStatementStart = !previous || previous.text === ':' ||
        ['◢', '⇒', 'Then', 'Else', 'IfEnd', 'Next', 'WhileEnd'].includes(previous.text);
      let merged = false;
      if (atStatementStart) {
        for (const name of names) {
          const chars = [...name];
          const next = rawTokens.slice(i, i + chars.length);
          let after = token.pos + name.length;
          while (after < source.length && /\s/.test(source[after])) after++;
          const boundary = after === source.length || [':', '◢'].includes(source[after]);
          if (boundary && source.startsWith(name, token.pos) && next.length === chars.length &&
              next.every((part, offset) => part.text === chars[offset] && part.pos === token.pos + offset)) {
            result.push({ text: name, size: 1, kind: 'command', pos: token.pos });
            i += chars.length - 1;
            merged = true;
            break;
          }
        }
      }
      if (!merged) result.push(token);
    }
    return result;
  }

  function compileProgram(code) {
    const source = String(code == null ? '' : code);
    const tokens = normalizeModeCommands(source, Tokens.tokenize(source));
    const instructions = [];
    const ifStack = [];
    const loopStack = [];
    const labels = Object.create(null);
    let index = 0;
    let currentPos = 0;
    let stamped = 0;

    function stampPending() {
      for (; stamped < instructions.length; stamped++) {
        if (instructions[stamped].pos == null) instructions[stamped].pos = currentPos;
      }
    }

    function readUntil(boundaries) {
      const parts = [];
      let depth = 0;
      while (index < tokens.length) {
        const text = tokenText(tokens, index);
        if (EXPRESSION_BOUNDARIES.has(text) || (depth === 0 && boundaries.has(text))) break;
        if (isOpening(text)) depth++;
        else if (text === ')') depth = Math.max(0, depth - 1);
        parts.push(tokens[index++]);
      }
      return parts;
    }

    function readStatement() {
      const parts = [];
      let depth = 0;
      while (index < tokens.length) {
        const text = tokenText(tokens, index);
        if (EXPRESSION_BOUNDARIES.has(text)) break;
        if (isOpening(text)) depth++;
        else if (text === ')') depth = Math.max(0, depth - 1);
        parts.push(tokens[index++]);
      }
      return parts;
    }

    function parseInput(parts) {
      if (parts.length !== 3 || parts[0].text !== '?' || parts[1].text !== '→' || !VARIABLES.has(parts[2].text)) {
        throw syntaxError();
      }
      return { type: 'INPUT', variable: parts[2].text };
    }

    function makeAction(parts) {
      if (!parts.length) throw syntaxError();
      const first = parts[0].text;
      if (first === '?') return parseInput(parts);
      if (first === 'Goto' || first === 'Lbl') {
        const number = Number(parts[1] && parts[1].text);
        if (!Number.isInteger(number) || number < 0 || number > 9 || parts.length !== 2) throw syntaxError();
        return { type: first.toUpperCase(), label: number };
      }
      if (first === 'Break') return { type: 'BREAK' };
      if (['Deg', 'Rad', 'Gra', 'Dec', 'Hex', 'Bin', 'Oct'].includes(first)) {
        if (parts.length !== 1) throw syntaxError();
        return { type: 'MODE', command: first };
      }
      if (['ClrMemory', 'ClrStat'].includes(first)) {
        if (parts.length !== 1) throw syntaxError();
        return { type: first === 'ClrMemory' ? 'CLR_MEMORY' : 'CLR_STAT' };
      }
      return { type: 'EXPR', tokens: parts };
    }

    function appendStatement(parts, displayAfter = false) {
      if (!parts.length) {
        if (displayAfter) instructions.push({ type: 'DISPLAY' });
        return null;
      }
      const first = parts[0].text;
      let instruction;
      if (first === '?') instruction = parseInput(parts);
      else if (first === 'Lbl' || first === 'Goto') {
        const number = Number(parts[1] && parts[1].text);
        if (!Number.isInteger(number) || number < 0 || number > 9 || parts.length !== 2) throw syntaxError();
        instruction = { type: first.toUpperCase(), label: number };
      } else if (first === 'Break') {
        if (parts.length !== 1) throw syntaxError();
        instruction = { type: 'BREAK' };
      } else if (['Deg', 'Rad', 'Gra', 'Dec', 'Hex', 'Bin', 'Oct'].includes(first)) {
        if (parts.length !== 1) throw syntaxError();
        instruction = { type: 'MODE', command: first };
      } else if (first === 'ClrMemory' || first === 'ClrStat') {
        if (parts.length !== 1) throw syntaxError();
        instruction = { type: first === 'ClrMemory' ? 'CLR_MEMORY' : 'CLR_STAT' };
      } else {
        instruction = { type: 'EXPR', tokens: parts };
      }
      const added = instructions.push(instruction) - 1;
      if (displayAfter) instructions.push({ type: 'DISPLAY' });
      return added;
    }

    function parseIf() {
      index++;
      const condition = readUntil(new Set([':', 'Then', '◢']));
      if (!condition.length) throw syntaxError();
      while (tokenText(tokens, index) === ':') index++;
      if (tokenText(tokens, index) !== 'Then') throw syntaxError();
      index++;
      const instructionIndex = instructions.push({ type: 'IF', condition, falseTarget: null }) - 1;
      ifStack.push({ instructionIndex, elseJump: null });
    }

    function parseFor() {
      index++;
      const header = readUntil(new Set([':']));
      if (tokenText(tokens, index) !== ':') throw syntaxError();
      index++;
      const arrow = header.findIndex((token) => token.text === '→');
      const to = header.findIndex((token, i) => i > arrow && token.text === 'To');
      const step = header.findIndex((token, i) => i > to && token.text === 'Step');
      if (arrow <= 0 || to !== arrow + 2 || step === to + 1 ||
          !VARIABLES.has(header[arrow + 1] && header[arrow + 1].text)) throw syntaxError();
      const endIndex = step < 0 ? header.length : step;
      const startExpr = header.slice(0, arrow);
      const endExpr = header.slice(to + 1, endIndex);
      const stepExpr = step < 0 ? null : header.slice(step + 1);
      if (!endExpr.length || (stepExpr && !stepExpr.length)) throw syntaxError();
      const instructionIndex = instructions.push({
        type: 'FOR',
        variable: header[arrow + 1].text,
        startExpr,
        endExpr,
        stepExpr,
        endIndex: null,
        bodyPC: null
      }) - 1;
      instructions[instructionIndex].bodyPC = instructionIndex + 1;
      loopStack.push({ type: 'FOR', instructionIndex });
    }

    function parseWhile() {
      index++;
      const condition = readUntil(new Set([':']));
      if (tokenText(tokens, index) !== ':' || !condition.length) throw syntaxError();
      index++;
      const instructionIndex = instructions.push({
        type: 'WHILE', condition, endIndex: null, bodyPC: null
      }) - 1;
      instructions[instructionIndex].bodyPC = instructionIndex + 1;
      loopStack.push({ type: 'WHILE', instructionIndex });
    }

    try {
    while (index < tokens.length) {
      stampPending();
      currentPos = Number.isFinite(tokens[index].pos) ? tokens[index].pos : currentPos;
      const text = tokenText(tokens, index);
      if (text === ':') {
        index++;
        continue;
      }
      if (text === 'If') {
        parseIf();
        continue;
      }
      if (text === 'Then') {
        index++;
        continue;
      }
      if (text === 'Else') {
        index++;
        const frame = ifStack[ifStack.length - 1];
        if (!frame || frame.elseJump != null) throw syntaxError();
        frame.elseJump = instructions.push({ type: 'JUMP', target: null }) - 1;
        instructions[frame.instructionIndex].falseTarget = instructions.length;
        continue;
      }
      if (text === 'IfEnd') {
        index++;
        const frame = ifStack.pop();
        if (!frame) throw syntaxError();
        if (frame.elseJump != null) instructions[frame.elseJump].target = instructions.length;
        else instructions[frame.instructionIndex].falseTarget = instructions.length;
        continue;
      }
      if (text === 'For') {
        parseFor();
        continue;
      }
      if (text === 'While') {
        parseWhile();
        continue;
      }
      if (text === 'Next' || text === 'WhileEnd') {
        index++;
        const expected = text === 'Next' ? 'FOR' : 'WHILE';
        const frame = loopStack.pop();
        if (!frame || frame.type !== expected) throw syntaxError();
        const endIndex = instructions.push({
          type: expected === 'FOR' ? 'NEXT' : 'WHILE_END',
          startPC: frame.instructionIndex
        }) - 1;
        instructions[frame.instructionIndex].endIndex = endIndex;
        continue;
      }
      if (text === 'Lbl' || text === 'Goto') {
        const parts = [tokens[index++]];
        if (index < tokens.length && tokenText(tokens, index) !== ':') parts.push(tokens[index++]);
        const number = Number(parts[1] && parts[1].text);
        if (!Number.isInteger(number) || number < 0 || number > 9 || parts.length !== 2) throw syntaxError();
        if (text === 'Lbl') {
          if (Object.prototype.hasOwnProperty.call(labels, number)) throw syntaxError();
          labels[number] = instructions.length;
          instructions.push({ type: 'LBL', label: number });
        } else instructions.push({ type: 'GOTO', label: number });
        continue;
      }
      if (text === 'Break') {
        instructions.push({ type: 'BREAK' });
        index++;
        continue;
      }

      const parts = readStatement();
      const boundary = tokenText(tokens, index);
      if (boundary === '⇒') {
        const conditionalIndexes = [];
        let condition = parts;
        let action;
        let actionBoundary;
        while (true) {
          index++;
          conditionalIndexes.push(instructions.push({
            type: 'COND_JUMP', condition, falseTarget: null
          }) - 1);
          action = readUntil(EXPRESSION_BOUNDARIES);
          if (!action.length) throw syntaxError();
          actionBoundary = tokenText(tokens, index);
          if (actionBoundary !== '⇒') break;
          condition = action;
        }
        if (actionBoundary === 'DT') {
          const values = splitTopLevel(action, ',');
          if (values.length > 2 || !values[0].length || (values.length > 1 && !values[1].length)) throw syntaxError();
          instructions.push({ type: 'STAT_DATA', xExpr: values[0], yExpr: values[1] || null });
          index++;
        } else instructions.push(makeAction(action));
        if (actionBoundary === '◢') {
          instructions.push({ type: 'DISPLAY' });
          index++;
        }
        for (const conditionalIndex of conditionalIndexes) {
          instructions[conditionalIndex].falseTarget = instructions.length;
        }
        continue;
      }
      if (boundary === '◢') {
        index++;
        appendStatement(parts, true);
        continue;
      }
      if (boundary === 'DT') {
        index++;
        const values = splitTopLevel(parts, ',');
        if (!values[0].length || (values.length > 1 && !values[1].length)) throw syntaxError();
        instructions.push({ type: 'STAT_DATA', xExpr: values[0], yExpr: values[1] || null });
        continue;
      }
      appendStatement(parts);
    }
    stampPending();
    if (loopStack.length) throw syntaxError(instructions[loopStack[0].instructionIndex].pos);
    } catch (error) {
      if (error && error.message === 'Syntax ERROR' && error.at == null) error.at = currentPos;
      throw error;
    }

    const endTarget = instructions.length;
    for (const frame of ifStack) {
      if (frame.elseJump != null) instructions[frame.elseJump].target = endTarget;
      else instructions[frame.instructionIndex].falseTarget = endTarget;
    }
    return { code: String(code == null ? '' : code), instructions, labels };
  }

  class ProgramRunner {
    constructor(compiled, state) {
      if (!compiled || !Array.isArray(compiled.instructions)) throw new Error('Invalid compiled program');
      if (!state || !state.vars) throw new Error('Invalid calculator state');
      this.compiled = compiled;
      this.state = state;
      this.pc = 0;
      this.loopStack = [];
      this.pendingInput = null;
      this.displayPaused = false;
      this.aborted = false;
      this.done = false;
      this.error = null;
      this.errorAt = null;
    }

    evaluate(tokens) {
      return MathEngine.evaluateExpression(tokens, this.state).value;
    }

    evaluateCondition(tokens) {
      const value = this.evaluate(tokens);
      if (typeof value === 'number') return value !== 0;
      if (value && value.kind === 'frac') return value.num !== 0;
      if (value && typeof value.re === 'number' && typeof value.im === 'number') {
        return value.re !== 0 || value.im !== 0;
      }
      return Boolean(value);
    }

    execute(instruction) {
      switch (instruction.type) {
        case 'EXPR':
          this.evaluate(instruction.tokens);
          this.pc++;
          break;
        case 'INPUT':
          this.pendingInput = instruction.variable;
          return { status: 'INPUT', promptVar: instruction.variable };
        case 'DISPLAY':
          this.displayPaused = true;
          return { status: 'DISPLAY', displayValue: MathEngine.formatValue(this.state.vars.Ans, this.state) };
        case 'CLR_MEMORY':
          MathEngine.clearMemory(this.state);
          this.pc++;
          break;
        case 'CLR_STAT':
          MathEngine.clearStat(this.state);
          this.pc++;
          break;
        case 'MODE':
          if (['Deg', 'Rad', 'Gra'].includes(instruction.command)) this.state.angleUnit = instruction.command;
          else this.state.baseMode = instruction.command;
          this.pc++;
          break;
        case 'IF':
          this.pc = this.evaluateCondition(instruction.condition) ? this.pc + 1 : instruction.falseTarget;
          break;
        case 'COND_JUMP':
          this.pc = this.evaluateCondition(instruction.condition) ? this.pc + 1 : instruction.falseTarget;
          break;
        case 'JUMP':
          this.pc = instruction.target;
          break;
        case 'FOR':
          this.enterFor(instruction);
          break;
        case 'NEXT':
          this.advanceFor(instruction);
          break;
        case 'WHILE':
          this.enterWhile(instruction);
          break;
        case 'WHILE_END':
          this.pc = instruction.startPC;
          break;
        case 'BREAK':
          this.breakLoop();
          break;
        case 'LBL':
          this.pc++;
          break;
        case 'GOTO':
          this.gotoLabel(instruction.label);
          break;
        case 'STAT_DATA': {
          const x = this.evaluate(instruction.xExpr);
          const y = instruction.yExpr ? this.evaluate(instruction.yExpr) : undefined;
          MathEngine.addStatData(this.state, numericValue(x), y == null ? undefined : numericValue(y));
          this.pc++;
          break;
        }
        default:
          throw syntaxError();
      }
      return null;
    }

    enterFor(instruction) {
      const start = numericValue(this.evaluate(instruction.startExpr));
      this.state.vars[instruction.variable] = start;
      const end = numericValue(this.evaluate(instruction.endExpr));
      const step = instruction.stepExpr ? numericValue(this.evaluate(instruction.stepExpr)) : 1;
      if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(step) || step === 0) {
        throw new Error('Math ERROR');
      }
      const frame = {
        type: 'FOR',
        startPC: this.pc,
        bodyPC: instruction.bodyPC,
        endPC: instruction.endIndex,
        variable: instruction.variable,
        end,
        step
      };
      if (!this.withinFor(frame)) this.pc = instruction.endIndex + 1;
      else {
        this.loopStack.push(frame);
        this.pc++;
      }
    }

    withinFor(frame) {
      return frame.step > 0
        ? this.state.vars[frame.variable] <= frame.end
        : this.state.vars[frame.variable] >= frame.end;
    }

    advanceFor(instruction) {
      const frame = this.loopStack[this.loopStack.length - 1];
      if (!frame || frame.type !== 'FOR' || frame.endPC !== this.pc || frame.startPC !== instruction.startPC) {
        throw syntaxError();
      }
      this.state.vars[frame.variable] += frame.step;
      if (this.withinFor(frame)) this.pc = frame.bodyPC;
      else {
        this.loopStack.pop();
        this.pc++;
      }
    }

    enterWhile(instruction) {
      const existing = this.loopStack[this.loopStack.length - 1];
      const frame = existing && existing.type === 'WHILE' && existing.startPC === this.pc
        ? existing
        : { type: 'WHILE', startPC: this.pc, bodyPC: instruction.bodyPC, endPC: instruction.endIndex };
      if (this.evaluateCondition(instruction.condition)) {
        if (frame !== existing) this.loopStack.push(frame);
        this.pc++;
      } else {
        if (frame === existing) this.loopStack.pop();
        this.pc = instruction.endIndex + 1;
      }
    }

    breakLoop() {
      const frame = this.loopStack.pop();
      if (!frame) throw syntaxError();
      this.pc = frame.endPC + 1;
    }

    gotoLabel(label) {
      if (!Object.prototype.hasOwnProperty.call(this.compiled.labels, label)) throw new Error('Go ERROR');
      const target = this.compiled.labels[label];
      this.loopStack = this.loopStack.filter((frame) => target >= frame.bodyPC && target <= frame.endPC);
      this.pc = target;
    }

    stepUntilPause(maxSteps = 10000) {
      if (this.aborted || this.done) return { status: 'DONE', steps: 0 };
      if (this.error) return { status: 'ERROR', error: this.error, steps: 0, at: this.errorAt };
      if (this.pendingInput) return { status: 'INPUT', promptVar: this.pendingInput, steps: 0 };
      if (this.displayPaused) {
        return { status: 'DISPLAY', displayValue: MathEngine.formatValue(this.state.vars.Ans, this.state), steps: 0 };
      }
      let steps = 0;
      let current = null;
      const limit = Math.max(0, Math.floor(Number(maxSteps) || 0));
      try {
        while (steps < limit) {
          if (this.pc < 0 || this.pc >= this.compiled.instructions.length) {
            this.done = true;
            return { status: 'DONE', steps };
          }
          const instruction = this.compiled.instructions[this.pc];
          current = instruction;
          steps++;
          const pause = this.execute(instruction);
          if (pause) return { ...pause, steps };
        }
      } catch (error) {
        this.error = error && error.message ? error.message : String(error);
        this.errorAt = Number.isFinite(error && error.at) ? error.at : (current && Number.isFinite(current.pos) ? current.pos : null);
        return { status: 'ERROR', error: this.error, steps, at: this.errorAt };
      }
      if (this.pc < 0 || this.pc >= this.compiled.instructions.length) {
        this.done = true;
        return { status: 'DONE', steps };
      }
      return { status: 'YIELD', steps };
    }

    submitInput(rawExprOrNum) {
      if (!this.pendingInput || this.aborted || this.done) throw new Error('No input is pending');
      const variable = this.pendingInput;
      const askedAt = this.compiled.instructions[this.pc] && this.compiled.instructions[this.pc].pos;
      try {
        const raw = String(rawExprOrNum == null ? '' : rawExprOrNum);
        const value = raw.trim() === '' ? this.state.vars[variable] : this.evaluate(raw);
        this.state.vars[variable] = value;
        this.state.vars.Ans = value;
        this.pendingInput = null;
        this.pc++;
      } catch (error) {
        this.error = error && error.message ? error.message : String(error);
        this.errorAt = Number.isFinite(askedAt) ? askedAt : null;
        this.pendingInput = null;
      }
    }

    continueDisplay() {
      if (!this.displayPaused) return;
      this.displayPaused = false;
      this.pc++;
    }

    abort() {
      this.aborted = true;
      this.done = true;
      this.pendingInput = null;
      this.displayPaused = false;
    }
  }

  function runBatch(code, mode, angleUnit, inputs, maxSteps = 50000) {
    const outputs = [];
    let state;
    let compiled;
    try {
      state = MathEngine.createState(mode, angleUnit);
      compiled = compileProgram(code);
    } catch (error) {
      return {
        ok: false,
        outputs,
        finalAns: state ? MathEngine.formatValue(state.vars.Ans, state) : '0',
        vars: state ? { ...state.vars } : {},
        error: error && error.message ? error.message : String(error),
        ...(Number.isFinite(error && error.at) ? { errorAt: error.at } : {}),
        steps: 0
      };
    }
    const runner = new ProgramRunner(compiled, state);
    const suppliedInputs = Array.isArray(inputs) ? inputs : [];
    let inputIndex = 0;
    let steps = 0;
    const stepLimit = Math.max(0, Math.floor(Number(maxSteps) || 0));
    while (true) {
      const remaining = stepLimit - steps;
      const result = runner.stepUntilPause(remaining);
      steps += result.steps;
      if (result.status === 'INPUT') {
        if (inputIndex >= suppliedInputs.length) {
          return batchResult(false, 'Input required', outputs, state, steps);
        }
        runner.submitInput(String(suppliedInputs[inputIndex++]));
        continue;
      }
      if (result.status === 'DISPLAY') {
        outputs.push(result.displayValue);
        runner.continueDisplay();
        continue;
      }
      if (result.status === 'DONE') return batchResult(true, undefined, outputs, state, steps);
      if (result.status === 'ERROR') return batchResult(false, result.error, outputs, state, steps, result.at);
      if (result.status === 'YIELD') return batchResult(false, 'Step limit exceeded', outputs, state, steps);
    }
  }

  function batchResult(ok, error, outputs, state, steps, errorAt) {
    return {
      ok,
      outputs,
      finalAns: MathEngine.formatValue(state.vars.Ans, state),
      vars: { ...state.vars },
      ...(error ? { error } : {}),
      ...(Number.isFinite(errorAt) ? { errorAt } : {}),
      steps
    };
  }

  return { compileProgram, ProgramRunner, runBatch };
});
