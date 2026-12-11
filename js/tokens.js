(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.FX50 = root.FX50 || {};
    root.FX50.Tokens = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const ALLOWED_VARS = new Set(['A', 'B', 'C', 'D', 'X', 'Y', 'M']);
  const CMPLX_ONLY = new Set(['i', 'arg(', 'Conjg(', '∠', 'ReP(', 'ImP(']);
  const BASE_TOKENS = new Set(['And', 'Or', 'Not', 'Xor', 'Xnor', 'Dec', 'Hex', 'Bin', 'Oct']);
  const SD_TOKENS = new Set([
    'DT', 'ClrStat', 'n', 'Σx', 'Σx²', 'x̄', 'σx', 'sx', 'minX', 'maxX', 'Q1', 'Q3', 'Med'
  ]);
  const REG_ONLY = new Set(['Σy', 'Σy²', 'Σxy', 'ȳ', 'σy', 'sy', 'minY', 'maxY', 'a', 'b', 'r']);
  const STAT_TOKENS = new Set([...SD_TOKENS, ...REG_ONLY]);
  const FORBIDDEN = new Set([
    'Int', 'Frac', 'Mod', 'Locate', 'Getkey', 'Str', 'List', 'Mat', 'ClrMat', 'Prog', 'Return', 'Stop', 'Do', 'LpWhile'
  ]);
  const UNSUPPORTED = new Set(['Isz', 'Dsz']);
  const MATH_TOKENS = new Set([
    'sin(', 'cos(', 'tan(', 'sinh(', 'cosh(', 'tanh(',
    'sin⁻¹(', 'cos⁻¹(', 'tan⁻¹(', 'sinh⁻¹(', 'cosh⁻¹(', 'tanh⁻¹(',
    'sin⁻¹', 'cos⁻¹', 'tan⁻¹', 'sinh⁻¹', 'cosh⁻¹', 'tanh⁻¹', 'sinh', 'cosh', 'tanh',
    'log(', 'ln(', 'e^(', '10^(', '√(', '³√(', '√',
    'Abs(', 'Rnd(', 'Pol(', 'Rec(', 'ReP(', 'ImP(', 'Ran#', 'RanInt#(', 'GCD(', 'LCM(',
    'nPr', 'nCr', 'Conjg(', 'arg(', '∠'
  ]);
  const COMMANDS = new Set([
    'ClrMemory', 'Lbl', 'Goto', 'For', 'To', 'Step', 'Next', 'While', 'WhileEnd',
    'If', 'Then', 'Else', 'IfEnd', 'Break', 'Fix', 'Sci', 'Norm', 'Ans', 'M+', 'M-', 'Deg', 'Rad', 'Gra'
  ]);
  const PUNCT = new Set([
    '→', '◢', '⇒', '≠', '≥', '≤', '=', '>', '<', '÷', '×', '+', '-', '–', '−', ':', '?',
    '(', ')', ',', '²', '³', '⁻¹', 'ᴇ', 'e', 'i', 'π', '!', '%', '°', 'ʳ', '∠', '^', 'ˣ', '⌟', '┘', '(–)'
  ]);
  const EXTRA_TOKENS = new Set([
    ...'EFGHIJKLNOPQRSTUVWXYZ', ...'abcdefghijklmnopqrstuvwxyz'
  ]);
  const TOKEN_TEXTS = [...new Set([
    ...MATH_TOKENS, ...[...COMMANDS].filter((token) => token !== 'M+' && token !== 'M-'), ...FORBIDDEN, ...UNSUPPORTED, ...BASE_TOKENS,
    ...STAT_TOKENS, ...PUNCT, ...EXTRA_TOKENS, ...'ABCDXYM'
  ])].sort((a, b) => b.length - a.length);

  const ALL_MODES = ['COMP', 'CMPLX', 'BASE', 'SD', 'REG'];
  const SYMBOL_GROUPS = [
    ['基本按鍵', null, [
      ...[...'0123456789'].map((digit) => [digit, digit, `數字 ${digit}`]),
      ['.', '.', '小數點'], ['ᴇ', 'EXP', '×10 的次方（EXP 鍵）'], ['+', '+', '加'], ['−', '−', '減 / 負號'],
      ['×', '×', '乘'], ['÷', '÷', '除'], [',', ',', '分隔參數'], ['(', '(', '左括號'], [')', ')', '右括號'],
      ['Ans', 'Ans', '上一次結果'], ['π', 'π', '圓周率（SHIFT EXP）'], ['e', 'e', '自然常數（ALPHA ln）'],
      ['┘', 'a b/c', '分數鍵']]],
    ['ALPHA · 變數', null, [...'ABCDXYM'].map((name) => [name, name, `變數 ${name}`])],
    ['函數 · SHIFT 功能', null, [
      ['sin(', 'sin', '正弦'], ['cos(', 'cos', '餘弦'], ['tan(', 'tan', '正切'],
      ['sin⁻¹(', 'sin⁻¹', '反正弦（SHIFT sin）'], ['cos⁻¹(', 'cos⁻¹', '反餘弦（SHIFT cos）'], ['tan⁻¹(', 'tan⁻¹', '反正切（SHIFT tan）'],
      ['log(', 'log', '常用對數'], ['ln(', 'ln', '自然對數'], ['10^(', '10ˣ', '10 的次方（SHIFT log）'], ['e^(', 'eˣ', 'e 的次方（SHIFT ln）'],
      ['√(', '√', '平方根'], ['³√(', '³√', '立方根（SHIFT x³）'], ['²', 'x²', '平方'], ['³', 'x³', '立方'], ['⁻¹', 'x⁻¹', '倒數'],
      ['^', '^', '次方'], ['ˣ', 'ˣ', '開方的「ˣ」（SHIFT ^，與 √( 配用）'], ['!', 'x!', '階乘（SHIFT x⁻¹）'], ['%', '%', '百分比（SHIFT (）'],
      ['°', '° ′ ″', '度分秒 / 角度符號'], ['Abs(', 'Abs', '絕對值（SHIFT )）'], ['Rnd(', 'Rnd', '四捨五入至顯示位數（SHIFT 0）'],
      ['Ran#', 'Ran#', '隨機數（SHIFT .）'], ['RanInt#(', 'RanInt#', '隨機整數'], ['nPr', 'nPr', '排列（SHIFT ×）'], ['nCr', 'nCr', '組合（SHIFT ÷）'],
      ['Pol(', 'Pol', '直角轉極座標（SHIFT +）'], ['Rec(', 'Rec', '極座標轉直角（SHIFT −）'], ['GCD(', 'GCD', '最大公因數'], ['LCM(', 'LCM', '最小公倍數']]],
    ['HYP · 雙曲函數', null, [
      ['sinh(', 'sinh', '雙曲正弦'], ['cosh(', 'cosh', '雙曲餘弦'], ['tanh(', 'tanh', '雙曲正切'],
      ['sinh⁻¹(', 'sinh⁻¹', '反雙曲正弦'], ['cosh⁻¹(', 'cosh⁻¹', '反雙曲餘弦'], ['tanh⁻¹(', 'tanh⁻¹', '反雙曲正切']]],
    ['CMPLX · 複數', ['CMPLX'], [
      ['i', 'i', '虛數單位'], ['Conjg(', 'Conjg', '共軛複數'], ['arg(', 'arg', '幅角'], ['∠', '∠', '極式角度符號'],
      ['ReP(', 'ReP', '實部'], ['ImP(', 'ImP', '虛部']]],
    ['記憶 · M+', null, [['M+', 'M+', '把結果加入記憶 M'], ['M-', 'M−', '從記憶 M 減去結果（SHIFT M+）']]],
    ['程式指令', null, [
      ['?→A', '?→A', '輸入並存入 A'], ['→', '→', '存入變數'], [':', ':', '分隔指令'], ['◢', '◢', '顯示結果並暫停'], ['⇒', '⇒', '條件為真才執行'],
      ['If ', 'If', '開始條件判斷'], ['Then', 'Then', '條件為真時'], ['Else', 'Else', '否則'], ['IfEnd', 'IfEnd', '結束條件判斷'],
      ['For ', 'For', '計次迴圈'], ['To ', 'To', '迴圈終值'], ['Step ', 'Step', '迴圈步長'], ['Next', 'Next', '結束 For'],
      ['While ', 'While', '條件迴圈'], ['WhileEnd', 'WhileEnd', '結束 While'], ['Break', 'Break', '跳出迴圈'],
      ['Lbl 1', 'Lbl', '標籤（0–9）'], ['Goto 1', 'Goto', '跳到標籤（0–9）'], ['ClrMemory', 'ClrMemory', '清除記憶']]],
    ['比較', null, [['=', '=', '等於'], ['≠', '≠', '不等於'], ['>', '>', '大於'], ['<', '<', '小於'], ['≥', '≥', '大於或等於'], ['≤', '≤', '小於或等於']]],
    ['角度 · 顯示', null, [
      ['ʳ', 'ʳ', '弧度標記；πʳ 在 Deg 模式等於 180°，勿用普通 r（SD/REG 的統計量）'],
      ['Norm 1', 'Norm 1', '還原一般顯示（Fix / Sci 後必須使用）'], ['Fix 2', 'Fix 2', '固定小數位'], ['Sci 2', 'Sci 2', '科學記數法有效數字']]],
    ['SD / REG · 統計', ['SD', 'REG'], [
      ['DT', 'DT', '加入數據'], ['ClrStat', 'ClrStat', '清除統計數據'], ['n', 'n', '數據個數'], ['Σx', 'Σx', 'x 之和'], ['Σx²', 'Σx²', 'x² 之和'],
      ['x̄', 'x̄', '平均數'], ['σx', 'σx', '總體標準差'], ['sx', 'sx', '樣本標準差'], ['minX', 'minX', 'x 最小值'], ['maxX', 'maxX', 'x 最大值'],
      ['Q1', 'Q1', '下四分位數'], ['Q3', 'Q3', '上四分位數'], ['Med', 'Med', '中位數']]],
    ['REG · 回歸', ['REG'], [
      ['Σy', 'Σy', 'y 之和'], ['Σy²', 'Σy²', 'y² 之和'], ['Σxy', 'Σxy', 'xy 之和'], ['ȳ', 'ȳ', 'y 平均數'], ['σy', 'σy', 'y 總體標準差'],
      ['sy', 'sy', 'y 樣本標準差'], ['minY', 'minY', 'y 最小值'], ['maxY', 'maxY', 'y 最大值'], ['a', 'a', '回歸係數 a'], ['b', 'b', '回歸係數 b'],
      ['r', 'r', '相關係數 r']]],
    ['BASE · 進制', ['BASE'], [
      ['And', 'And', '按位與'], ['Or', 'Or', '按位或'], ['Xor', 'Xor', '按位異或'], ['Xnor', 'Xnor', '按位同或'], ['Not', 'Not', '按位非'],
      ['Dec', 'Dec', '十進制'], ['Hex', 'Hex', '十六進制'], ['Bin', 'Bin', '二進制'], ['Oct', 'Oct', '八進制']]]
  ];
  const SYMBOL_PALETTE = SYMBOL_GROUPS.flatMap(([category, modes, items]) => items.map(([insert, label, desc]) => ({
    category, label, insert, desc, modes: modes || ALL_MODES
  })));

  function symbolsForMode(mode) {
    const normalized = String(mode == null ? 'COMP' : mode).trim().toUpperCase();
    return SYMBOL_PALETTE.filter((item) => item.modes.includes(normalized));
  }

  function numericLiteral(code, start) {
    let end = start;
    // A 10^( key typed straight after digits is a separate token: "110^(" is 1 then 10^(.
    while (end < code.length && (/[0-9]/.test(code[end]) || code[end] === '.') && !(end > start && code.startsWith('10^(', end))) end++;
    if (end < code.length && (code[end] === 'E' || code[end] === 'ᴇ')) {
      let exponentEnd = end + 1;
      if (code.startsWith('(–)', exponentEnd)) exponentEnd += 3;
      else if (exponentEnd < code.length && '+-–−'.includes(code[exponentEnd])) exponentEnd++;
      if (exponentEnd < code.length && /[0-9]/.test(code[exponentEnd])) {
        end = exponentEnd + 1;
        while (end < code.length && /[0-9]/.test(code[end])) end++;
      }
    }
    const text = code.slice(start, end);
    let size = [...text].filter((ch) => /[0-9]/.test(ch) || ch === '.').length;
    if (text.includes('E') || text.includes('ᴇ')) size++;
    if (text.includes('(–)')) size++;
    else if (/[Eᴇ][+\-–−]/.test(text)) size++;
    return { text, size, end };
  }

  // Whitespace costs nothing and may fall inside a keyword (a wrapped "Conj" / "g("),
  // so keywords are matched on the characters that remain once whitespace is skipped.
  function skipSpace(code, index) {
    while (index < code.length && /\s/.test(code[index])) index++;
    return index;
  }

  function matchAt(code, index, text) {
    let at = index;
    for (let i = 0; i < text.length; i++) {
      if (i > 0) at = skipSpace(code, at);
      if (code[at] !== text[i]) return -1;
      at++;
    }
    return at;
  }

  // M+ / M− are one memory key only when the next real character cannot start an
  // operand; "180M+1" is multiplication. An en dash is not the memory sign (M–
  // is M followed by a minus, two bytes), matching code_diff_visualizer.html.
  function memoryKey(code, index) {
    if (code[index] !== 'M') return null;
    const signAt = skipSpace(code, index + 1);
    if (signAt >= code.length || !'+-−'.includes(code[signAt])) return null;
    const afterAt = skipSpace(code, signAt + 1);
    const after = code[afterAt] || '';
    if (after && (/[A-Za-z0-9]/.test(after) || '().,eiπᴇ'.includes(after))) return null;
    return { text: `M${code[signAt]}`, size: 1, kind: 'command', end: signAt + 1 };
  }

  function tokenize(input) {
    const code = String(input == null ? '' : input);
    const tokens = [];
    let index = 0;
    while (index < code.length) {
      const ch = code[index];
      if (/\s/.test(ch)) {
        index++;
        continue;
      }
      const tenPower = matchAt(code, index, '10^(');
      if (tenPower > 0) {
        tokens.push({ text: '10^(', size: 1, kind: 'math', pos: index, end: tenPower });
        index = tenPower;
        continue;
      }
      if (/[0-9]/.test(ch) || ch === '.') {
        const number = numericLiteral(code, index);
        tokens.push({ text: number.text, size: number.size, kind: 'number', pos: index, end: number.end });
        index = number.end;
        continue;
      }
      if (ch === 'r' && code[index - 1] === 'π') {
        // πr is the radian mark πʳ; a bare r stays the REG correlation coefficient.
        tokens.push({ text: 'ʳ', size: 1, kind: 'token', pos: index, end: index + 1 });
        index++;
        continue;
      }
      const memory = memoryKey(code, index);
      if (memory) {
        tokens.push({ ...memory, pos: index });
        index = memory.end;
        continue;
      }
      let matched;
      for (const text of TOKEN_TEXTS) {
        const end = matchAt(code, index, text);
        if (end > 0) {
          let kind = COMMANDS.has(text) ? 'command' : MATH_TOKENS.has(text) ? 'math' : 'token';
          if (STAT_TOKENS.has(text)) kind = 'stat';
          else if (BASE_TOKENS.has(text)) kind = 'base';
          else if (text === 'i' || text === '∠') kind = 'cmplx';
          else if (PUNCT.has(text)) kind = 'token';
          else if (ALLOWED_VARS.has(text) || text === 'Ans' || (text.length === 1 && /[A-Za-z]/.test(text))) kind = 'var';
          matched = { text, size: 1, kind, pos: index, end };
          break;
        }
      }
      if (matched) {
        tokens.push(matched);
        index = matched.end;
      } else {
        tokens.push({ text: ch, size: 1, kind: 'unknown', pos: index, end: index + 1 });
        index++;
      }
    }
    return tokens;
  }

  function countBytes(code) {
    return tokenize(code).reduce((sum, token) => sum + token.size, 0);
  }

  function tokenEnd(code, start) {
    const token = tokenize(code).find((item) => item.pos === start);
    return token ? token.end : Math.min(code.length, start + 1);
  }

  function locate(code, start, end) {
    const source = String(code == null ? '' : code);
    const from = Math.max(0, Math.min(source.length, Number(start) || 0));
    const to = end == null ? tokenEnd(source, from) : Math.max(from, Math.min(source.length, Number(end) || from));
    const before = source.slice(0, from);
    const lineStart = before.lastIndexOf('\n') + 1;
    const byteStart = countBytes(before) + 1;
    return {
      line: before.split('\n').length,
      column: from - lineStart + 1,
      start: from,
      end: to,
      byteStart,
      byteEnd: Math.max(byteStart, countBytes(source.slice(0, to)))
    };
  }

  function checkCompliance(code, mode, otherSlotsBytes, allowOverLimit) {
    const source = String(code == null ? '' : code);
    const normalizedMode = String(mode == null ? '' : mode).trim().toUpperCase();
    const tokens = tokenize(source);
    const fails = [];
    const warns = [];
    const issues = [];
    const where = (item) => (typeof item === 'number' ? item : item.pos);
    const record = (severity, list, message, places) => {
      if (!list.includes(message)) list.push(message);
      const spots = (places || []).map(where);
      if (!spots.length) {
        if (!issues.some((issue) => issue.message === message && issue.start === -1)) {
          issues.push({ severity, message, start: -1, end: -1, line: 0, column: 0, byteStart: 0, byteEnd: 0 });
        }
        return;
      }
      for (const spot of spots) {
        if (issues.some((issue) => issue.message === message && issue.start === spot)) continue;
        issues.push({ severity, message, ...locate(source, spot) });
      }
    };
    const addFail = (message, places) => record('fail', fails, message, places);
    const addWarn = (message, places) => record('warn', warns, message, places);
    const totalBytes = countBytes(source) + (Number.isFinite(Number(otherSlotsBytes)) ? Number(otherSlotsBytes) : 0);
    const statements = [];
    let statementStart = 0;
    for (const part of source.split(':')) {
      if (part.trim()) {
        const lead = part.length - part.trimStart().length;
        statements.push({ pos: statementStart + lead, size: countBytes(part) });
      }
      statementStart += part.length + 1;
    }
    const stmtMaxBytes = statements.length ? Math.max(...statements.map((item) => item.size)) : 0;

    if (!['COMP', 'CMPLX', 'BASE', 'SD', 'REG'].includes(normalizedMode)) {
      addFail(`Invalid mode: ${normalizedMode || '(empty)'}; use COMP, CMPLX, BASE, SD or REG.`);
    }
    if (totalBytes > 680) {
      const message = `Total capacity is ${totalBytes} bytes, above 680.`;
      if (allowOverLimit === true) addWarn(message);
      else addFail(message);
    }
    if (stmtMaxBytes > 300) {
      addWarn(`Longest : statement is ${stmtMaxBytes} bytes; guide is 300 bytes.`,
        statements.filter((item) => item.size > 300));
    }

    const hits = (set) => tokens.filter((token) => set.has(token.text));
    const names = (list) => [...new Set(list.map((token) => token.text))];
    const forbidden = hits(FORBIDDEN);
    if (forbidden.length) addFail(`Forbidden commands: ${names(forbidden).join(', ')}.`, forbidden);
    const unsupported = hits(UNSUPPORTED);
    if (unsupported.length) addFail(`Unsupported commands: ${names(unsupported).join(', ')}.`, unsupported);

    const badVars = tokens.filter((token) => token.kind === 'var' && !ALLOWED_VARS.has(token.text) && token.text !== 'Ans' && !['e', 'π', 'ᴇ'].includes(token.text));
    if (badVars.length) addFail(`Forbidden variables: ${names(badVars).join(', ')}; only A, B, C, D, X, Y, M and Ans are allowed.`, badVars);
    const unknown = tokens.filter((token) => token.kind === 'unknown');
    if (unknown.length) addFail(`Unknown characters: ${names(unknown).map((item) => JSON.stringify(item)).join(', ')}.`, unknown);

    const cmplxHits = hits(CMPLX_ONLY);
    if (cmplxHits.length && normalizedMode !== 'CMPLX') addFail(`CMPLX-only tokens used outside CMPLX: ${names(cmplxHits).join(', ')}.`, cmplxHits);
    const baseHits = hits(BASE_TOKENS);
    if (baseHits.length && normalizedMode !== 'BASE') addFail(`BASE-only tokens used outside BASE: ${names(baseHits).join(', ')}.`, baseHits);
    const statHits = hits(STAT_TOKENS);
    if (statHits.length && !['SD', 'REG'].includes(normalizedMode)) addFail(`SD/REG-only tokens used outside SD/REG: ${names(statHits).join(', ')}.`, statHits);
    else if (statHits.some((token) => REG_ONLY.has(token.text)) && normalizedMode !== 'REG') {
      const regHits = statHits.filter((token) => REG_ONLY.has(token.text));
      addFail(`REG-only tokens used outside REG: ${names(regHits).join(', ')}.`, regHits);
    }

    const quotes = [...source.matchAll(/["']/g)].map((match) => match.index);
    if (quotes.length) addFail('Strings or quoted text are not allowed.', quotes);
    const bareQuestions = [...source.matchAll(/\?(?!\s*→)/g)].map((match) => match.index);
    if (bareQuestions.length) addFail('? must be followed by → (for example ?→A).', bareQuestions);
    const inputs = [...source.matchAll(/\?\s*→\s*([A-Za-z][A-Za-z0-9]*)/g)]
      .map((match) => ({ name: match[1], pos: match.index + match[0].lastIndexOf(match[1]) }));
    const badInputs = inputs.filter((item) => !ALLOWED_VARS.has(item.name));
    if (badInputs.length) addFail(`Forbidden input variable(s): ${[...new Set(badInputs.map((item) => item.name))].join(', ')}.`, badInputs);

    const labels = [...source.matchAll(/\bLbl\s*(\d+)/g)].map((match) => ({ label: match[1], pos: match.index }));
    const longLabels = labels.filter((item) => item.label.length !== 1);
    if (longLabels.length) addFail('Lbl numbers must be 0–9.', longLabels);
    const seenLabels = new Set();
    const duplicateLabels = labels.filter((item) => (seenLabels.has(item.label) ? true : (seenLabels.add(item.label), false)));
    if (duplicateLabels.length) addFail('Duplicate Lbl number found.', duplicateLabels);
    if (seenLabels.size > 10) addFail('At most 10 labels are allowed.', labels.slice(10));
    const gotos = [...source.matchAll(/\bGoto\s*(\d+)/g)].map((match) => ({ label: match[1], pos: match.index }));
    const longGotos = gotos.filter((item) => item.label.length !== 1);
    if (longGotos.length) addFail('Goto numbers must be 0–9.', longGotos);
    const missingGotos = gotos.filter((item) => item.label.length === 1 && !seenLabels.has(item.label));
    if (missingGotos.length) addFail(`Goto without matching Lbl: ${[...new Set(missingGotos.map((item) => item.label))].join(', ')}.`, missingGotos);

    const stack = [];
    const nestedLoopTokens = [];
    const breakTokens = [];
    const ifTokens = [];
    let loopDepth = 0;
    let constructError = null;
    let thenCount = 0;
    const setConstructError = (message, token) => { if (!constructError) constructError = { message, token }; };
    for (const token of tokens) {
      const text = token.text;
      if (text === 'For' || text === 'While') {
        if (stack.some((item) => item.kind === 'FOR' || item.kind === 'WHILE')) {
          nestedLoopTokens.push(token);
          setConstructError(`nested ${text}`, token);
        }
        stack.push({ kind: text === 'For' ? 'FOR' : 'WHILE', token });
        loopDepth++;
      } else if (text === 'Next') {
        if (!stack.length || stack[stack.length - 1].kind !== 'FOR') setConstructError('Next without For', token);
        else { stack.pop(); loopDepth--; }
      } else if (text === 'WhileEnd') {
        if (!stack.length || stack[stack.length - 1].kind !== 'WHILE') setConstructError('WhileEnd without While', token);
        else { stack.pop(); loopDepth--; }
      } else if (text === 'If') {
        stack.push({ kind: 'IF', token, seenThen: false, seenElse: false });
        ifTokens.push(token);
      } else if (text === 'Then') {
        thenCount++;
        const frame = stack[stack.length - 1];
        if (!frame || frame.kind !== 'IF' || frame.seenThen) setConstructError('Then without an unmatched If', token);
        else frame.seenThen = true;
      } else if (text === 'Else') {
        const frame = stack[stack.length - 1];
        if (!frame || frame.kind !== 'IF' || !frame.seenThen || frame.seenElse) setConstructError('Else requires Then and may appear only once', token);
        else frame.seenElse = true;
      } else if (text === 'IfEnd') {
        const frame = stack[stack.length - 1];
        if (!frame || frame.kind !== 'IF') setConstructError('IfEnd without If', token);
        else {
          if (!frame.seenThen) setConstructError('IfEnd requires Then', token);
          stack.pop();
        }
      } else if (text === 'Break' && loopDepth <= 0) {
        breakTokens.push(token);
      }
    }
    if (nestedLoopTokens.length) addFail(`${nestedLoopTokens.length} nested loop(s) found; For/While loops cannot be nested.`, nestedLoopTokens);
    if (stack.length) addFail(`Unclosed construct(s): ${stack.map((item) => item.kind).join(', ')}.`, stack.map((item) => item.token));
    else if (constructError) addFail(`Construct error: ${constructError.message}.`, [constructError.token]);
    if (breakTokens.length) addFail('Break must be inside a For or While loop.', breakTokens);
    if (ifTokens.length !== thenCount) addFail(`If/Then count mismatch: If=${ifTokens.length}, Then=${thenCount}.`, ifTokens);

    const displayCommands = [...source.matchAll(/\b(Fix|Sci|Norm)\s*(\d)/g)].map((match) => ({ name: match[1], value: match[2], pos: match.index }));
    const fix0 = displayCommands.filter((item) => item.name === 'Fix' && item.value === '0');
    const norm1 = displayCommands.filter((item) => item.name === 'Norm' && item.value === '1');
    if (fix0.length && (!norm1.length || norm1[norm1.length - 1].pos < fix0[fix0.length - 1].pos)) {
      addFail('Fix 0 requires a later Norm 1.', [fix0[fix0.length - 1]]);
    }
    if (displayCommands.length) {
      const last = displayCommands[displayCommands.length - 1];
      if (last.name !== 'Norm' || last.value !== '1') addFail(`Last Fix/Sci/Norm command is ${last.name} ${last.value}; use Norm 1.`, [last]);
    }

    return { ok: fails.length === 0, fails, warns, issues, totalBytes, stmtMaxBytes };
  }

  return { tokenize, countBytes, locate, checkCompliance, SYMBOL_PALETTE, symbolsForMode };
});
