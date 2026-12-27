import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createSimulator } from '../src/simulator/runtime.js'

function open(id, options) {
  const program = JSON.parse(readFileSync(new URL(`../src/data/programs/${id}.json`, import.meta.url), 'utf8'))
  return createSimulator(program, options)
}

function state(sim, status, display, prompt = '') {
  const snapshot = sim.snapshot()
  assert.equal(snapshot.status, status, snapshot.message)
  if (display !== undefined) assert.equal(snapshot.display, display)
  if (status === 'input') assert.equal(snapshot.prompt, prompt)
  return snapshot
}

function input(sim, prompt, value, display) {
  state(sim, 'input', display, prompt)
  sim.submit(value)
}

function output(sim, display) {
  state(sim, 'output', display)
  sim.submit('')
}

function clock() {
  let time = 60000
  return {
    now: () => time,
    advance(milliseconds, sim) {
      time += milliseconds
      sim?.tick()
    },
  }
}

function sequence(values) {
  let index = 0
  return () => values[index++]
}

test('dice roll reads defaults and rerolls only the requested positions', () => {
  const sim = open('dice_roll', { random: sequence([.84, .34, 0, .5, .167, .67, .167]) })
  state(sim, 'idle')
  sim.start()
  input(sim, 'A', '', '5')
  input(sim, 'B', '', '6')
  input(sim, 'Y', '24', '24136')
  const result = state(sim, 'input', '22156', 'Y')
  assert.equal(result.line, 5)
  assert.equal(result.vars.M, 22156)
})

test('date duration counts days across years and Gregorian leap days', () => {
  const sim = open('date_duration')
  for (const [start, end, days] of [
    ['20240415', '20250609', '420'],
    ['19000228', '19000301', '1'],
    ['20000228', '20000301', '2'],
    ['20240229', '20240229', '0'],
  ]) {
    sim.start()
    input(sim, 'X', start)
    input(sim, 'Y', end)
    const { vars } = state(sim, 'done', days)
    assert.equal(vars.M, Number(days))
  }
})

test('trigonometry pauses on each side and angle, then shows the area', () => {
  const sim = open('trigonometry')
  sim.start()
  for (const [prompt, value] of Object.entries({ A: '8', D: '0', B: '5', X: '0', C: '7', Y: '0' })) {
    input(sim, prompt, value)
  }
  for (const expected of [8, 81.7868, 5, 38.2132, 7, 60]) {
    const { display } = state(sim, 'output')
    assert.ok(Math.abs(Number(display) - expected) < 0.0001, display)
    sim.submit('')
  }
  assert.ok(Math.abs(Number(state(sim, 'done').display) - 17.320508) < 0.0001)
})

test('mastermind scores exact and partial matches and retains the puzzle on restart', () => {
  const sim = open('mastermind', { random: sequence([.001, .456, .123]) })
  sim.start()
  input(sim, 'X', '4', '0')
  input(sim, 'Y', '1345', '0')
  output(sim, '1.2')
  input(sim, 'Y', '1234')
  output(sim, '1234')
  sim.stop()
  state(sim, 'stopped')
  sim.start()
  input(sim, 'X', '', '0')
  input(sim, 'Y', '1234')
  state(sim, 'output', '1234')
})

test('poker deals all 52 cards without repeats and reports an empty deck in Chinese', () => {
  const rolls = Array.from({ length: 52 }, (_, index) => (19 * index + 3) / 1000)
  rolls.splice(1, 0, rolls[0])
  const sim = open('poker_dealer', { random: sequence(rolls) })
  sim.start()
  input(sim, 'M', '0', '0')
  const cards = new Set()
  for (let remaining = 52; remaining > 0; remaining--) {
    input(sim, 'M', '1', String(remaining))
    const { display } = state(sim, 'output')
    assert.match(display, /^(?:[1-9]|1[0-3])\.[1-4]$/)
    cards.add(display)
    sim.submit('')
  }
  assert.equal(cards.size, 52)
  input(sim, 'M', '1', '0')
  assert.match(state(sim, 'error').message, /牌堆已空.*洗牌/)
  sim.start()
  input(sim, 'M', '0', '0')
  state(sim, 'input', '52', 'M')
})

test('Avalon deals every role, accepts task votes and advances discussion by elapsed time', () => {
  const time = clock()
  const sim = open('avalon', { random: () => .01, now: time.now })
  sim.start()
  input(sim, 'M', '0', '60')
  input(sim, 'A', '10')
  input(sim, 'B', '3')
  input(sim, 'C', '2')
  const roles = ['BAD 3', 'BAD 2', 'BAD 1', 'GσσD 1', 'GσσD 2', ...Array(5).fill('GσσD 69')]
  for (const [index, role] of roles.entries()) {
    output(sim, String(index - 10))
    output(sim, role)
  }

  input(sim, 'M', '2', '60')
  input(sim, 'D', '2')
  input(sim, 'D', '1')
  input(sim, 'D', '0')
  output(sim, 'tFBσYZ₀')
  output(sim, '1')
  input(sim, 'M', '', '60')
  time.advance(59999, sim)
  state(sim, 'running')
  time.advance(1, sim)
  input(sim, 'M', '-10', '60')
  output(sim, '1')
  state(sim, 'input', '60', 'M')
})

test('Pokémon handles hit messages, range draws and direct health changes', () => {
  const sim = open('pokemon_casio', { random: sequence([.6, .9, .5]) })
  sim.start()
  input(sim, 'M', '0.7', '100')
  output(sim, 'Yeαh')
  input(sim, 'M', '70')
  output(sim, 'FuCkeD')
  input(sim, 'M', '13')
  input(sim, 'A', '', '1')
  input(sim, 'B', '', '3')
  output(sim, '2')
  input(sim, 'M', '99')
  input(sim, 'D', '-50')
  input(sim, 'C', '170', '159')
  input(sim, 'M', '170', '159')
  output(sim, '120')
  state(sim, 'done', '71')
})

test('Pokémon records damage settings and handles a critical strike pause', () => {
  const sim = open('pokemon_casio', { random: sequence([.025, .222, .9, 0]) })
  sim.start()
  input(sim, 'M', '', '100')
  input(sim, 'Y', '90', '0')
  input(sim, 'A', '55', '0')
  input(sim, 'B', '', '0')
  input(sim, 'D', '100', '0')
  input(sim, 'B', '', '0')
  input(sim, 'C', '', '0')
  input(sim, 'X', '4', '0')
  input(sim, 'X', '1')
  input(sim, 'M', '', '1')
  output(sim, 'Cret')
  input(sim, 'D', '', '-120')
  input(sim, 'C', '')
  input(sim, 'M', '')
  output(sim, '39')
  state(sim, 'done', '25')

  sim.start()
  input(sim, 'M', '-1')
  state(sim, 'input', '-78', 'D')
})

test('timer handles fractional hours and ON freezes the stopwatch for restart', () => {
  const time = clock()
  const sim = open('timer_stopwatch', { now: time.now })
  sim.start()
  input(sim, 'Y', '30÷3600', '0°0′0″')
  time.advance(29000, sim)
  state(sim, 'running')
  time.advance(1000, sim)
  input(sim, 'Y', '0', '0°0′30″')
  time.advance(12340)
  sim.stop()
  state(sim, 'stopped')
  time.advance(5000, sim)
  sim.start()
  state(sim, 'input', '0°0′12.34″', 'Y')
  sim.reset()
  state(sim, 'input', '0°0′0″', 'Y')
})

test('counter tracks timed rounds, repeats the previous duration and accepts a new count', () => {
  const time = clock()
  const sim = open('timer_with_counter', { now: time.now })
  sim.start()
  input(sim, 'Y', '0', '0°0′0″')
  input(sim, 'Y', '60', '0°0′0″')
  time.advance(60000, sim)
  input(sim, 'Y', '', '1°1′0″')
  time.advance(60000, sim)
  input(sim, 'Y', '-3', '2°1′0″')
  input(sim, 'Y', '60', '3°0′0″')
  time.advance(5000, sim)
  sim.stop()
  sim.start()
  state(sim, 'input', '4°0′5″', 'Y')
})

test('invalid input is retryable and a non-terminating roll has a bounded error', () => {
  const sim = open('dice_roll', { random: () => .999 })
  sim.start()
  input(sim, 'A', 'oops', '5')
  assert.match(state(sim, 'input', '5', 'A').message, /請輸入有效/)
  input(sim, 'A', '1')
  input(sim, 'B', '6')
  assert.match(state(sim, 'error').message, /循環次數過多/)
})

test('invalid dates, dice settings and an empty saved game can be corrected in place', () => {
  const dates = open('date_duration')
  dates.start()
  input(dates, 'X', '20230229')
  assert.match(state(dates, 'input', '0', 'X').message, /有效/)
  input(dates, 'X', '20240229')
  input(dates, 'Y', '20240228')
  assert.match(state(dates, 'input', '0', 'Y').message, /早於/)
  input(dates, 'Y', '20240301')
  state(dates, 'done', '1')

  const dice = open('dice_roll')
  dice.start()
  input(dice, 'A', '1.5')
  input(dice, 'A', '5', '5')
  input(dice, 'B', '0')
  assert.match(state(dice, 'input', '6', 'B').message, /整數/)

  const game = open('mastermind')
  game.start()
  input(game, 'X', '')
  assert.match(state(game, 'input', '0', 'X').message, /尚未開局/)
  input(game, 'X', '4')
  state(game, 'input', '0', 'Y')
})

test('timers show remaining or elapsed time while running', () => {
  const time = clock()
  const sim = open('timer_stopwatch', { now: time.now })
  sim.start()
  input(sim, 'Y', '60')
  time.advance(15000, sim)
  state(sim, 'running', '0°0′45″')
  sim.reset()
  input(sim, 'Y', '0')
  time.advance(15300, sim)
  state(sim, 'running', '0°0′15.3″')
  sim.stop()
  state(sim, 'stopped', '0°0′15.3″')
})
