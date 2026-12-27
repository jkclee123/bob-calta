import React from 'react';
import { formatCodeForDisplay } from '../utils/symbolFormatter';
import InlineText from './InlineText';
import './CodeViewer.css';

const CodeViewer = ({ program }) => {
  // Calculate cumulative bytes for each line
  let cumulativeBytes = 0;
  const linesWithCumulative = program.code.map((line) => {
    cumulativeBytes += line.bytes;
    return { ...line, calculatedCumulativeBytes: cumulativeBytes };
  });

  return (
    <div className="code-viewer">
      <div className="code-container">

        <div className="code-lines">
          {linesWithCumulative.map((line, index) => (
            <div key={index} className="code-line-card">
              <div className="line-content">
                <div className="line-code-content">
                  <code
                    className="code-text"
                    dangerouslySetInnerHTML={{ __html: formatCodeForDisplay(line.code) }}
                  />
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
                  <span className="cumulative-value">{line.calculatedCumulativeBytes}</span>
                  <span className="cumulative-label">累計</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default CodeViewer;
