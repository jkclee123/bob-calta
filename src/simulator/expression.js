const variables = new Set(['A', 'B', 'C', 'D', 'X', 'Y', 'M', 'Ans']);
const statistics = new Map([
  ['n', 'n'], ['∑x', 'sumX'], ['∑y', 'sumY'], ['maxX', 'maxX'], ['maxY', 'maxY'],
]);

// These values follow the calculator's constant keys. The G offset matters to
// the digit extraction routines, and several keys also form display mnemonics.
const constants = new Map([
  ['π', Math.PI], ['G', 6.672e-11], ['atm', 101325], ['t', 273.15],
  ['F', 96485.3365], ['σ', 5.67051e-8], ['Z₀', 376.730313668],
  ['e', 1.60217733e-19], ['α', 7.29735308e-3], ['h', 6.6260755e-34],
  ['u', 1.6605402e-27], ['k', 1.380658e-23], ['rₑ', 2.81794092e-15],
]);

function finite(value) {
  if (!Number.isFinite(value)) throw new Error('數學錯誤：結果超出有效範圍。');
  return value === 0 ? 0 : value;
}

function significant(value, digits = 15) {
  return Number(finite(value).toPrecision(digits));
}

function shiftDecimal(value, places) {
  const [mantissa, exponent = '0'] = String(value).split('e');
  return Number(`${mantissa}e${Number(exponent) + places}`);
}

function decimalPlaces(value) {
  const [mantissa, exponent] = value.toExponential().split('e');
  return (mantissa.split('.')[1]?.length ?? 0) - Number(exponent);
}

function add(a, b) {
  // Align decimal places before subtracting. Avalon peels digits off a
  // decimal register, so even a small cancellation error changes its branch.
  if (Number.isSafeInteger(a) && Number.isSafeInteger(b)) return significant(a + b);
  const left = significant(a);
  const right = significant(b);
  const places = Math.max(decimalPlaces(left), decimalPlaces(right));
  const scaledLeft = shiftDecimal(left, places);
  const scaledRight = shiftDecimal(right, places);
  if (Number.isSafeInteger(scaledLeft) && Number.isSafeInteger(scaledRight)
      && Number.isSafeInteger(scaledLeft + scaledRight)) {
    return significant(shiftDecimal(scaledLeft + scaledRight, -places));
  }
  return significant(left + right);
}

function roundToPlaces(value, places) {
  const scaled = shiftDecimal(Math.abs(value), places);
  if (!Number.isFinite(scaled)) return value;
  return Math.sign(value) * shiftDecimal(Math.round(scaled), -places);
}

function sinDegrees(angle) {
  const turns = angle % 360;
  if (turns % 180 === 0) return 0;
  return significant(Math.sin(turns * Math.PI / 180));
}

function cosDegrees(angle) {
  const turns = angle % 360;
  if (Math.abs(turns % 180) === 90) return 0;
  return significant(Math.cos(turns * Math.PI / 180));
}

function tanDegrees(angle) {
  const turns = angle % 180;
  if (Math.abs(turns) === 90) throw new Error('數學錯誤：此角度的正切值無定義。');
  return significant(Math.tan(turns * Math.PI / 180));
}

function toDegrees(radians) {
  return significant(radians * (180 / Math.PI));
}

const functions = new Map([
  ['Rnd', (value, fix) => fix == null ? significant(value, 10) : roundToPlaces(value, fix)],
  ['Abs', Math.abs], ['√', Math.sqrt], ['sqrt', Math.sqrt],
  ['log', Math.log10], ['ln', Math.log],
  ['₁₀^', value => 10 ** value], ['e^', Math.exp],
  ['sin', sinDegrees], ['cos', cosDegrees], ['tan', tanDegrees],
  ['sin⁻¹', value => toDegrees(Math.asin(value))],
  ['cos⁻¹', value => toDegrees(Math.acos(value))],
  ['tan⁻¹', value => toDegrees(Math.atan(value))],
]);

function factorial(value) {
  if (!Number.isInteger(value) || value < 0 || value > 170) {
    throw new Error('數學錯誤：階乘超出有效範圍。');
  }
  let result = 1;
  for (let factor = 2; factor <= value; factor += 1) result *= factor;
  return result;
}

const postfix = new Map([
  ['²', value => value ** 2], ['³', value => value ** 3],
  ['⁻¹', value => 1 / value], ['!', factorial],
]);

const binary = new Map([
  ['=', [1, (a, b) => Number(a === b)]], ['≠', [1, (a, b) => Number(a !== b)]],
  ['<', [1, (a, b) => Number(a < b)]], ['≤', [1, (a, b) => Number(a <= b)]],
  ['>', [1, (a, b) => Number(a > b)]], ['≥', [1, (a, b) => Number(a >= b)]],
  ['+', [2, add]], ['-', [2, (a, b) => add(a, -b)]],
  ['×', [3, (a, b) => significant(a * b)]], ['÷', [3, (a, b) => significant(a / b)]],
  ['^', [6, (a, b) => a ** b]],
]);
const impliedProduct = [4, binary.get('×')[1]];
const unaryPrecedence = 5;
const postfixPrecedence = 7;

const aliases = new Map([
  ['*', '×'], ['/', '÷'], ['**', '^'], ['==', '='], ['!=', '≠'], ['<>', '≠'],
  ['>=', '≥'], ['<=', '≤'],
]);

function* tokenize(source) {
  const pattern = /\s+|(?<number>(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[Ee][+-]?[0-9]+)?)|sin⁻¹|cos⁻¹|tan⁻¹|sin|cos|tan|sqrt|log|ln|Rnd|Abs|₁₀\^|e\^(?=\s*\()|Ran#|Ans|maxX|maxY|∑[xy]|atm|Z₀|rₑ|⁻¹|\*\*|[!<>=]=|<>|[ABCDXYMπGtFσeαhukn√²³!+\-×÷*/^()=≠<>≤≥]/gyu;
  let end = 0;
  for (const match of source.matchAll(pattern)) {
    end += match[0].length;
    if (match[0].trim() === '') continue;
    yield match.groups.number === undefined
      ? aliases.get(match[0]) ?? match[0]
      : Number(match[0]);
  }
  if (end < source.length) throw new Error(`語法錯誤：無法辨識「${source[end]}」。`);
}

export function evaluate(source, state = {}) {
  if (typeof source !== 'string') throw new Error('語法錯誤：請輸入算式。');
  const tokens = tokenize(source.replaceAll('−', '-'));
  let token = tokens.next().value;

  function take() {
    const current = token;
    token = tokens.next().value;
    return current;
  }

  function group(depth) {
    const value = expression(1, depth + 1);
    if (token === ')') take();
    else if (token !== undefined) throw new Error('語法錯誤：缺少右括號。');
    return value;
  }

  function primary(depth) {
    const current = take();
    if (typeof current === 'number') return finite(current);
    if (current === '+') return expression(unaryPrecedence, depth + 1);
    if (current === '-') return -expression(unaryPrecedence, depth + 1);
    if (current === '(') return group(depth);
    if (variables.has(current)) return finite(state.vars?.[current] ?? 0);
    if (statistics.has(current)) return finite(state.stats?.[statistics.get(current)] ?? 0);
    if (constants.has(current)) return constants.get(current);
    if (current === 'Ran#') {
      const value = state.random ? state.random() : Math.random();
      if (!(value >= 0 && value < 1)) throw new Error('數學錯誤：亂數超出有效範圍。');
      return Math.floor(value * 1000) / 1000;
    }
    if (functions.has(current) && token === '(') {
      take();
      return finite(functions.get(current)(group(depth), state.fix));
    }
    throw new Error('語法錯誤：缺少有效的運算元。');
  }

  function expression(minimum, depth) {
    if (depth > 128) throw new Error('語法錯誤：算式過於複雜。');
    let left = primary(depth);
    while (token !== undefined) {
      if (postfix.has(token)) {
        if (postfixPrecedence < minimum) break;
        left = finite(postfix.get(take())(left));
        continue;
      }
      // An omitted multiplication sign binds before an explicit × or ÷.
      const implied = token === '(' || token === 'Ran#' || variables.has(token)
        || constants.has(token) || statistics.has(token) || functions.has(token);
      const operator = implied ? impliedProduct : binary.get(token);
      if (!operator || operator[0] < minimum) break;
      const [precedence, apply] = operator;
      const rightAssociative = token === '^';
      if (!implied) take();
      const right = expression(precedence + Number(!rightAssociative), depth + 1);
      left = finite(apply(left, right));
    }
    return left;
  }

  const result = expression(1, 0);
  if (token !== undefined) throw new Error('語法錯誤：算式包含多餘的內容。');
  return finite(result);
}

export function formatNumber(value, fix = null) {
  const rounded = finite(fix == null ? significant(value, 10) : roundToPlaces(finite(value), fix));
  const magnitude = Math.abs(rounded);
  if (magnitude >= 1e10 || (fix == null && magnitude > 0 && magnitude < 1e-9)) {
    return significant(rounded, 10).toExponential().replace('e', 'E');
  }
  if (fix != null) return rounded.toFixed(fix);
  if (magnitude > 0 && magnitude < 1e-6) return rounded.toFixed(18).replace(/0+$/, '');
  return String(rounded);
}
