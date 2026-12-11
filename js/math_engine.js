(function (root, factory) {
  const tokens = typeof module !== 'undefined' && module.exports
    ? require('./tokens.js')
    : root && root.FX50 && root.FX50.Tokens;
  const api = factory(tokens);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.FX50 = root.FX50 || {};
    root.FX50.MathEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Tokens) {
  'use strict';

  const MODES = new Set(['COMP', 'CMPLX', 'BASE', 'SD', 'REG']);
  const ANGLES = new Set(['Deg', 'Rad', 'Gra']);
  const BASES = { Dec: 10, Hex: 16, Bin: 2, Oct: 8 };
  const VARIABLES = ['A', 'B', 'C', 'D', 'X', 'Y', 'M', 'Ans'];
  const STAT_NAMES = new Set([
    'n', 'Σx', 'Σx²', 'x̄', 'σx', 'sx', 'minX', 'maxX', 'Q1', 'Q3', 'Med',
    'Σy', 'Σy²', 'Σxy', 'ȳ', 'σy', 'sy', 'minY', 'maxY', 'a', 'b', 'r'
  ]);
  const FUNCTION_NAMES = [
    'sinh⁻¹', 'cosh⁻¹', 'tanh⁻¹', 'sin⁻¹', 'cos⁻¹', 'tan⁻¹',
    'sinh', 'cosh', 'tanh', 'sin', 'cos', 'tan', 'Abs', 'Conjg',
    'ReP', 'ImP', 'arg', 'Pol', 'Rec', 'Rnd', 'RanInt#', 'Ran#',
    'GCD', 'LCM', 'log', 'ln', '√', '³√'
  ].sort((a, b) => b.length - a.length);
  const FUNC_WITH_PAREN = new Set(FUNCTION_NAMES.filter((name) => name !== 'Ran#'));
  const BASE_OPS = new Set(['And', 'Or', 'Xor', 'Xnor']);
  const RELATIONS = new Set(['=', '≠', '>', '≥', '<', '≤']);

  function createState(mode = 'COMP', angleUnit = 'Deg') {
    const normalizedMode = String(mode).toUpperCase();
    const normalizedAngle = angleUnit === 'Deg' || angleUnit === 'Rad' || angleUnit === 'Gra' ? angleUnit : 'Deg';
    if (!MODES.has(normalizedMode)) throw new Error(`Invalid mode: ${mode}`);
    return {
      mode: normalizedMode,
      angleUnit: normalizedAngle,
      displayMode: 'Norm1',
      displayDigits: 0,
      baseMode: 'Dec',
      vars: Object.fromEntries(VARIABLES.map((name) => [name, 0])),
      _dec: Object.create(null),
      stat: []
    };
  }

  function clearMemory(state) {
    for (const name of VARIABLES) state.vars[name] = 0;
    state._dec = Object.create(null);
  }

  function clearStat(state) {
    state.stat.length = 0;
  }

  function addStatData(state, x, yOrFreq) {
    const entry = { x: real(x), y: undefined };
    if (!Number.isFinite(entry.x)) throw new Error('Math ERROR');
    if (state.mode === 'REG') {
      entry.y = real(yOrFreq);
      if (!Number.isFinite(entry.y)) throw new Error('Math ERROR');
    } else if (yOrFreq != null) {
      const freq = Math.max(0, Math.trunc(real(yOrFreq)));
      if (!Number.isFinite(freq)) throw new Error('Math ERROR');
      entry.freq = freq;
    }
    state.stat.push(entry);
  }

  function isComplex(value) {
    return !!value && typeof value === 'object' && typeof value.re === 'number' && typeof value.im === 'number';
  }

  function isFraction(value) {
    return !!value && typeof value === 'object' && value.kind === 'frac' && Number.isInteger(value.num) && Number.isInteger(value.den);
  }

  function complex(re, im = 0) {
    if (Math.abs(im) < 1e-14) return re;
    return { re, im };
  }

  const DEC_PREC = 24;

  function isDec(value) {
    return !!value && typeof value === 'object' && value.kind === 'dec';
  }

  function decNormalize(m, e) {
    if (m === 0n) return { kind: 'dec', m: 0n, e: 0 };
    const negative = m < 0n;
    let abs = negative ? -m : m;
    const digits = abs.toString();
    if (digits.length > DEC_PREC) {
      const cut = digits.length - DEC_PREC;
      const scale = 10n ** BigInt(cut);
      const quotient = abs / scale;
      const remainder = abs % scale;
      abs = remainder * 2n >= scale ? quotient + 1n : quotient;
      e += cut;
    }
    return { kind: 'dec', m: negative ? -abs : abs, e };
  }

  function decFromString(text) {
    const clean = String(text).trim().replace(/[ᴇE]/g, 'e').replace(/\(–\)/g, '-').replace(/[–−]/g, '-');
    const [mantissa, expText] = clean.split('e');
    const negative = mantissa.startsWith('-');
    const unsigned = negative ? mantissa.slice(1) : mantissa.startsWith('+') ? mantissa.slice(1) : mantissa;
    const dot = unsigned.indexOf('.');
    const digits = (dot < 0 ? unsigned : unsigned.slice(0, dot) + unsigned.slice(dot + 1)) || '0';
    const fracLen = dot < 0 ? 0 : unsigned.length - dot - 1;
    const exp = (expText ? Number(expText) : 0) - fracLen;
    if (!/^\d+$/.test(digits) || !Number.isFinite(exp)) return null;
    const m = BigInt(digits);
    return decNormalize(negative ? -m : m, exp);
  }

  function decFromNumber(value) {
    if (!Number.isFinite(value)) return null;
    if (value === 0) return { kind: 'dec', m: 0n, e: 0 };
    if (Number.isInteger(value) && Math.abs(value) < 1e21) return decNormalize(BigInt(value), 0);
    return decFromString(value.toPrecision(15));
  }

  function decToNumber(value) {
    if (!isDec(value)) return Number(value);
    if (value.m === 0n) return 0;
    return Number(`${value.m}e${value.e}`);
  }

  function toExternal(value) {
    return isDec(value) ? decToNumber(value) : value;
  }

  function readVar(state, name) {
    const cached = state._dec && state._dec[name];
    if (cached && decToNumber(cached) === state.vars[name]) return cached;
    return state.vars[name];
  }

  function storeVar(state, name, value) {
    state.vars[name] = toExternal(value);
    if (!state._dec) state._dec = Object.create(null);
    if (isDec(value)) state._dec[name] = value;
    else delete state._dec[name];
  }

  function asDec(value) {
    if (isDec(value)) return value;
    if (isFraction(value)) return decDiv(decNormalize(BigInt(value.num), 0), decNormalize(BigInt(value.den), 0));
    if (typeof value === 'number') return decFromNumber(value);
    return null;
  }

  function real(value) {
    if (isDec(value)) return decToNumber(value);
    if (isFraction(value)) return value.num / value.den;
    if (isComplex(value)) return value.re;
    return Number(value);
  }

  function parts(value) {
    if (isComplex(value)) return [value.re, value.im];
    if (isDec(value)) return [decToNumber(value), 0];
    if (isFraction(value)) return [value.num / value.den, 0];
    return [Number(value), 0];
  }

  function rational(num, den) {
    if (den === 0) throw new Error('Math ERROR');
    if (!Number.isSafeInteger(num) || !Number.isSafeInteger(den)) return decDiv(decFromNumber(num), decFromNumber(den));
    if (den < 0) { num = -num; den = -den; }
    const gcd = gcdInt(Math.abs(num), den);
    num /= gcd; den /= gcd;
    if (Math.abs(num) > 9999999999 || den > 9999) return decDiv(decFromNumber(num), decFromNumber(den));
    return { kind: 'frac', num, den };
  }

  function gcdInt(a, b) {
    while (b) [a, b] = [b, a % b];
    return a || 1;
  }

  function fractionParts(value) {
    if (isFraction(value)) return [value.num, value.den];
    if (Number.isSafeInteger(value)) return [value, 1];
    return null;
  }

  function decMsd(da) {
    if (da.m === 0n) return -Infinity;
    const len = (da.m < 0n ? -da.m : da.m).toString().length;
    return da.e + len;
  }

  function decAdd(da, db) {
    if (da.m === 0n) return db;
    if (db.m === 0n) return da;
    const msdDiff = decMsd(da) - decMsd(db);
    if (msdDiff > DEC_PREC + 2) return da;
    if (msdDiff < -(DEC_PREC + 2)) return db;
    const diff = da.e - db.e;
    if (diff >= 0) return decNormalize(da.m * (10n ** BigInt(diff)) + db.m, db.e);
    return decNormalize(da.m + db.m * (10n ** BigInt(-diff)), da.e);
  }

  function decMul(da, db) {
    if (da.m === 0n || db.m === 0n) return { kind: 'dec', m: 0n, e: 0 };
    return decNormalize(da.m * db.m, da.e + db.e);
  }

  function decDiv(da, db) {
    if (db.m === 0n) throw new Error('Math ERROR');
    if (da.m === 0n) return { kind: 'dec', m: 0n, e: 0 };
    const negative = (da.m < 0n) !== (db.m < 0n);
    const am = da.m < 0n ? -da.m : da.m;
    const bm = db.m < 0n ? -db.m : db.m;
    const shift = Math.max(0, bm.toString().length - am.toString().length) + DEC_PREC + 1;
    const scaled = am * (10n ** BigInt(shift));
    const quotient = scaled / bm;
    const remainder = scaled % bm;
    const rounded = remainder * 2n >= bm ? quotient + 1n : quotient;
    return decNormalize(negative ? -rounded : rounded, da.e - db.e - shift);
  }

  function decCompare(da, db) {
    if (da.m === 0n && db.m === 0n) return 0;
    if (da.m <= 0n && db.m > 0n) return -1;
    if (da.m >= 0n && db.m < 0n) return 1;
    if (da.m === 0n) return db.m > 0n ? -1 : 1;
    if (db.m === 0n) return da.m > 0n ? 1 : -1;
    const msdDiff = decMsd(da) - decMsd(db);
    if (msdDiff > 0) return da.m > 0n ? 1 : -1;
    if (msdDiff < 0) return da.m > 0n ? -1 : 1;
    const diff = da.e - db.e;
    const lhs = diff >= 0 ? da.m * (10n ** BigInt(diff)) : da.m;
    const rhs = diff >= 0 ? db.m : db.m * (10n ** BigInt(-diff));
    return lhs < rhs ? -1 : (lhs > rhs ? 1 : 0);
  }

  function decRoundDigits(da, digits) {
    const targetExp = -digits;
    if (da.m === 0n || da.e >= targetExp) return da;
    const cut = targetExp - da.e;
    if (cut > DEC_PREC + 2) return { kind: 'dec', m: 0n, e: 0 };
    const scale = 10n ** BigInt(cut);
    const abs = da.m < 0n ? -da.m : da.m;
    const q = abs / scale;
    const rem = abs % scale;
    const rounded = rem * 2n >= scale ? q + 1n : q;
    return decNormalize(da.m < 0n ? -rounded : rounded, targetExp);
  }

  function add(a, b) {
    if (isComplex(a) || isComplex(b)) { const [ar, ai] = parts(a), [br, bi] = parts(b); return complex(ar + br, ai + bi); }
    const af = fractionParts(a), bf = fractionParts(b);
    if (af && bf && (isFraction(a) || isFraction(b))) return rational(af[0] * bf[1] + bf[0] * af[1], af[1] * bf[1]);
    const da = asDec(a), db = asDec(b);
    if (da && db) return decAdd(da, db);
    return real(a) + real(b);
  }

  function subtract(a, b) {
    if (isComplex(a) || isComplex(b)) { const [ar, ai] = parts(a), [br, bi] = parts(b); return complex(ar - br, ai - bi); }
    const af = fractionParts(a), bf = fractionParts(b);
    if (af && bf && (isFraction(a) || isFraction(b))) return rational(af[0] * bf[1] - bf[0] * af[1], af[1] * bf[1]);
    const da = asDec(a), db = asDec(b);
    if (da && db) return decAdd(da, { kind: 'dec', m: -db.m, e: db.e });
    return real(a) - real(b);
  }

  function multiply(a, b) {
    if (isComplex(a) || isComplex(b)) { const [ar, ai] = parts(a), [br, bi] = parts(b); return complex(ar * br - ai * bi, ar * bi + ai * br); }
    const af = fractionParts(a), bf = fractionParts(b);
    if (af && bf && (isFraction(a) || isFraction(b))) return rational(af[0] * bf[0], af[1] * bf[1]);
    const da = asDec(a), db = asDec(b);
    if (da && db) return decMul(da, db);
    return real(a) * real(b);
  }

  function divide(a, b) {
    if (isComplex(a) || isComplex(b)) {
      const [ar, ai] = parts(a), [br, bi] = parts(b), d = br * br + bi * bi;
      if (d === 0) throw new Error('Math ERROR');
      return complex((ar * br + ai * bi) / d, (ai * br - ar * bi) / d);
    }
    const af = fractionParts(a), bf = fractionParts(b);
    if (real(b) === 0) throw new Error('Math ERROR');
    if (af && bf && (isFraction(a) || isFraction(b))) return rational(af[0] * bf[1], af[1] * bf[0]);
    const da = asDec(a), db = asDec(b);
    if (da && db) return decDiv(da, db);
    return real(a) / real(b);
  }

  function negate(value) {
    if (isDec(value)) return { kind: 'dec', m: -value.m, e: value.e };
    if (isComplex(value)) return complex(-value.re, -value.im);
    if (isFraction(value)) return rational(-value.num, value.den);
    return -Number(value);
  }

  function angleToRadians(value, state) {
    if (state.angleUnit === 'Deg') return value * Math.PI / 180;
    if (state.angleUnit === 'Gra') return value * Math.PI / 200;
    return value;
  }

  function radiansToAngle(value, state) {
    if (state.angleUnit === 'Deg') return value * 180 / Math.PI;
    if (state.angleUnit === 'Gra') return value * 200 / Math.PI;
    return value;
  }

  function formatReal(value, state) {
    if (!Number.isFinite(value)) return String(value);
    if (Object.is(value, -0) || Math.abs(value) < 5e-15) value = 0;
    const mode = state.displayMode || 'Norm1';
    const digits = Math.max(0, Math.min(9, Number(state.displayDigits) || 0));
    if (mode === 'Fix') return value.toFixed(digits);
    if (mode === 'Sci') {
      if (value === 0) return digits ? `0.${'0'.repeat(digits)}×10^0` : '0×10^0';
      const [mantissa, exponent] = value.toExponential(digits).split('e');
      return `${mantissa}×10^${Number(exponent)}`;
    }
    const precision = 10;
    const abs = Math.abs(value);
    const threshold = mode === 'Norm2' ? 1e-9 : 1e-2;
    if (abs !== 0 && (abs < threshold || abs >= 1e10)) {
      const [mantissa, exponent] = value.toExponential(precision - 1).split('e');
      return `${trimDecimal(mantissa)}E${Number(exponent)}`;
    }
    return trimDecimal(value.toPrecision(precision));
  }

  function trimDecimal(text) {
    if (!text.includes('.')) return text;
    return text.replace(/0+$/, '').replace(/\.$/, '');
  }

  function formatValue(value, state, asFraction = false, fractionStyle = 'mixed') {
    if (asFraction && isFraction(value)) return formatFraction(value.num, value.den, fractionStyle === 'improper');
    if (state.mode === 'BASE' && !isComplex(value)) {
      const n = Math.trunc(real(value)) | 0;
      return (n >>> 0).toString(BASES[state.baseMode] || 10).toUpperCase();
    }
    if (isComplex(value)) {
      const re = formatReal(value.re, state), im = Math.abs(value.im);
      if (Math.abs(value.im) < 1e-14) return re;
      const imaginary = Math.abs(im - 1) < 1e-14 ? 'i' : `${formatReal(im, state)}i`;
      if (Math.abs(value.re) < 1e-14) return value.im < 0 ? `−${imaginary}` : imaginary;
      return `${re}${value.im < 0 ? '−' : '+'}${imaginary}`;
    }
    return formatReal(isFraction(value) ? value.num / value.den : Number(value), state);
  }

  function formatFraction(num, den, improper = false) {
    if (den < 0) { num = -num; den = -den; }
    const sign = num < 0 ? '−' : '';
    num = Math.abs(num);
    const whole = Math.floor(num / den), rem = num % den;
    if (!rem) return `${sign}${whole}`;
    if (improper) return `${sign}${num}┘${den}`;
    if (whole) return `${sign}${whole}┘${rem}┘${den}`;
    return `${sign}${rem}┘${den}`;
  }

  function normalizeTokens(input) {
    const source = Array.isArray(input) ? input : Tokens.tokenize(input);
    const raw = source.map((token) => ({ ...token, text: String(token.text) }));
    const result = [];
    for (let i = 0; i < raw.length; i++) {
      const token = raw[i];
      if (token.text === '(–)') token.text = '−';
      let joined = null;
      if (token.text.length === 1 && /[A-Za-z]/.test(token.text)) {
        const candidate = raw.slice(i, i + 6).map((part) => part.text).join('');
        joined = FUNCTION_NAMES.find((name) => candidate.startsWith(name) && raw.slice(i, i + name.length).every((part) => part.text.length === 1));
        if (joined) {
          result.push({ text: joined, kind: 'math', pos: token.pos });
          i += joined.length - 1;
          continue;
        }
      }
      result.push(token);
    }
    return result;
  }

  function statValue(name, state) {
    const data = [];
    for (const entry of state.stat) {
      const count = state.mode === 'REG' ? 1 : (entry.freq == null ? 1 : entry.freq);
      for (let i = 0; i < count; i++) data.push(entry);
    }
    const xs = data.map((item) => item.x), ys = data.map((item) => item.y).filter(Number.isFinite);
    const sum = (items) => items.reduce((total, item) => total + item, 0);
    const mean = (items) => items.length ? sum(items) / items.length : NaN;
    const variance = (items, sample) => {
      if (!items.length || (sample && items.length < 2)) return NaN;
      const avg = mean(items), denom = items.length - (sample ? 1 : 0);
      return sum(items.map((item) => (item - avg) ** 2)) / denom;
    };
    const median = (items) => {
      const sorted = items.slice().sort((a, b) => a - b), mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    };
    const sortedX = xs.slice().sort((a, b) => a - b);
    const xMean = mean(xs), yMean = mean(ys);
    const sxx = sum(xs.map((x) => (x - xMean) ** 2));
    const syy = sum(ys.map((y) => (y - yMean) ** 2));
    const sxy = sum(data.map((item) => (item.x - xMean) * (item.y - yMean)));
    const values = {
      n: xs.length, 'Σx': sum(xs), 'Σx²': sum(xs.map((x) => x * x)), 'x̄': xMean,
      'σx': Math.sqrt(variance(xs, false)), sx: Math.sqrt(variance(xs, true)),
      minX: sortedX[0], maxX: sortedX[sortedX.length - 1],
      Q1: sortedX.length ? median(sortedX.slice(0, Math.floor(sortedX.length / 2))) : NaN,
      Q3: sortedX.length ? median(sortedX.slice(Math.ceil(sortedX.length / 2))) : NaN,
      Med: sortedX.length ? median(sortedX) : NaN,
      'Σy': sum(ys), 'Σy²': sum(ys.map((y) => y * y)),
      'Σxy': sum(data.map((item) => item.x * item.y)), 'ȳ': yMean,
      'σy': Math.sqrt(variance(ys, false)), sy: Math.sqrt(variance(ys, true)),
      minY: ys.length ? Math.min(...ys) : NaN, maxY: ys.length ? Math.max(...ys) : NaN,
      a: ys.length && sxx ? yMean - (sxy / sxx) * xMean : (ys.length ? yMean : NaN),
      b: ys.length && sxx ? sxy / sxx : NaN,
      r: ys.length && sxx && syy ? sxy / Math.sqrt(sxx * syy) : NaN
    };
    if (state.mode !== 'REG' && ['Σy', 'Σy²', 'Σxy', 'ȳ', 'σy', 'sy', 'minY', 'maxY', 'a', 'b', 'r'].includes(name)) throw new Error('Syntax ERROR');
    return values[name];
  }

  function applyFunction(name, args, state) {
    const x = args[0];
    const [re, im] = parts(x);
    const angle = angleToRadians(re, state);
    if (name === 'Abs') return isComplex(x) ? Math.hypot(re, im) : Math.abs(re);
    if (name === 'arg') return radiansToAngle(Math.atan2(im, re), state);
    if (name === 'Conjg') return isComplex(x) ? complex(re, -im) : x;
    if (name === 'ReP') return isComplex(x) ? re : x;
    if (name === 'ImP') return im;
    if (name === 'Pol') {
      const y = real(args[1]);
      const radius = Math.hypot(re, y);
      const theta = radiansToAngle(Math.atan2(y, re), state);
      state.vars.X = radius; state.vars.Y = theta;
      return radius;
    }
    if (name === 'Rec') {
      const theta = angleToRadians(real(args[1]), state);
      const xVal = re * Math.cos(theta), yVal = re * Math.sin(theta);
      state.vars.X = xVal; state.vars.Y = yVal;
      return xVal;
    }
    if (name === 'Rnd') {
      if (!isComplex(x) && state.displayMode === 'Fix') {
        const dec = asDec(x);
        if (dec) return decRoundDigits(dec, state.displayDigits);
      }
      const round = (part) => {
        if (state.displayMode === 'Fix' || state.displayMode === 'Sci') {
          const scale = 10 ** state.displayDigits;
          return Math.sign(part) * Math.floor(Math.abs(part) * scale + 0.5 + Number.EPSILON) / scale;
        }
        return Number(Number(part).toPrecision(10));
      };
      if (isComplex(x)) return complex(round(re), round(im));
      return round(re);
    }
    if (name === 'Ran#') return Math.random();
    if (name === 'RanInt#') return Math.floor(Math.random() * (real(args[1]) - real(x) + 1)) + real(x);
    if (name === 'GCD') return gcdInt(Math.abs(Math.trunc(real(x))), Math.abs(Math.trunc(real(args[1]))));
    if (name === 'LCM') return Math.abs(real(x) * real(args[1])) / gcdInt(Math.abs(real(x)), Math.abs(real(args[1])));
    if (name === 'log' && args.length === 2) return Math.log(real(args[1])) / Math.log(real(x));
    if (name === 'log') return Math.log10(re);
    if (name === 'ln') return Math.log(re);
    if (name === '√') {
      if (state.mode === 'CMPLX' && re < 0 && im === 0) return complex(0, Math.sqrt(-re));
      if (re < 0 && im === 0) throw new Error('Math ERROR');
      if (isComplex(x)) {
        const magnitude = Math.hypot(re, im), rr = Math.sqrt((magnitude + re) / 2), ii = Math.sign(im || 1) * Math.sqrt((magnitude - re) / 2);
        return complex(rr, ii);
      }
      return Math.sqrt(re);
    }
    if (name === '³√') return Math.sign(re) * Math.abs(re) ** (1 / 3);
    if (name === 'sin' || name === 'cos' || name === 'tan') return Math[name](angle);
    if (name === 'sin⁻¹' || name === 'cos⁻¹' || name === 'tan⁻¹') {
      const inverse = name === 'sin⁻¹' ? Math.asin(re) : name === 'cos⁻¹' ? Math.acos(re) : Math.atan(re);
      return radiansToAngle(inverse, state);
    }
    if (name === 'sinh') return Math.sinh(re);
    if (name === 'cosh') return Math.cosh(re);
    if (name === 'tanh') return Math.tanh(re);
    if (name === 'sinh⁻¹') return Math.asinh(re);
    if (name === 'cosh⁻¹') return Math.acosh(re);
    if (name === 'tanh⁻¹') return Math.atanh(re);
    return NaN;
  }

  function syntaxError(tokens, index) {
    const error = new Error('Syntax ERROR');
    const token = tokens[index];
    const last = tokens[tokens.length - 1];
    if (token && Number.isFinite(token.pos)) error.at = token.pos;
    else if (last && Number.isFinite(last.pos)) error.at = last.pos + String(last.text).length;
    return error;
  }

  class Parser {
    constructor(tokens, state) { this.tokens = tokens; this.i = 0; this.state = state; }
    fail(index = this.i - 1) { return syntaxError(this.tokens, index); }
    peek(text) { return this.tokens[this.i] && (text == null || this.tokens[this.i].text === text) ? this.tokens[this.i] : null; }
    take(text) { if (!this.peek(text)) return null; return this.tokens[this.i++]; }
    expect(text) { if (!this.take(text)) throw this.fail(this.i); }

    parse() {
      let value = this.parseBitwise();
      if (this.take('→')) {
        const target = this.tokens[this.i++];
        if (!target || !['A', 'B', 'C', 'D', 'X', 'Y', 'M'].includes(target.text)) throw this.fail();
        storeVar(this.state, target.text, value);
        storeVar(this.state, 'Ans', value);
      }
      const memory = this.peek();
      if (memory && ['M+', 'M-', 'M−', 'M−'].includes(memory.text)) {
        this.i++;
        const delta = value;
        const currentM = readVar(this.state, 'M');
        storeVar(this.state, 'M', memory.text === 'M+' ? add(currentM, delta) : subtract(currentM, delta));
        storeVar(this.state, 'Ans', delta);
      }
      if (this.i < this.tokens.length) throw this.fail(this.i);
      storeVar(this.state, 'Ans', value);
      return toExternal(value);
    }

    parseBitwise() {
      let value = this.parseRelation();
      while (this.peek() && BASE_OPS.has(this.peek().text)) {
        const op = this.tokens[this.i++].text, right = this.parseRelation();
        if (this.state.mode !== 'BASE') throw this.fail();
        const a = Math.trunc(real(value)) | 0, b = Math.trunc(real(right)) | 0;
        value = op === 'And' ? a & b : op === 'Or' ? a | b : op === 'Xor' ? a ^ b : ~(a ^ b);
      }
      return value;
    }

    parseRelation() {
      let value = this.parseAdd();
      while (this.peek() && RELATIONS.has(this.peek().text)) {
        const op = this.tokens[this.i++].text, right = this.parseAdd();
        if (isComplex(value) || isComplex(right)) {
          const [ar, ai] = parts(value), [br, bi] = parts(right);
          if (!['=', '≠'].includes(op)) throw new Error('Math ERROR');
          value = Number(op === '=' ? ar === br && ai === bi : ar !== br || ai !== bi);
        } else {
          const da = asDec(value), db = asDec(right);
          if (da && db) {
            const cmp = decCompare(da, db);
            value = Number(op === '=' ? cmp === 0 : op === '≠' ? cmp !== 0 : op === '>' ? cmp > 0 : op === '≥' ? cmp >= 0 : op === '<' ? cmp < 0 : cmp <= 0);
          } else {
            const a = real(value), b = real(right);
            value = Number(op === '=' ? a === b : op === '≠' ? a !== b : op === '>' ? a > b : op === '≥' ? a >= b : op === '<' ? a < b : a <= b);
          }
        }
      }
      return value;
    }

    parseAdd() {
      let value = this.parseExplicitMultiply();
      while (this.peek() && ['+', '-', '−', '–'].includes(this.peek().text)) {
        const op = this.tokens[this.i++].text, right = this.parseExplicitMultiply();
        value = op === '+' ? add(value, right) : subtract(value, right);
      }
      return value;
    }

    parseExplicitMultiply() {
      let value = this.parseUnary();
      while (this.peek() && ['×', '÷', 'nPr', 'nCr'].includes(this.peek().text)) {
        const op = this.tokens[this.i++].text, right = this.parseUnary();
        if (op === '×') value = multiply(value, right);
        else if (op === '÷') value = divide(value, right);
        else {
          const n = Math.trunc(real(value)), r = Math.trunc(real(right));
          if (r < 0 || n < r || n < 0) throw new Error('Math ERROR');
          let result = 1;
          for (let k = 0; k < (op === 'nPr' ? r : Math.min(r, n - r)); k++) result *= n - k;
          if (op === 'nCr') for (let k = 2; k <= Math.min(r, n - r); k++) result /= k;
          value = result;
        }
      }
      return value;
    }

    parseUnary() {
      if (this.take('+')) return this.parseUnary();
      if (this.take('−') || this.take('-') || this.take('–')) return negate(this.parseUnary());
      if (this.take('Not')) {
        if (this.state.mode !== 'BASE') throw this.fail();
        return ~(Math.trunc(real(this.parseUnary())) | 0);
      }
      return this.parseImplicit();
    }

    startsFactor(token) {
      if (!token) return false;
      if (token.kind === 'number' || token.kind === 'var' || token.kind === 'stat' || token.kind === 'cmplx') return true;
      return ['(', 'π', 'e', 'Ans', 'i', '√', '³√', 'e^(', '10^('].includes(token.text) || FUNCTION_NAMES.includes(token.text) || FUNC_WITH_PAREN.has(token.text.replace(/\($/, ''));
    }

    parseImplicit() {
      let value = this.parsePowerRoot();
      while (this.startsFactor(this.peek()) && !['Not'].includes(this.peek().text)) {
        value = multiply(value, this.parsePowerRoot());
      }
      return value;
    }

    parsePowerRoot() {
      let value = this.parsePostfix();
      if (this.take('∠')) {
        const angle = real(this.parseUnary());
        const radians = angleToRadians(angle, this.state);
        value = complex(real(value) * Math.cos(radians), real(value) * Math.sin(radians));
      }
      if (this.take('^')) {
        const exponent = this.parseUnary();
        if (isComplex(value) || isComplex(exponent)) value = complexPow(value, exponent);
        else value = real(value) ** real(exponent);
      }
      if (this.take('ˣ')) {
        let radicand;
        if (this.take('√(')) {
          radicand = this.parseBitwise();
          this.take(')');
        } else {
          this.expect('√');
          radicand = this.parseUnary();
        }
        value = real(radicand) ** (1 / real(value));
      }
      return value;
    }

    parsePostfix() {
      let value = this.parsePrimary();
      while (this.peek()) {
        const op = this.peek().text;
        if (op === '²' || op === '³' || op === '⁻¹') {
          this.i++;
          if (op === '²') value = multiply(value, value);
          else if (op === '³') value = multiply(multiply(value, value), value);
          else value = divide(1, value);
        } else if (op === '!') {
          this.i++; const n = real(value);
          if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error('Math ERROR');
          let result = 1; for (let i = 2; i <= n; i++) result *= i; value = result;
        } else if (op === '%') { this.i++; value = divide(value, 100); }
        else if (op === '°') { this.i++; }
        else if (op === 'ʳ') { this.i++; value = radiansToAngle(real(value), this.state); }
        else if (op === '┘' || op === '⌟') {
          this.i++;
          const second = this.parsePrimary();
          if (this.take('┘') || this.take('⌟')) {
            const third = this.parsePrimary();
            const whole = real(value), numerator = real(second), denominator = real(third);
            value = rational(Math.sign(whole || 1) * (Math.abs(whole) * denominator + numerator), denominator);
          } else {
            const numerator = fractionParts(value), denominator = fractionParts(second);
            value = numerator && denominator
              ? rational(numerator[0] * denominator[1], numerator[1] * denominator[0])
              : rational(real(value), real(second));
          }
        } else break;
      }
      return value;
    }

    parsePrimary() {
      const token = this.tokens[this.i++];
      if (!token) throw this.fail();
      let text = token.text;
      if (text === '10^(') {
        const exponent = this.parseBitwise();
        this.take(')');
        if (isComplex(exponent)) return complexPow(10, exponent);
        const expVal = real(exponent);
        if (Number.isInteger(expVal) && Math.abs(expVal) <= 100) return decNormalize(1n, expVal);
        return 10 ** expVal;
      }
      if (text === 'e^(') {
        const exponent = this.parseBitwise();
        this.take(')');
        return complexPow(Math.E, exponent);
      }
      if (text.endsWith('(') && FUNCTION_NAMES.includes(text.slice(0, -1))) {
        return this.parseFunction(text.slice(0, -1), true);
      }
      if (FUNCTION_NAMES.includes(text)) return this.parseFunction(text, false);
      if (token.kind === 'number') {
        const parsed = decFromString(text);
        return parsed || Number(text.replace(/[ᴇE]/g, 'e').replace(/\(–\)/g, '-').replace(/[–−]/g, '-'));
      }
      if (text === '(') {
        const value = this.parseBitwise();
        this.take(')');
        return value;
      }
      if (text === 'π') return Math.PI;
      if (text === 'e') return Math.E;
      if (text === 'ᴇ') {
        let sign = 1;
        const signToken = this.peek();
        if (signToken && ['+', '-', '−', '–'].includes(signToken.text)) {
          if (signToken.text !== '+') sign = -1;
          this.i++;
        }
        const exponent = this.tokens[this.i++];
        if (!exponent || exponent.kind !== 'number' || !/^\d+$/.test(exponent.text)) throw this.fail();
        return decNormalize(1n, sign * Number(exponent.text));
      }
      if (text === 'i') {
        if (this.state.mode !== 'CMPLX') throw this.fail();
        return complex(0, 1);
      }
      if (this.state.mode === 'BASE' && this.state.baseMode === 'Hex' && /^[A-F]$/.test(text)) return parseInt(text, 16);
      if (text === 'Not') {
        if (this.state.mode !== 'BASE') throw this.fail();
        return ~(Math.trunc(real(this.parseUnary())) | 0);
      }
      if (text === '∠') {
        const angle = Number(this.parsePostfix()), magnitude = Number(this.pendingPolarMagnitude);
        return complex(magnitude * Math.cos(angleToRadians(angle, this.state)), magnitude * Math.sin(angleToRadians(angle, this.state)));
      }
      if (text === 'Dec' || text === 'Hex' || text === 'Bin' || text === 'Oct') {
        this.state.baseMode = text;
        const next = this.tokens[this.i++];
        if (!next) return 0;
        this.i--;
        return this.parsePrimary();
      }
      if (STAT_NAMES.has(text)) return statValue(text, this.state);
      if (text === 'Ans' || ['A', 'B', 'C', 'D', 'X', 'Y', 'M'].includes(text)) return readVar(this.state, text);
      if (token.kind === 'base') {
        if (this.state.mode !== 'BASE') throw this.fail();
        return parseInt(text, BASES[this.state.baseMode] || 10);
      }
      throw this.fail();
    }

    parseFunction(name, hasOpeningParen) {
      const args = [];
      if (hasOpeningParen) {
        if (this.take(')')) return applyFunction(name, [], this.state);
        args.push(this.parseBitwise());
        while (this.take(',')) args.push(this.parseBitwise());
        this.take(')'); // Hardware permits an omitted closing parenthesis at end of input.
      } else {
        if (name === 'Ran#' && !this.startsFactor(this.peek())) return applyFunction(name, [], this.state);
        args.push(this.parsePowerRoot());
      }
      if (name === 'Ran#') return applyFunction(name, args, this.state);
      return applyFunction(name, args, this.state);
    }
  }

  function complexPow(base, exponent) {
    const [ar, ai] = parts(base), [br, bi] = parts(exponent);
    const radius = Math.hypot(ar, ai), theta = Math.atan2(ai, ar);
    if (radius === 0) return 0;
    const logR = Math.log(radius), magnitude = Math.exp(br * logR - bi * theta), phase = bi * logR + br * theta;
    return complex(magnitude * Math.cos(phase), magnitude * Math.sin(phase));
  }

  function evaluateOne(tokens, state) {
    const first = tokens[0] && tokens[0].text;
    if (first === 'ClrMemory') { clearMemory(state); return 0; }
    if (first === 'ClrStat') { clearStat(state); return 0; }
    if (first === 'M+' || first === 'M-' || first === 'M−') {
      const delta = readVar(state, 'Ans');
      const currentM = readVar(state, 'M');
      storeVar(state, 'M', first === 'M+' ? add(currentM, delta) : subtract(currentM, delta));
      return toExternal(delta);
    }
    if (['Fix', 'Sci', 'Norm'].includes(first)) {
      const digitsToken = tokens[1];
      const digits = digitsToken ? Number(digitsToken.text) : 0;
      if (!Number.isInteger(digits) || digits < 0 || digits > 9) throw new Error('Math ERROR');
      state.displayMode = first === 'Norm' ? `Norm${digits || 1}` : first;
      state.displayDigits = digits;
      return state.vars.Ans;
    }
    if (first === 'Dec' || first === 'Hex' || first === 'Bin' || first === 'Oct') {
      state.baseMode = first;
      if (tokens.length === 1) return state.vars.Ans;
      tokens = tokens.slice(1);
    }
    if (state.mode === 'BASE') {
      tokens = tokens.map((token) => {
        if (/^[0-9A-F]$/.test(token.text) && token.text.length === 1 && Number.isNaN(Number(token.text))) return { ...token, kind: 'base' };
        return token;
      });
    }
    return new Parser(tokens, state).parse();
  }

  function evaluateExpression(exprOrTokens, state) {
    if (!state || !state.vars) throw new Error('Invalid calculator state');
    let tokens = normalizeTokens(exprOrTokens);
    if (!tokens.length) throw new Error('Syntax ERROR');
    if (tokens.some((token) => token.text === ':')) {
      let value = state.vars.Ans, start = 0;
      for (let i = 0; i <= tokens.length; i++) {
        if (i === tokens.length || tokens[i].text === ':') {
          if (i > start) value = evaluateOne(tokens.slice(start, i), state);
          start = i + 1;
        }
      }
      return { value, formatted: formatValue(value, state), ...(isFraction(value) ? { fractionFormatted: formatValue(value, state, true) } : {}) };
    }
    const value = evaluateOne(tokens, state);
    return { value, formatted: formatValue(value, state), ...(isFraction(value) ? { fractionFormatted: formatValue(value, state, true) } : {}) };
  }

  return { createState, evaluateExpression, formatValue, clearMemory, clearStat, addStatData };
});
