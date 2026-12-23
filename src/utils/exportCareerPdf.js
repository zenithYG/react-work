import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { paginateCareer } from './careerDescription';

const WIDTH = 794;
const MARGIN = 14;
const CONTENT_WIDTH = 210 - MARGIN * 2;
const CONTENT_HEIGHT = 297 - MARGIN * 2 - 8;
const CAPACITY = Math.floor(CONTENT_HEIGHT * WIDTH / CONTENT_WIDTH);

export const CAREER_PDF_LAYOUT = {
  paperWidth: WIDTH * 210 / CONTENT_WIDTH,
  paperHeight: WIDTH * 297 / CONTENT_WIDTH,
  contentWidth: WIDTH,
  margin: MARGIN * WIDTH / CONTENT_WIDTH,
  footerY: 287 * WIDTH / CONTENT_WIDTH,
  footerFontSize: 9 * 25.4 / 72 * WIDTH / CONTENT_WIDTH
};

function checkAborted(signal) {
  if (signal?.aborted) throw new DOMException('미리보기 생성이 취소되었습니다.', 'AbortError');
}

function getLineRects(block) {
  const document = block.ownerDocument;
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const rects = [];
  let node;
  while ((node = walker.nextNode())) {
    if (!node.textContent.trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    rects.push(...range.getClientRects());
  }
  block.querySelectorAll('img, svg').forEach(image => rects.push(image.getBoundingClientRect()));
  return rects.filter(rect => rect.width > 0 && rect.height > 0).sort((a, b) => a.top - b.top);
}

function getBreakpoints(element, height) {
  const top = element.getBoundingClientRect().top;
  const blocks = [...element.querySelectorAll('[data-pdf-block]')];
  const points = [];
  const protectedRects = [];
  blocks.forEach((block, index) => {
    const rect = block.getBoundingClientRect();
    if (rect.height > CAPACITY) {
      const lines = getLineRects(block);
      protectedRects.push(...lines);
      // Only split oversized content in the whitespace between rendered lines.
      let bottom = rect.top;
      lines.forEach(line => {
        if (line.top > bottom) points.push((bottom + line.top) / 2 - top);
        bottom = Math.max(bottom, line.bottom);
      });
    } else protectedRects.push(rect);
    if (!block.hasAttribute('data-pdf-keep-next')) {
      const next = blocks[index + 1];
      points.push(next ? (rect.bottom + next.getBoundingClientRect().top) / 2 - top : height);
    }
  });
  return points.filter(point => !protectedRects.some(rect => rect.top - top < point && point < rect.bottom - top));
}

export async function prepareCareerPdf(element, { signal, onProgress } = {}) {
  if (!element) throw new Error('출력할 문서가 없습니다.');
  checkAborted(signal);
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  Object.assign(host.style, { position: 'absolute', left: '-10000px', top: '0', width: `${WIDTH}px`, pointerEvents: 'none' });
  const copy = element.cloneNode(true);
  // iOS text autosizing must not change line positions in the capture iframe.
  copy.style.setProperty('-webkit-text-size-adjust', '100%');
  copy.style.setProperty('text-size-adjust', '100%');
  copy.setAttribute('data-pdf-export', 'true');
  copy.removeAttribute('aria-label');
  copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
  host.appendChild(copy);
  document.body.appendChild(host);
  try {
    if (document.fonts?.ready) await document.fonts.ready;
    await Promise.all([...copy.querySelectorAll('img')].map(image => image.decode?.().catch(() => {})));
    checkAborted(signal);
    const height = Math.ceil(copy.getBoundingClientRect().height);
    const pages = paginateCareer(height, CAPACITY, getBreakpoints(copy, height));
    const view = copy.ownerDocument.defaultView;
    const viewport = { windowWidth: view.innerWidth, windowHeight: view.innerHeight };
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const previews = [];
    for (let index = 0; index < pages.length; index += 1) {
      checkAborted(signal);
      const page = pages[index];
      const canvas = await html2canvas(copy, {
        scale: 2.5, useCORS: true, backgroundColor: '#ffffff', logging: false,
        ...viewport, scrollX: 0, scrollY: 0,
        x: 0, y: page.start, width: WIDTH, height: page.height
      });
      try {
        checkAborted(signal);
        const image = canvas.toDataURL('image/png');
        if (index) pdf.addPage();
        pdf.addImage(image, 'PNG', MARGIN, MARGIN,
          CONTENT_WIDTH, page.height * CONTENT_WIDTH / WIDTH, undefined, 'FAST');
        pdf.setFontSize(9);
        pdf.setTextColor(110, 115, 115);
        pdf.text(`${index + 1} / ${pages.length}`, 105, 287, { align: 'center' });
        previews.push({ image, height: page.height });
        onProgress?.({ completed: index + 1, total: pages.length });
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
    checkAborted(signal);
    return { pdf, pages: previews };
  } finally {
    host.remove();
  }
}

export default async function exportCareerPdf(element, fileName, prepared) {
  const { pdf } = prepared || await prepareCareerPdf(element);
  await pdf.save(fileName, { returnPromise: true });
}

export async function saveContinuousPdf({ pages }, fileName) {
  const height = pages.reduce((total, page) => total + page.height * CONTENT_WIDTH / WIDTH, MARGIN * 2);
  if (!pages.length || height > 5080) throw new Error('문서가 너무 깁니다. 페이지별 PDF를 이용해 주세요.');
  const pdf = new jsPDF({ orientation: height < 210 ? 'landscape' : 'portrait', unit: 'mm', format: [210, height], compress: true });
  let y = MARGIN;
  for (const page of pages) {
    const imageHeight = page.height * CONTENT_WIDTH / WIDTH;
    pdf.addImage(page.image, 'PNG', MARGIN, y, CONTENT_WIDTH, imageHeight, undefined, 'FAST');
    y += imageHeight;
  }
  await pdf.save(fileName, { returnPromise: true });
}
