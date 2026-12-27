import { useRef } from 'react';
import { Link } from 'react-router-dom';
import InlineText from './InlineText';

function ReadingImage({ src, alt }) {
  const dialog = useRef(null);

  return (
    <figure className="reading-image">
      <button
        type="button"
        className="reading-image-button"
        aria-label={alt ? `放大圖片：${alt}` : '放大圖片'}
        aria-haspopup="dialog"
        onClick={() => dialog.current.showModal()}
      >
        <img src={src} alt={alt} loading="lazy" decoding="async" />
      </button>
      <dialog
        ref={dialog}
        className="reading-image-dialog"
        aria-label="圖片預覽"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current.close();
        }}
      >
        <div className="reading-image-preview">
          <form method="dialog">
            <button type="submit" className="reading-image-close" aria-label="關閉圖片預覽">×</button>
          </form>
          <img src={src} alt={alt} loading="lazy" decoding="async" />
        </div>
      </dialog>
    </figure>
  );
}

function ReadingBlock({ block, sectionTitle }) {
  if (typeof block === 'string') {
    return <p><InlineText text={block} /></p>;
  }

  if ('steps' in block) {
    return (
      <ol className="reading-steps">
        {block.steps.map((step, index) => (
          <li key={index}><InlineText text={step} /></li>
        ))}
      </ol>
    );
  }

  if ('table' in block) {
    const { headers, rows } = block.table;

    return (
      <div className="reading-table" role="region" aria-label={`${sectionTitle.replaceAll('`', '')}：表格`} tabIndex={0}>
        <table>
          <thead>
            <tr>
              {headers.map((header, index) => (
                <th key={index} scope="col"><InlineText text={header} /></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex}><InlineText text={cell} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if ('note' in block) {
    return (
      <p className="reading-note" role="note">
        <strong>注意：</strong><InlineText text={block.note} />
      </p>
    );
  }

  if ('display' in block) {
    return (
      <figure className="reading-display">
        <pre><samp><InlineText text={block.display} /></samp></pre>
        <figcaption><InlineText text={block.caption} /></figcaption>
      </figure>
    );
  }

  if ('image' in block) {
    return <ReadingImage src={block.image} alt={block.alt} />;
  }

  if ('code' in block) {
    return (
      <div className="reading-explanation">
        <pre><code>{block.code}</code></pre>
        <p><InlineText text={block.explanation} /></p>
      </div>
    );
  }

  return null;
}

export default function ProgramReading({ sections, sectionPrefix, hash }) {
  if (!sections.length) return <p className="reading-empty">暫無內容。</p>;

  return (
    <div className="program-reading">
      {sections.length > 1 && (
        <nav className="reading-toc" aria-labelledby="reading-toc-title">
          <h2 id="reading-toc-title">目錄</h2>
          <ol>
            {sections.map((section, index) => {
              const sectionHash = `#${sectionPrefix}-${index}`;

              return (
                <li key={sectionHash}>
                  <Link to={sectionHash} aria-current={sectionHash === hash ? 'location' : undefined}>
                    <InlineText text={section.title} />
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>
      )}

      <div className="reading-sections">
        {sections.map((section, index) => {
          const sectionId = `${sectionPrefix}-${index}`;
          const headingId = `${sectionId}-title`;

          return (
            <section key={sectionId} id={sectionId} className="reading-section" aria-labelledby={headingId} tabIndex={-1}>
              <h2 id={headingId}><InlineText text={section.title} /></h2>
              {section.blocks.map((block, index) => (
                <ReadingBlock key={index} block={block} sectionTitle={section.title} />
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
