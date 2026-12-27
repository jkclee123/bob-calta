import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createSimulator } from '../simulator/runtime.js';
import InlineText from './InlineText';
import './ProgramSimulator.css';

const statusText = {
  idle: ['待機', '按「執行」開始程式。'],
  input: ['等待輸入', '輸入數值或算式後按 EXE。留空並按 EXE 可接受畫面上的值。'],
  output: ['顯示結果', '按 EXE 繼續執行程式。'],
  running: ['執行中', '程式正在執行。按 ON 可以中止。'],
  done: ['執行完畢', '按「重新執行」可保留變數並由程式開頭再執行。'],
  stopped: ['已中止', '按「重新執行」可保留變數並由程式開頭再執行。'],
  error: ['發生錯誤', '可重新執行程式，或清除變數後再試。'],
};

const functionKeys = [
  ['(', '(', '左括號'],
  [')', ')', '右括號'],
  ['^', '^', '次方'],
  ['DEL', 'delete', 'DEL 刪除最後一個字元'],
  ['AC', 'clear', 'AC 清除輸入'],
];

const numberKeys = [
  ['7', '7'], ['8', '8'], ['9', '9'], ['÷', '÷', '除'],
  ['4', '4'], ['5', '5'], ['6', '6'], ['×', '×', '乘'],
  ['1', '1'], ['2', '2'], ['3', '3'], ['−', '−', '減'],
  ['0', '0'], ['.', '.', '小數點'], ['EXE', 'submit', 'EXE 確認或繼續'], ['+', '+', '加'],
];

const keyboardActions = {
  Enter: 'submit',
  '=': 'submit',
  Escape: 'stop',
  Backspace: 'delete',
  Delete: 'delete',
  Clear: 'clear',
  '*': '×',
  '/': '÷',
  '-': '−',
};

function ProgramSimulator({ active, program }) {
  const [runtime] = useState(() => {
    const simulator = createSimulator(program);
    simulator.start();
    return simulator;
  });
  const [snapshot, setSnapshot] = useState(() => runtime.snapshot());
  const [draft, setDraft] = useState('');
  const device = useRef(null);

  const { status, prompt, display, message, line, vars } = snapshot;
  const canEnter = status === 'input';
  const canSubmit = canEnter || status === 'output';
  const canStop = canSubmit || status === 'running';
  const [statusLabel, guidance] = statusText[status];
  const currentLine = program.code[line];
  const inputHint = canEnter && (currentLine?.prompts?.[prompt] ?? currentLine?.comment);
  const resultLabel = status === 'done' ? program.resultLabel : currentLine?.outputs?.[snapshot.output];
  const title = canEnter ? `輸入 ${prompt}` : resultLabel || statusLabel;
  const variables = Object.entries(vars).sort(([left], [right]) => left.localeCompare(right));
  const hasDraft = canEnter && draft !== '';

  useEffect(() => {
    if (active && document.activeElement?.matches('.tab-button[aria-current="page"]')) {
      device.current.focus({ preventScroll: true });
    }
  }, [active]);

  useEffect(() => {
    if (status !== 'running') return;

    const interval = window.setInterval(() => {
      runtime.tick();
      setSnapshot(runtime.snapshot());
    }, 125);

    return () => window.clearInterval(interval);
  }, [runtime, status]);

  function run(restartWithEmptyMemory) {
    device.current.focus({ preventScroll: true });
    if (restartWithEmptyMemory) runtime.reset();
    else runtime.start();
    setDraft('');
    setSnapshot(runtime.snapshot());
  }

  function press(action) {
    if (canEnter && message && action !== 'submit') {
      setSnapshot({ ...snapshot, message: '' });
    }
    if (action === 'submit' && canSubmit) {
      runtime.submit(canEnter ? draft : '');
      const next = runtime.snapshot();
      if (next.status !== 'input' || !next.message) setDraft('');
      setSnapshot(next);
      return true;
    } else if (action === 'stop' && canStop) {
      runtime.stop();
    } else if (canEnter && action === 'delete') {
      setDraft((text) => text.slice(0, -1));
      return true;
    } else if (canEnter && action === 'clear') {
      setDraft('');
      return true;
    } else if (canEnter && action.length === 1) {
      setDraft((text) => text.length < 100 ? text + action : text);
      return true;
    } else {
      return false;
    }

    setDraft('');
    setSnapshot(runtime.snapshot());
    return true;
  }

  const onKeyDown = useEffectEvent((event) => {
    if (!active || event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'Enter' && event.target.closest?.('a[href], button, summary')) return;

    const key = event.key.toUpperCase();
    const action = Object.hasOwn(keyboardActions, event.key)
      ? keyboardActions[event.key]
      : /^[0-9.+()^×÷−ABCDMXY]$/.test(key) ? key : null;

    if (!action || (event.repeat && (action === 'submit' || action === 'stop'))) return;
    if (press(action)) {
      event.preventDefault();
      if (action.length === 1 && device.current !== document.activeElement) {
        device.current.focus({ preventScroll: true });
      }
    }
  });

  useEffect(() => {
    if (!active) return;
    const handleKeyDown = (event) => onKeyDown(event);
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [active]);

  function clickKey(event, action) {
    if (event.detail > 0) device.current.focus({ preventScroll: true });
    press(action);
  }

  function renderKey([label, action, accessibleName]) {
    const isEdit = action === 'delete' || action === 'clear';
    const isSubmit = action === 'submit';
    const isOperator = ['÷', '×', '−', '+'].includes(action);
    const variant = isSubmit ? 'exe' : isEdit ? 'edit' : isOperator ? 'operator' : undefined;

    return (
      <button
        key={action}
        type="button"
        className="simulator-key"
        data-variant={variant}
        aria-label={accessibleName}
        disabled={isSubmit ? !canSubmit : !canEnter}
        onClick={(event) => clickKey(event, action)}
      >
        {label}
      </button>
    );
  }

  return (
    <section className="program-simulator" id="simulator" aria-label="程式模擬器">
      <div className="simulator-device" ref={device} tabIndex={-1} role="group" aria-label="計算機">
        <div className="simulator-device-header">
          <div className="simulator-device-name">
            <span>CASIO</span>
            <small>fx-50FH II 模擬器</small>
          </div>
          <button
            type="button"
            className="simulator-key simulator-power"
            disabled={!canStop}
            aria-label="ON 中止程式"
            aria-keyshortcuts="Escape"
            onClick={(event) => clickKey(event, 'stop')}
          >
            ON
          </button>
        </div>
        <div className="simulator-bezel">
          <div className="simulator-lcd" role="status" aria-atomic="true" aria-live={status === 'running' ? 'off' : 'polite'}>
            <div className="simulator-lcd-indicators">
              <span>{program.mode}</span>
              <span className="simulator-lcd-status" data-status={status}>{statusLabel}</span>
            </div>
            <div className="simulator-lcd-readout">
              <span className="simulator-lcd-prompt">{canEnter ? title : resultLabel}</span>
              <samp className="simulator-lcd-value">{hasDraft ? draft : display}</samp>
            </div>
            <p className="simulator-lcd-hint">
              {canEnter && (message || (hasDraft ? 'EXE 確認輸入' : 'EXE 接受目前值'))}
              {status === 'output' && 'EXE 繼續'}
              {status === 'running' && 'ON 中止'}
            </p>
            {!canEnter && message && <span className="simulator-lcd-announcement">{message}</span>}
          </div>
        </div>
        <div className="simulator-function-keys" role="group" aria-label="算式和編輯鍵">
          {functionKeys.map(renderKey)}
        </div>
        <div className="simulator-number-keys" role="group" aria-label="數字和運算鍵">
          {numberKeys.map(renderKey)}
        </div>
      </div>

      <div className="simulator-sidebar">
        <div className="simulator-guide">
          <h2>{title}</h2>
          {message && message !== guidance && <p className={canEnter || status === 'error' ? 'simulator-warning' : undefined}><InlineText text={message} /></p>}
          {inputHint && <p><InlineText text={inputHint} /></p>}
          {(!message || status === 'error') && <p>{guidance}</p>}
          <div className="simulator-actions">
            <button type="button" onClick={() => run(false)}>
              {status === 'idle' ? '執行' : '重新執行'}
            </button>
            <button type="button" onClick={() => run(true)}>清除記憶並執行</button>
            {canEnter && program.id === 'timer_with_counter' && prompt === 'Y' && vars.X > 0 && (
              <button type="button" onClick={() => {
                setDraft('M+X');
                device.current.focus({ preventScroll: true });
              }}>沿用上一輪時間</button>
            )}
          </div>
        </div>

        <div className="simulator-details">
          <details>
            <summary>
              目前程式行
              {currentLine && <span className="simulator-line-number">第 {line + 1} 行</span>}
            </summary>
            <div className="simulator-detail-body">
              {currentLine ? (
                <>
                  <pre><code>{currentLine.code}</code></pre>
                  {currentLine.comment && <p><InlineText text={currentLine.comment} /></p>}
                </>
              ) : <p>目前沒有執行中的程式行。</p>}
            </div>
          </details>
          <details>
            <summary>變數記憶</summary>
            <div className="simulator-detail-body">
              {variables.length ? (
                <dl className="simulator-variables">
                  {variables.map(([name, value]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              ) : <p>目前沒有已儲存的變數。</p>}
            </div>
          </details>
        </div>

        <p className="simulator-shortcuts">
          鍵盤可直接輸入算式。<kbd>Enter</kbd> 確認、<kbd>Backspace</kbd> 刪除、<kbd>Esc</kbd> 中止。
        </p>
      </div>
    </section>
  );
}

export default ProgramSimulator;
