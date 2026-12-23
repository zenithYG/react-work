import React, { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import exportCareerPdf, { CAREER_PDF_LAYOUT, prepareCareerPdf, saveContinuousPdf } from '../utils/exportCareerPdf';
import './CareerDescription.css';

const Workspace = styled.main`
  width: 100%;
  max-width: 970px;
  min-width: 0;
  margin: 24px auto 60px;
`;

const Toolbar = styled.nav`
  position: static;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 0;
  background: #fff;
  .document-actions { display: flex; gap: 8px; flex-wrap: wrap; }
  button {
    min-height: 42px;
    padding: 10px 16px;
    border: 1px solid #d5d7d8;
    border-radius: 4px;
    background: #fff;
    color: #303334;
    font: inherit;
    font-size: 14px;
    cursor: pointer;
  }
  button[data-primary] { background: #303334; color: #fff; border-color: #303334; }
  button:hover:not(:disabled) { filter: brightness(.9); }
  button:focus-visible { outline: 3px solid #bf9600; outline-offset: 3px; }
  button:disabled { opacity: .55; cursor: wait; }
`;

function PdfPages({ pages, title }) {
  const containerRef = useRef(null);
  const [scale, setScale] = useState(1);
  const { paperWidth, paperHeight, contentWidth, margin, footerY, footerFontSize } = CAREER_PDF_LAYOUT;

  useEffect(() => {
    const container = containerRef.current;
    const fit = () => {
      if (container.clientWidth) setScale(Math.min(1, container.clientWidth / paperWidth));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    return () => observer.disconnect();
  }, [paperWidth]);

  return <section className="career-pdf-preview" aria-label={`${title} PDF 미리보기`}>
    <div className="career-pdf-pages" ref={containerRef}>
      {pages.map((page, index) => <figure className="career-pdf-page" key={index} aria-label={`${index + 1} / ${pages.length} 페이지`}>
        <div className="career-pdf-sheet" style={{ width: paperWidth, height: paperHeight, transform: `scale(${scale})` }}>
          <img className="career-pdf-content" src={page.image} alt="" loading={index ? 'lazy' : 'eager'} draggable="false"
            style={{ left: margin, top: margin, width: contentWidth, height: page.height }} />
          <svg className="career-pdf-footer" viewBox={`0 0 ${paperWidth} ${paperHeight}`} aria-hidden="true">
            <text x={paperWidth / 2} y={footerY} textAnchor="middle" fill="rgb(110, 115, 115)"
              fontFamily="Helvetica, Arial, sans-serif" fontSize={footerFontSize}>{index + 1} / {pages.length}</text>
          </svg>
        </div>
      </figure>)}
    </div>
  </section>;
}

export default function DocumentPreview({ title, fileName, documentKey, appearanceKey = '', actions, continuousExport = false, children }) {
  const documentRef = useRef(null);
  const preparedRef = useRef(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(Boolean(documentKey));
  const [pages, setPages] = useState([]);
  const [progress, setProgress] = useState(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!documentKey) return undefined;
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const controller = new AbortController();
    setLoadingPreview(true);
    setPreviewError('');
    setError('');
    setProgress(null);
    setPages([]);
    preparedRef.current = null;
    prepareCareerPdf(documentRef.current, {
      signal: controller.signal,
      onProgress: value => { if (!controller.signal.aborted) setProgress(value); }
    }).then(prepared => {
      if (controller.signal.aborted) return;
      preparedRef.current = prepared;
      setPages(prepared.pages);
    }).catch(() => {
      if (!controller.signal.aborted) setPreviewError('미리보기를 만들지 못했습니다. 다시 시도해 주세요.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingPreview(false);
    });
    return () => {
      controller.abort();
      preparedRef.current = null;
    };
  }, [documentKey, appearanceKey, revision]);

  useEffect(() => {
    if (loadingPreview || !pages.length) return;
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [loadingPreview, pages]);

  async function downloadPdf(continuous = false) {
    if (!preparedRef.current || exporting) return;
    setExporting(true);
    setError('');
    try {
      if (continuous) await saveContinuousPdf(preparedRef.current, fileName);
      else await exportCareerPdf(documentRef.current, fileName, preparedRef.current);
    } catch (e) {
      setError('PDF를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setExporting(false);
    }
  }

  const disabled = !pages.length || loadingPreview || exporting;
  return <Workspace>
    <Toolbar aria-label={`${title} 도구`}>
      <div className="document-actions">{actions}</div>
      <div className="document-actions">
        {continuousExport && <button type="button" disabled={disabled} onClick={() => downloadPdf(true)}>한 페이지 PDF</button>}
        <button type="button" data-primary disabled={disabled} aria-busy={exporting || loadingPreview} onClick={() => downloadPdf()}>
          {exporting ? 'PDF 생성 중...' : 'PDF 다운로드'}
        </button>
      </div>
    </Toolbar>
    <div className="career-preview-status" role="status" aria-live="polite">
      {loadingPreview ? `미리보기 준비 중${progress ? ` (${progress.completed} / ${progress.total})` : '...'}`
        : exporting ? 'PDF를 저장하고 있습니다.' : pages.length ? `${pages.length}페이지` : ''}
    </div>
    {error && <p className="document-error" role="alert">{error}</p>}
    {previewError && <div className="career-preview-error">
      <p className="document-error" role="alert">{previewError}</p>
      <button type="button" onClick={() => setRevision(value => value + 1)}>미리보기 다시 생성</button>
    </div>}
    {documentKey ? <>
      <div className="career-pdf-source">{children(documentRef)}</div>
      {loadingPreview && <div className="career-preview-placeholder" aria-hidden="true" />}
      {pages.length > 0 && <PdfPages pages={pages} title={title} />}
    </> : <p>이력서 정보를 불러올 수 없습니다. 이력서에서 {title}를 다시 열어 주세요.</p>}
  </Workspace>;
}
