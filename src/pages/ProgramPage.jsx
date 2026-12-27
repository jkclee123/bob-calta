import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import programsData from '../data/programs/index.js';
import CodeViewer from '../components/CodeViewer';
import InlineText from '../components/InlineText';
import ProgramReading from '../components/ProgramReading';
import './ProgramPage.css';

const ProgramSimulator = lazy(() => import('../components/ProgramSimulator'));

const tabs = [
  { id: 'code', label: '程式', hash: '' },
  { id: 'usage', label: '如何使用', hash: '#usage' },
  { id: 'principles', label: '運作原理', hash: '#principles' },
  { id: 'simulator', label: '模擬器', hash: '#simulator' },
];

function SimulatorTab({ active, program }) {
  const [visited, setVisited] = useState(active);

  useEffect(() => {
    if (active) setVisited(true);
  }, [active]);

  if (!active && !visited) return null;

  return (
    <div hidden={!active}>
      <Suspense fallback={<p className="simulator-loading" role="status">正在載入模擬器…</p>}>
        <ProgramSimulator active={active} program={program} />
      </Suspense>
    </div>
  );
}

function ProgramPage() {
  const { programId } = useParams();
  const { pathname, search, hash, key } = useLocation();
  const program = Object.hasOwn(programsData, programId) ? programsData[programId] : null;

  const sectionTarget = /^#(usage|analysis)-(\d+)$/.exec(hash);
  const activeTab = sectionTarget
    ? (sectionTarget[1] === 'usage' ? 'usage' : 'principles')
    : tabs.find((tab) => tab.hash === hash)?.id ?? 'code';
  const sectionTargetId = sectionTarget?.[0].slice(1);

  useDocumentTitle(program?.name ?? '找不到程式');

  useEffect(() => {
    if (!sectionTargetId) return;

    const frame = requestAnimationFrame(() => {
      const section = document.getElementById(sectionTargetId);
      if (section) {
        section.focus({ preventScroll: true });
        section.scrollIntoView({ block: 'start' });
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [key, sectionTargetId]);

  if (!program) {
    return (
      <div className="program-page">
        <div className="container">
          <div className="error-message">
            <h1>找不到程式</h1>
          </div>
        </div>
      </div>
    );
  }

  const totalBytes = program.code.reduce((total, line) => total + line.bytes, 0);

  return (
    <div className="program-page">
      <div className="container">
        <div
          className="program-header"
          style={{ '--program-bg-image': `url(${program.imageSet?.webp || program.imageSet?.png || program.image})` }}
        >
          <div className="program-title-section">
            <h1 className="program-title">{program.name}</h1>
            <p className="program-description"><InlineText text={program.description} /></p>
          </div>
          <div className="program-meta">
            <span className="meta-item">模式：{program.mode}</span>
            <span className="meta-item">字節：{totalBytes}</span>
          </div>
        </div>

        <div className="tabs-container">
          <nav className="tabs-header" aria-label="程式內容">
            {tabs.map((tab) => (
              <Link
                key={tab.id}
                to={{ pathname, search, hash: tab.hash }}
                aria-current={activeTab === tab.id ? 'page' : undefined}
                className="tab-button"
              >
                {tab.label}
              </Link>
            ))}
          </nav>

          <div className="tab-content">
            {activeTab === 'code' && <CodeViewer key={`code-${programId}`} program={program} />}
            {(activeTab === 'usage' || activeTab === 'principles') && (
              <ProgramReading
                key={`${programId}-${activeTab}`}
                sections={program[activeTab] ?? []}
                sectionPrefix={activeTab === 'principles' ? 'analysis' : 'usage'}
              />
            )}
            <SimulatorTab key={programId} active={activeTab === 'simulator'} program={program} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProgramPage;
