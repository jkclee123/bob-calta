import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import symbolData from '../src/data/symbols.json' with { type: 'json' };
import { positionSymbolOverlay, tokenizeCode } from '../src/utils/codeSymbols.js';

const programsDirectory = new URL('../src/data/programs/', import.meta.url);

function recognized(code) {
  return tokenizeCode(code).filter(({ symbol }) => symbol).map(({ text }) => text);
}

test('recognizes longest calculator symbols first without requiring separators', () => {
  assert.deepEqual(
    recognized('WhileEndWhileIfEndIfsin⁻¹(sin(AM⁺M⁻M∑xDT₁₀^(^(e^(AnsA'),
    ['WhileEnd', 'While', 'IfEnd', 'If', 'sin⁻¹(', 'sin(', 'A', 'M⁺', 'M⁻', 'M',
      '∑x', 'DT', '₁₀^(', '^(', 'e^(', 'Ans', 'A'],
  );
  assert.deepEqual(
    tokenizeCode('Q👾 42<T⁵\t≥0').map(({ text, symbol }) => [text, Boolean(symbol)]),
    [['Q👾 42', false], ['<', true], ['T⁵\t', false], ['≥', true], ['0', false]],
  );
});

test('every catalog entry has a short label and preserves its key sequences', () => {
  for (const category of Object.values(symbolData.categories)) {
    for (const source of category.symbols) {
      const [part, ...rest] = tokenizeCode(source.symbol);
      assert.equal(rest.length, 0, source.symbol);
      assert.equal(part.text, source.symbol);
      assert.match(part.symbol.label, /\p{Script=Han}/u);
      assert.ok(part.symbol.label.length <= source.description.length);
      assert.equal(
        part.symbol.sequences.map((sequence) => sequence.map(({ text }) => text).join(' ')).join(' / '),
        source.howToType,
        source.symbol,
      );
    }
  }

  const details = (text) => tokenizeCode(text)[0].symbol;
  assert.equal(details('→').label, '變量賦值');
  assert.deepEqual(details('→').sequences.map((sequence) => sequence.map(({ text }) => text)), [
    ['SHIFT', '3', '2'], ['SHIFT', 'RCL'],
  ]);
  assert.deepEqual(details('DT').sequences[0], [
    { text: 'M+', isNote: false },
    { text: '(在 SD 或 REG 模式中)', isNote: true },
  ]);
  assert.deepEqual(details('A').sequences[0][1], { text: '(-)', isNote: false });
  assert.deepEqual(details('(').sequences[0][0], { text: '(', isNote: false });
});

test('recognizes commands across the program catalog and preserves every source line', () => {
  const expected = {
    avalon: ['While', 'WhileEnd', '₁₀^(', '⁻¹', 'Z₀'],
    date_duration: ['ClrStat', 'DT', '∑x', '∑y'],
    dice_roll: ['Rnd(', 'Ran#', 'M⁺', 'M⁻', 'WhileEnd'],
    mastermind: ['Ran#', 'Ans', 'IfEnd', 'DT'],
    poker_dealer: ['Ran#', '≥', 'M⁻', 'Norm'],
    pokemon_casio: ['Ran#', 'maxX', 'maxY', 'Step', 'IfEnd'],
    timer_stopwatch: ['For', 'To', 'Next', 'atm', '▫'],
    timer_with_counter: ['For', 'To', 'Next', 'M⁺', '▫'],
    trigonometry: ['cos⁻¹(', 'sin⁻¹(', 'sin(', 'M⁺'],
  };

  for (const filename of readdirSync(programsDirectory).filter((file) => file.endsWith('.json'))) {
    const { id, code } = JSON.parse(readFileSync(new URL(filename, programsDirectory), 'utf8'));
    const found = new Set();
    for (const line of code) {
      const parts = tokenizeCode(line.code);
      assert.equal(parts.map(({ text }) => text).join(''), line.code, id);
      for (const { text, symbol } of parts) if (symbol) found.add(text);
    }
    assert.ok(found.size > 0, id);
    for (const symbol of expected[id] ?? []) assert.ok(found.has(symbol), `${id}: ${symbol}`);
  }
});

test('places the overlay above or below with viewport insets', () => {
  const viewport = { left: 20, top: 10, width: 300, height: 200 };
  const size = { width: 100, height: 40 };
  assert.deepEqual(
    positionSymbolOverlay([{ left: 30, right: 40, top: 100, bottom: 120 }], size, viewport),
    { left: 28, top: 52 },
  );
  assert.deepEqual(
    positionSymbolOverlay([
      { left: 280, right: 310, top: 21, bottom: 39 },
      { left: 295, right: 315, top: 39, bottom: 57 },
    ], size, viewport),
    { left: 212, top: 65 },
  );
  assert.deepEqual(
    positionSymbolOverlay([{ left: 30, right: 40, top: 100, bottom: 120 }],
      { width: 284, height: 184 }, viewport),
    { left: 28, top: 18 },
  );
});
