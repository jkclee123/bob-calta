import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluate, formatNumber } from '../src/simulator/expression.js';

function calculator(vars = {}, settings = {}) {
  return {
    vars: { A: 0, B: 0, C: 0, D: 0, X: 0, Y: 0, M: 0, Ans: 0, ...vars },
    stats: { n: 0, sumX: 0, sumY: 0, maxX: 0, maxY: 0 },
    fix: null,
    random: () => 0,
    ...settings,
  };
}

test('uses calculator precedence for explicit and implied multiplication', () => {
  const timer = calculator({ D: 90000, A: 50, B: 3600 });
  assert.equal(evaluate('D÷AB', timer), 0.5);
  assert.equal(evaluate('D÷A×B', timer), 6480000);
  assert.equal(evaluate('−X÷BA', calculator({ X: -3, A: 10, B: 3 })), 0.1);
  assert.equal(evaluate('2(3+4)(5-2'), 42);
  assert.equal(evaluate('2 + 3 * (4 - 1) / 2'), 6.5);
});

test('supports postfix functions, powers, and scientific notation', () => {
  assert.equal(evaluate('-2²'), -4);
  assert.equal(evaluate('(-2)^4 + 2^3^2'), 528);
  assert.equal(evaluate('2^-3 + 8⁻¹ + 2³ + 3!'), 14.25);
  assert.equal(evaluate('4E-2 + 5e-3 + .5'), 0.545);
  assert.equal(evaluate('X₁₀^(-D', calculator({ X: 234, D: 2 })), 2.34);
  assert.equal(evaluate('√(9)+log(100)+ln(e^(1'), 6);
});

test('returns numeric comparisons with the programs’ omitted closing parentheses', () => {
  const state = calculator({ D: 2, A: 4, M: 3, Y: 3 });
  assert.equal(evaluate('(D<0)+(D>A-1', state), 0);
  assert.equal(evaluate('(Y<0)+(Y=M', state), 1);
  assert.equal(evaluate('Y≠M', state), 0);
  assert.equal(evaluate('Y>=M', state), 1);
  assert.equal(evaluate('D≤A-1', state), 1);
  assert.equal(evaluate('1+2=3'), 1);
  assert.equal(evaluate('0.1+0.2=0.3'), 1);
});

test('preserves the decimal digits used by the Avalon register', () => {
  let M = 1 + 10 ** -3 + 10 ** -6 + 10 ** -9;
  const digits = [];
  for (let i = 0; i < 10; i += 1) {
    const state = calculator({ M });
    digits.push(evaluate('M≥1', state));
    M = evaluate('10(M-(M≥1', state);
  }
  assert.deepEqual(digits, [1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
  const state = calculator({ X: 2, C: 4 });
  const D = evaluate('(Gσσ)⁻¹(69-(68-X)(X< C', state);
  assert.equal(formatNumber(evaluate('GσσD', calculator({ D })), 0), '3');
});

test('uses degrees, including exact zeros for date arithmetic', () => {
  assert.equal(evaluate('sin(180)+cos(270)+tan(-360)'), 0);
  assert.equal(evaluate('sin⁻¹(.5)+cos⁻¹(.5)+tan⁻¹(1)'), 135);
  const leapDay = '(sin(45B)=0)(sin(1.8B)≠0)+(0=sin(.45B';
  assert.equal(evaluate(leapDay, calculator({ B: 1900 })), 0);
  assert.equal(evaluate(leapDay, calculator({ B: 2000 })), 1);
  assert.equal(evaluate(leapDay, calculator({ B: 2024 })), 1);
  assert.equal(evaluate(leapDay, calculator({ B: 2025 })), 0);
  assert.equal(evaluate('√(A²+B²-2ABcos(Y', calculator({ A: 5, B: 8, Y: 60 })), 7);
});

test('reads statistics and special constants from the program notation', () => {
  const state = calculator({}, { stats: { n: 2, sumX: 12, sumY: 18, maxX: 7, maxY: 10 } });
  assert.equal(evaluate('∑x+∑y+n+maxX+maxY+Ans', state), 49);
  assert.equal(evaluate('atm', state), 101325);
  assert.equal(evaluate('G', state), 6.672e-11);
  assert.equal(evaluate('π', state), Math.PI);
  assert.ok(evaluate('Gσσ', state) > 0);
});

test('Rnd uses Fix with ties away from zero and retains the G boundary offset', () => {
  const state = calculator({ X: 20240301, Ans: 340 }, { fix: 0 });
  assert.equal(evaluate('Rnd(G-.5+X₁₀^(-4', state), 2024);
  assert.equal(evaluate('Rnd(Ans-10Rnd(.1Ans-.5+G)-.5+G', state), 0);
  assert.equal(evaluate('Rnd(2+.5-G)', state), 2);
  assert.equal(evaluate('Rnd(-2.5)', state), -3);
  assert.equal(evaluate('Rnd(1.005)', calculator({}, { fix: 2 })), 1.01);
  assert.equal(evaluate('Rnd(1÷3)'), 0.3333333333);
  assert.equal(evaluate('1÷3', state), 0.333333333333333);
});

test('quantizes each Ran# draw and preserves the dice rejection boundary', () => {
  const draws = [0.0009, 0.45678, 0.99999];
  const state = calculator({}, { random: () => draws.shift() });
  assert.equal(evaluate('Ran#+Ran#₁₀^(3)+Ran#₁₀^(6', state), 999456);
  assert.equal(draws.length, 0);
  const roll = 'Rnd(10³Ran#÷Rnd(10³÷B-.5)+.5';
  assert.equal(evaluate(roll, calculator({ B: 6 }, { fix: 0, random: () => 0.995 })), 6);
  assert.equal(evaluate(roll, calculator({ B: 6 }, { fix: 0, random: () => 0.996 })), 7);
});

test('formats the LCD using Fix or Norm 2', () => {
  assert.equal(formatNumber(12.345, 2), '12.35');
  assert.equal(formatNumber(-1.005, 2), '-1.01');
  assert.equal(formatNumber(2, 3), '2.000');
  assert.equal(formatNumber(-0.001, 2), '0.00');
  assert.equal(formatNumber(1 / 3, null), '0.3333333333');
  assert.equal(formatNumber(0.000000001, null), '0.000000001');
  assert.equal(formatNumber(0.0000000001, null), '1E-10');
  assert.equal(formatNumber(12345678901, null), '1.23456789E+10');
});

test('rejects malformed and nonreal expressions with Traditional Chinese errors', () => {
  for (const source of ['', '1+', '1..2', '3 4', '(1+2))', 'Rnd()', 'A→B',
    'alert(1)', '1÷0', '0÷0=0', '√(-1)', 'tan(90)', '(-1)!', '1E999']) {
    assert.throws(() => evaluate(source), /^(Error: )?(語法|數學)錯誤/u, source);
  }
});

test('reads frozen state without changing memory or display mode', () => {
  const state = calculator({ A: 2, Ans: 3 }, { fix: 0 });
  Object.freeze(state.vars);
  Object.freeze(state.stats);
  Object.freeze(state);
  assert.equal(evaluate('Rnd(AAns+.5', state), 7);
  assert.equal(state.vars.Ans, 3);
});
