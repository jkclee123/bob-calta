import { evaluate, formatNumber } from './expression.js'

const VARIABLES = ['A', 'B', 'C', 'D', 'X', 'Y', 'M', 'Ans']
const TEXT_OUTPUTS = new Set(['Yeαh', 'FuCkeD', 'Cret', 'tFBσYZ₀'])
const ROLE_OUTPUTS = new Set(['GσσD', 'BAD'])
const MAX_STEPS = 50000
const TIMER_TICK_MS = 20

class CalculatorError extends Error {}

function compile(code) {
  const instructions = []
  const labels = new Map()
  const blocks = []

  for (const [line, row] of code.entries()) {
    for (const [, source, separator] of row.code.matchAll(/([^:◢]+)([:◢]|$)/g)) {
      let statement = source.trim()
      const branch = statement.match(/^(Then|Else)(?:\s+|$)/)
      if (branch) {
        instructions.push({ statement: branch[1], line, pause: false })
        statement = statement.slice(branch[0].length).trim()
      }
      if (statement) instructions.push({ statement, line, pause: separator === '◢' })
    }
  }

  for (const [index, instruction] of instructions.entries()) {
    const { statement } = instruction
    const label = statement.match(/^Lbl (\d+)$/)
    if (label) labels.set(label[1], index)

    const block = statement.match(/^(If|While|For) /)
    if (block) blocks.push({ type: block[1], index })

    if (statement === 'Else') {
      const current = blocks.at(-1)
      if (current?.type !== 'If' || current.alternative !== undefined) {
        throw new CalculatorError('程式的 Else 缺少對應的 If。')
      }
      current.alternative = index
    }

    const startType = { IfEnd: 'If', WhileEnd: 'While', Next: 'For' }[statement]
    if (startType) {
      const current = blocks.pop()
      if (current?.type !== startType) {
        throw new CalculatorError('程式的條件或循環指令未配對。')
      }
      const opening = instructions[current.index]
      opening.end = index
      instruction.start = current.index
      if (current.alternative !== undefined) {
        opening.alternative = current.alternative
        instructions[current.alternative].end = index
      }
    }
  }

  if (blocks.length) throw new CalculatorError('程式的條件或循環尚未結束。')
  return { instructions, labels }
}

function newStats() {
  return { n: 0, sumX: 0, sumY: 0, maxX: 0, maxY: 0 }
}

function formatAngle(value) {
  const absolute = Math.abs(value)
  const centiseconds = Math.round((absolute % 1) * 360000)
  const degrees = Math.floor(absolute) + Math.floor(centiseconds / 360000)
  const minutes = Math.floor(centiseconds / 6000) % 60
  const seconds = (centiseconds % 6000) / 100
  return `${value < 0 ? '−' : ''}${degrees}°${minutes}′${seconds}″`
}

function checkInput(id, prompt, value, vars) {
  if (id === 'date_duration') {
    const year = Math.floor(value / 10000)
    const month = Math.floor(value / 100) % 100
    const day = value % 100
    const date = new Date(Date.UTC(year, month - 1, day))
    if (!Number.isInteger(value) || year < 1000 || year > 9999 ||
        date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      return '請輸入有效的八位數日期。'
    }
    if (prompt === 'Y' && value < vars.X) return '結束日期不可早於開始日期。'
  }
  if (id === 'dice_roll' && prompt !== 'Y' && (!Number.isInteger(value) || value < 1 || value > 9)) {
    return '請輸入 1 至 9 的整數。'
  }
  if (id === 'mastermind' && prompt === 'X' && !value && !vars.C) {
    return '尚未開局，請輸入 4 至 8 的整數。'
  }
  return ''
}

export function createSimulator(program, { random = Math.random, now = () => Date.now() } = {}) {
  const state = {
    vars: Object.fromEntries(VARIABLES.map(name => [name, 0])),
    stats: newStats(),
    fix: null,
    random,
  }
  const angleVariables = new Set()
  const forLoops = new Map()
  let instructions
  let labels
  let pc = 0
  let status = 'idle'
  let prompt = ''
  let display = ''
  let message = ''
  let line = 0
  let timer
  let stopwatch = false

  function read(source) {
    const value = evaluate(source.replaceAll('▫', ''), state)
    if (!Number.isFinite(value)) throw new CalculatorError('計算結果超出範圍。請檢查輸入值。')
    return value
  }

  function store(name, value, angle = false) {
    state.vars[name] = Object.is(value, -0) ? 0 : value
    if (angle) angleVariables.add(name)
    else angleVariables.delete(name)
  }

  function show(value, angle = false) {
    display = angle ? formatAngle(value) : formatNumber(value, state.fix)
  }

  function fail(error) {
    status = 'error'
    prompt = ''
    message = error instanceof CalculatorError
      ? error.message
      : '無法完成計算。請檢查輸入值，再重新執行程式。'
    timer = undefined
  }

  function jump(target) {
    for (const [start, loop] of forLoops) {
      if (target <= start || target > loop.end) forLoops.delete(start)
    }
    pc = target
  }

  function record(source) {
    const [sample, frequency] = source.split(';')
    const [xSource, ySource] = sample.split(',')
    const x = read(xSource)
    const y = ySource === undefined ? 0 : read(ySource)
    const count = frequency === undefined ? 1 : read(frequency)
    if (!Number.isInteger(count) || count < 0) {
      throw new CalculatorError('統計頻數必須是非負整數。')
    }
    if (count === 0) return
    const { stats } = state
    stats.maxX = stats.n === 0 ? x : Math.max(stats.maxX, x)
    stats.maxY = stats.n === 0 ? y : Math.max(stats.maxY, y)
    stats.n += count
    stats.sumX += x * count
    stats.sumY += y * count
  }

  function startTimer(name, initial, limit, step, end) {
    const intervals = (limit - initial) / step
    // Decimal-hour inputs can leave a small floating-point error at an integer boundary.
    const count = Math.floor(Math.abs(intervals - Math.round(intervals)) < 1e-8
      ? Math.round(intervals) : intervals) + 1
    const duration = count * TIMER_TICK_MS
    const startedAt = now()
    if (!Number.isSafeInteger(duration) || !Number.isFinite(startedAt + duration)) {
      throw new CalculatorError('計時時間超出範圍。請輸入較短的時間。')
    }
    timer = { name, initial, step, count, startedAt, deadline: startedAt + duration }
    pc = end + 1
    status = 'running'
    message = stopwatch ? '秒錶計時中。' : '倒數計時中。'
    show(stopwatch ? 0 : duration / 3600000, true)
  }

  function updateTimer(finish) {
    const currentTime = now()
    const { name, initial, step, count, startedAt, deadline } = timer
    const elapsed = Math.max(0, currentTime - startedAt)
    const iterations = currentTime >= deadline
      ? count : Math.floor(elapsed / TIMER_TICK_MS)
    store(name, initial + step * iterations)
    show((stopwatch ? iterations : count - iterations) * TIMER_TICK_MS / 3600000, true)
    if (finish && currentTime >= deadline) {
      timer = undefined
      message = ''
      run()
    }
  }

  function execute(instruction, index) {
    let { statement } = instruction
    const parts = statement.split('⇒')
    statement = parts.pop()
    if (!parts.every(condition => read(condition) !== 0)) return

    const goto = statement.match(/^Goto (\d+)$/)
    if (goto) {
      const target = labels.get(goto[1])
      if (target === undefined) throw new CalculatorError('找不到跳轉標籤。')
      jump(target)
      return
    }

    if (statement.startsWith('If ')) {
      if (!read(statement.slice(3))) pc = (instruction.alternative ?? instruction.end) + 1
      return
    }
    if (statement === 'Else') {
      pc = instruction.end + 1
      return
    }
    if (statement.startsWith('While ')) {
      if (!read(statement.slice(6))) pc = instruction.end + 1
      return
    }
    if (statement === 'WhileEnd') {
      pc = instruction.start
      return
    }

    const loop = statement.match(/^For (.+)→([ABCDXYM]) To (.+?)(?: Step (.+))?$/)
    if (loop) {
      const [, from, name, to, by] = loop
      const initial = read(from)
      store(name, initial)
      const limit = read(to)
      const step = by === undefined ? 1 : read(by)
      const { end } = instruction
      if (step === 0) throw new CalculatorError('循環的步長不可為零。')
      if (step > 0 ? initial > limit : initial < limit) {
        pc = end + 1
      } else if (end === pc && (
        program.id === 'timer_stopwatch' ||
        program.id === 'timer_with_counter' ||
        program.id === 'avalon'
      )) {
        startTimer(name, initial, limit, step, end)
      } else {
        forLoops.set(index, { name, limit, step, end })
      }
      return
    }
    if (statement === 'Next') {
      const { start } = instruction
      const activeLoop = forLoops.get(start)
      if (!activeLoop) throw new CalculatorError('找不到正在執行的循環。')
      const { name, step, limit } = activeLoop
      const value = state.vars[name] + step
      store(name, value)
      if (step > 0 ? value <= limit : value >= limit) pc = start + 1
      else forLoops.delete(start)
      return
    }

    const input = statement.match(/^\?→([ABCDXYM])$/)
    if (input) {
      prompt = input[1]
      show(state.vars[prompt], angleVariables.has(prompt))
      status = 'input'
      return
    }

    if (statement === 'ClrStat') {
      state.stats = newStats()
    } else if (statement === 'Norm 2') {
      state.fix = null
      show(state.vars.Ans, angleVariables.has('Ans'))
    } else if (/^Fix [0-9]$/.test(statement)) {
      state.fix = Number(statement.slice(4))
      show(state.vars.Ans, angleVariables.has('Ans'))
    } else if (statement.endsWith('DT')) {
      record(statement.slice(0, -2))
    } else if (!/^(Lbl \d+|Then|IfEnd|Deg)$/.test(statement)) {
      const assignment = statement.match(/^(.+)→([ABCDXYM])$/)
      const memory = statement.match(/^(.+)M([⁺⁻])$/)
      if (TEXT_OUTPUTS.has(statement)) {
        display = statement
      } else if (ROLE_OUTPUTS.has(statement)) {
        const value = read(statement)
        store('Ans', value)
        display = `${statement} ${formatNumber(value, state.fix)}`
      } else {
        const source = (assignment ?? memory)?.[1] ?? statement
        const angle = source.includes('▫')
        const value = read(source)
        if (assignment) store(assignment[2], value, angle)
        if (memory) store('M', state.vars.M + (memory[2] === '⁺' ? value : -value))
        store('Ans', value, angle)
        show(value, angle)
      }
    }

    if (instruction.pause) status = 'output'
  }

  function run() {
    status = 'running'
    try {
      for (let step = 0; step < MAX_STEPS; step++) {
        if (pc >= instructions.length) {
          status = 'done'
          return
        }
        const index = pc++
        const instruction = instructions[index]
        line = instruction.line
        execute(instruction, index)
        if (status !== 'running' || timer) return
      }
      throw new CalculatorError('程式循環次數過多。請檢查輸入值，再重新執行程式。')
    } catch (error) {
      fail(error)
    }
  }

  function start() {
    if (timer) updateTimer(false)
    timer = undefined
    stopwatch = false
    forLoops.clear()
    pc = 0
    line = 0
    prompt = ''
    display = ''
    message = ''
    try {
      ({ instructions, labels } = compile(program.code))
      run()
    } catch (error) {
      fail(error)
    }
  }

  function submit(inputString = '') {
    if (status === 'output') {
      run()
      return
    }
    if (status !== 'input') return

    const input = inputString.trim()
    let value = state.vars[prompt]
    if (input) {
      try {
        value = read(input)
      } catch {
        message = '請輸入有效的數字或算式。'
        return
      }
    }
    message = checkInput(program.id, prompt, value, state.vars)
    if (message) return
    if (program.id === 'timer_stopwatch') stopwatch = value <= 0
    if (program.id === 'poker_dealer' && prompt === 'M' && value !== 0 && state.vars.D <= 0) {
      fail(new CalculatorError('牌堆已空。請重新執行程式，在 M 輸入 0 洗牌。'))
      return
    }

    store(prompt, value, !input && angleVariables.has(prompt))
    store('Ans', value, angleVariables.has(prompt))
    prompt = ''
    message = ''
    run()
  }

  return {
    start,
    reset() {
      timer = undefined
      for (const name of VARIABLES) store(name, 0)
      state.fix = null
      state.stats = newStats()
      start()
    },
    submit,
    stop() {
      if (!['running', 'input', 'output'].includes(status)) return
      if (timer) updateTimer(false)
      timer = undefined
      status = 'stopped'
      prompt = ''
      message = '程式已停止。重新執行可沿用記憶。'
    },
    tick() {
      if (timer) updateTimer(true)
    },
    snapshot() {
      const output = status === 'output' ? instructions[pc - 1].statement : ''
      return { status, prompt, display, message, line, output, vars: { ...state.vars } }
    },
  }
}
