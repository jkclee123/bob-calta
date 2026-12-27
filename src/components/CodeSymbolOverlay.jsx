import { Fragment, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { positionSymbolOverlay, symbolOverlayInset } from '../utils/codeSymbols';

export default function CodeSymbolOverlay({ id, anchor, symbol, pinned }) {
  const overlayRef = useRef(null);

  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    const visualViewport = window.visualViewport;

    function updatePosition() {
      const viewport = {
        left: visualViewport?.offsetLeft ?? 0,
        top: visualViewport?.offsetTop ?? 0,
        width: visualViewport?.width ?? document.documentElement.clientWidth,
        height: visualViewport?.height ?? document.documentElement.clientHeight,
      };
      const rects = Array.from(anchor.getClientRects()).filter((rect) =>
        rect.width > 0 && rect.height > 0 &&
        rect.right > viewport.left && rect.left < viewport.left + viewport.width &&
        rect.bottom > viewport.top && rect.top < viewport.top + viewport.height,
      );
      if (rects.length === 0) {
        overlay.style.visibility = 'hidden';
        return;
      }

      overlay.style.maxWidth = `${Math.max(0, viewport.width - 2 * symbolOverlayInset)}px`;
      overlay.style.maxHeight = `${Math.max(0, viewport.height - 2 * symbolOverlayInset)}px`;
      const { left, top } = positionSymbolOverlay(rects, overlay.getBoundingClientRect(), viewport);
      overlay.style.left = `${left}px`;
      overlay.style.top = `${top}px`;
      overlay.style.visibility = 'visible';
    }

    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    observer.observe(overlay);
    observer.observe(anchor.closest('.line-code-content'));
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    visualViewport?.addEventListener('resize', updatePosition);
    visualViewport?.addEventListener('scroll', updatePosition);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      visualViewport?.removeEventListener('resize', updatePosition);
      visualViewport?.removeEventListener('scroll', updatePosition);
    };
  }, [anchor]);

  return createPortal(
    <div
      ref={overlayRef}
      id={id}
      role="tooltip"
      className="code-symbol-overlay"
      data-pinned={pinned}
    >
      <div className="code-symbol-label">
        <code aria-hidden="true">{symbol.text}</code> {symbol.label}
      </div>
      <div className="code-symbol-sequences">
        {symbol.sequences.map((sequence, index) => (
          <Fragment key={index}>
            {index > 0 && <span className="code-symbol-alternative">或</span>}{' '}
            <span className="code-symbol-sequence">
              {sequence.map(({ text, isNote }, keyIndex) => (
                <Fragment key={keyIndex}>
                  {keyIndex > 0 && ' '}
                  {isNote ? <span>{text}</span> : <kbd>{text}</kbd>}
                </Fragment>
              ))}
            </span>
          </Fragment>
        ))}
      </div>
    </div>,
    document.body,
  );
}
