import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { tokenizeCode } from '../utils/codeSymbols';
import { formatCodeForDisplay } from '../utils/symbolFormatter';
import CodeSymbolOverlay from './CodeSymbolOverlay';
import InlineText from './InlineText';
import './CodeViewer.css';

const tokenSelector = '[data-code-symbol]';
const hoverDelay = 200;

function prepareLines(code) {
  let cumulativeBytes = 0;
  const symbols = [];
  const lines = code.map((line) => {
    cumulativeBytes += line.bytes;
    const parts = tokenizeCode(line.code).map((part) => {
      if (!part.symbol) return part;
      symbols.push(part.symbol);
      const formatted = formatCodeForDisplay(part.text);
      return {
        ...part,
        index: symbols.length - 1,
        markup: formatted !== part.text ? { __html: formatted } : undefined,
      };
    });
    return { ...line, parts, cumulativeBytes };
  });
  return { lines, symbols };
}

const CodeViewer = ({ program }) => {
  const { lines, symbols } = useMemo(() => prepareLines(program.code), [program.code]);
  const viewerRef = useRef(null);
  const hoverTimer = useRef(null);
  const overlayId = useId();
  const [open, setOpen] = useState(null);
  const [tabIndex, setTabIndex] = useState(0);

  useEffect(() => {
    function dismiss() {
      clearTimeout(hoverTimer.current);
      setOpen(null);
    }

    function handleOutsideClick(event) {
      const anchor = event.target.closest(tokenSelector);
      if (viewerRef.current?.contains(anchor)) return;
      if (document.getElementById(overlayId)?.contains(event.target)) return;
      dismiss();
    }

    function handleEscape(event) {
      if (event.key === 'Escape') dismiss();
    }

    document.addEventListener('click', handleOutsideClick, true);
    document.addEventListener('keydown', handleEscape);
    return () => {
      clearTimeout(hoverTimer.current);
      document.removeEventListener('click', handleOutsideClick, true);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [overlayId]);

  function handlePointerOver(event) {
    const anchor = event.target.closest(tokenSelector);
    if (!anchor || anchor.contains(event.relatedTarget) || event.pointerType === 'touch' || event.buttons) return;
    clearTimeout(hoverTimer.current);
    if (open?.source === 'pin' || open?.anchor === anchor) return;
    hoverTimer.current = setTimeout(() => {
      setOpen({ anchor, source: 'hover' });
    }, hoverDelay);
  }

  function handlePointerOut(event) {
    const anchor = event.target.closest(tokenSelector);
    if (!anchor || anchor.contains(event.relatedTarget) || event.pointerType === 'touch') return;
    clearTimeout(hoverTimer.current);
    setOpen((current) => current?.anchor === anchor && current.source === 'hover' ? null : current);
  }

  function handleFocus(event) {
    const anchor = event.target.closest(tokenSelector);
    if (!anchor) return;
    setTabIndex(Number(anchor.dataset.codeSymbol));
    if (!anchor.matches(':focus-visible')) return;
    clearTimeout(hoverTimer.current);
    setOpen((current) => current?.anchor === anchor && current.source === 'pin'
      ? current
      : { anchor, source: 'focus' });
  }

  function handleBlur(event) {
    setOpen((current) => current?.anchor === event.target && current.source === 'focus' ? null : current);
  }

  function togglePin(anchor) {
    clearTimeout(hoverTimer.current);
    setOpen((current) => current?.anchor === anchor && current.source === 'pin'
      ? null
      : { anchor, source: 'pin' });
  }

  function handleClick(event) {
    const anchor = event.target.closest(tokenSelector);
    if (!anchor) return;
    const selection = window.getSelection();
    if (event.detail > 0 && selection && !selection.isCollapsed && selection.containsNode(anchor, true)) return;
    togglePin(anchor);
  }

  function handleKeyDown(event) {
    const anchor = event.target.closest(tokenSelector);
    if (!anchor || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) togglePin(anchor);
      return;
    }

    const index = Number(anchor.dataset.codeSymbol);
    const destinations = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: symbols.length - 1,
    };
    if (!Object.hasOwn(destinations, event.key)) return;
    event.preventDefault();
    const next = destinations[event.key];
    if (next >= 0 && next < symbols.length) {
      const nextAnchor = viewerRef.current.querySelector(`[data-code-symbol="${next}"]`);
      nextAnchor?.focus();
    }
  }

  const activeIndex = open ? Number(open.anchor.dataset.codeSymbol) : -1;

  return (
    <div
      ref={viewerRef}
      className="code-viewer"
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <div className="code-container">
        <div
          className="code-lines"
          role="group"
          aria-label="程式碼"
          aria-description="使用左右方向鍵選擇符號，按 Enter 或空白鍵固定輸入提示。"
        >
          {lines.map((line, index) => (
            <div key={index} className="code-line-card">
              <div className="line-content">
                <div className="line-code-content">
                  <code className="code-text">
                    {line.parts.map((part, partIndex) => part.symbol ? (
                      <span
                        key={partIndex}
                        className="code-symbol"
                        data-code-symbol={part.index}
                        role="button"
                        tabIndex={part.index === tabIndex ? 0 : -1}
                        aria-label={part.text}
                        aria-describedby={part.index === activeIndex ? overlayId : undefined}
                        aria-pressed={part.index === activeIndex && open?.source === 'pin'}
                        dangerouslySetInnerHTML={part.markup}
                      >
                        {part.markup ? undefined : part.text}
                      </span>
                    ) : (
                      <Fragment key={partIndex}>{part.text}</Fragment>
                    ))}
                  </code>
                </div>
                {line.comment && (
                  <div className="line-comment">
                    <span className="comment-text"><InlineText text={line.comment} /></span>
                  </div>
                )}
              </div>
              <div className="line-stats">
                <div className="line-bytes">
                  <span className="stat-value">{line.bytes}</span>
                  <span className="stat-label">字節</span>
                </div>
                <div className="line-cumulative">
                  <span className="cumulative-value">{line.cumulativeBytes}</span>
                  <span className="cumulative-label">累計</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      {open && (
        <CodeSymbolOverlay
          id={overlayId}
          anchor={open.anchor}
          symbol={symbols[activeIndex]}
          pinned={open.source === 'pin'}
        />
      )}
    </div>
  );
};

export default CodeViewer;
