import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import exportCareerPdf, { CAREER_PDF_LAYOUT, prepareCareerPdf, saveContinuousPdf } from './exportCareerPdf';

jest.mock('html2canvas', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('jspdf', () => ({ __esModule: true, default: jest.fn() }));

let pdf;
let rect;

beforeEach(() => {
  pdf = { addImage: jest.fn(), addPage: jest.fn(), setFontSize: jest.fn(), setTextColor: jest.fn(), text: jest.fn(), save: jest.fn().mockResolvedValue(undefined) };
  jsPDF.mockImplementation(() => pdf);
  html2canvas.mockImplementation(() => Promise.resolve({ toDataURL: jest.fn(() => 'data:image/png;base64,test'), width: 1985, height: 1000 }));
  rect = jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
    const top = Number(this.getAttribute('data-top') || 0);
    return { top, bottom: top + 80, width: 794, height: this.hasAttribute('data-pdf-export') ? 1600 : 80 };
  });
});

afterEach(() => {
  rect.mockRestore();
  document.body.innerHTML = '';
});

function documentElement() {
  const element = document.createElement('article');
  element.innerHTML = '<h1 id="heading" data-pdf-block data-pdf-keep-next>제목</h1><p data-top="100" data-pdf-block>업무</p><p data-top="900" data-pdf-block>성과</p>';
  document.body.appendChild(element);
  return element;
}

test('exports multiple A4 pages in lossless PNG without altering the source', async () => {
  const element = documentElement();
  await exportCareerPdf(element, 'career.pdf');
  expect(jsPDF).toHaveBeenCalledWith(expect.objectContaining({ format: 'a4' }));
  expect(html2canvas).toHaveBeenCalledTimes(2);
  expect(html2canvas.mock.calls[0][1]).toMatchObject({ y: 0, height: 540, scale: 2.5 });
  expect(html2canvas.mock.calls[1][1]).toMatchObject({ y: 540, height: 1060 });
  expect(pdf.addPage).toHaveBeenCalledTimes(1);
  expect(pdf.addImage.mock.calls[0][1]).toBe('PNG');
  expect(pdf.text).toHaveBeenCalledWith('2 / 2', 105, 287, { align: 'center' });
  expect(pdf.save).toHaveBeenCalledWith('career.pdf', { returnPromise: true });
  expect(element.querySelector('#heading')).not.toBeNull();
  expect(document.querySelector('[data-pdf-export]')).toBeNull();
});

test('cleans up the temporary document if capture fails', async () => {
  html2canvas.mockRejectedValue(new Error('capture failed'));
  await expect(exportCareerPdf(documentElement(), 'career.pdf')).rejects.toThrow('capture failed');
  expect(document.querySelector('[data-pdf-export]')).toBeNull();
  expect(pdf.save).not.toHaveBeenCalled();
});

test('prepares matching preview images and PDF without starting a download', async () => {
  const onProgress = jest.fn();
  const prepared = await prepareCareerPdf(documentElement(), { onProgress });
  expect(prepared.pages).toEqual([
    { image: 'data:image/png;base64,test', height: 540 },
    { image: 'data:image/png;base64,test', height: 1060 }
  ]);
  expect(prepared.pages[0].image).toBe(pdf.addImage.mock.calls[0][0]);
  expect(onProgress).toHaveBeenLastCalledWith({ completed: 2, total: 2 });
  expect(pdf.save).not.toHaveBeenCalled();
  expect(CAREER_PDF_LAYOUT.paperWidth / CAREER_PDF_LAYOUT.paperHeight).toBeCloseTo(210 / 297);
  expect(CAREER_PDF_LAYOUT.margin / CAREER_PDF_LAYOUT.paperWidth).toBeCloseTo(14 / 210);
});

test('captures with the viewport used for measurement and disables mobile text autosizing', async () => {
  const width = window.innerWidth;
  const setProperty = jest.spyOn(CSSStyleDeclaration.prototype, 'setProperty');
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
  html2canvas.mockImplementation(() => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    return Promise.resolve({ toDataURL: () => 'data:image/png;base64,test', width: 1985, height: 1000 });
  });
  try {
    await prepareCareerPdf(documentElement());
    for (const [, options] of html2canvas.mock.calls) {
      expect(options.windowWidth).toBe(390);
      expect(options.windowHeight).toBe(window.innerHeight);
    }
    expect(setProperty).toHaveBeenCalledWith('-webkit-text-size-adjust', '100%');
    expect(setProperty).toHaveBeenCalledWith('text-size-adjust', '100%');
  } finally {
    setProperty.mockRestore();
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  }
});

test('does not split overlapping blocks or separate a heading from its following text', async () => {
  const element = documentElement();
  element.innerHTML = '<p data-top="0" data-pdf-block>첫 항목</p><h2 data-top="60" data-pdf-block data-pdf-keep-next>제목</h2><p data-top="130" data-pdf-block>설명</p><p data-top="1000" data-pdf-block>다음 항목</p>';
  await prepareCareerPdf(element);
  expect(html2canvas.mock.calls[0][1]).toMatchObject({ y: 0, height: 605 });
  expect(html2canvas.mock.calls[1][1]).toMatchObject({ y: 605, height: 995 });
});

test('splits an oversized paragraph only in gaps between complete lines', async () => {
  const element = documentElement();
  element.innerHTML = '<p data-top="0" data-pdf-block>긴 문단의 여러 줄</p>';
  rect.mockImplementation(function () {
    return { top: 0, bottom: 2400, width: 794, height: 2400 };
  });
  const lines = Array.from({ length: 80 }, (_, index) => ({ top: index * 30 + 3, bottom: index * 30 + 23, height: 20, width: 794 }));
  const range = jest.spyOn(document, 'createRange').mockReturnValue({ selectNodeContents: jest.fn(), getClientRects: () => lines });
  try {
    await prepareCareerPdf(element);
    expect(html2canvas.mock.calls.length).toBeGreaterThan(1);
    for (const [, options] of html2canvas.mock.calls) {
      for (const cut of [options.y, options.y + options.height]) {
        expect(lines.some(line => line.top < cut && cut < line.bottom)).toBe(false);
      }
    }
  } finally {
    range.mockRestore();
  }
});

test('preserves fractional shared boundaries between adjacent blocks', async () => {
  const element = documentElement();
  element.innerHTML = Array.from({ length: 60 }, (_, index) => `<p data-top="${index * 30.5}" data-pdf-block>항목 ${index}</p>`).join('');
  rect.mockImplementation(function () {
    const top = Number(this.getAttribute('data-top') || 0);
    const height = this.hasAttribute('data-pdf-export') ? 1830 : 30.5;
    return { top, bottom: top + height, width: 794, height };
  });
  await prepareCareerPdf(element);
  expect(html2canvas.mock.calls[0][1]).toMatchObject({ y: 0, height: 1128.5 });
  expect(html2canvas.mock.calls[1][1]).toMatchObject({ y: 1128.5, height: 701.5 });
});

test('saves an already prepared document without capturing the DOM again', async () => {
  await exportCareerPdf(null, 'career.pdf', { pdf });
  expect(html2canvas).not.toHaveBeenCalled();
  expect(jsPDF).not.toHaveBeenCalled();
  expect(pdf.save).toHaveBeenCalledWith('career.pdf', { returnPromise: true });
});

test('cancels generation and removes the clone when the user navigates away', async () => {
  const controller = new AbortController();
  const canvas = { width: 1985, height: 1000, toDataURL: jest.fn() };
  html2canvas.mockImplementation(() => { controller.abort(); return Promise.resolve(canvas); });
  await expect(prepareCareerPdf(documentElement(), { signal: controller.signal }))
    .rejects.toMatchObject({ name: 'AbortError' });
  expect(canvas.width).toBe(0);
  expect(document.querySelector('[data-pdf-export]')).toBeNull();
  expect(pdf.addImage).not.toHaveBeenCalled();
});

test('joins already captured pages into one lossless continuous PDF', async () => {
  await saveContinuousPdf({ pages: [{ image: 'first', height: 900 }, { image: 'second', height: 700 }] }, 'continuous.pdf');
  expect(pdf.addPage).not.toHaveBeenCalled();
  expect(pdf.addImage.mock.calls[0][0]).toBe('first');
  expect(pdf.addImage.mock.calls[1][0]).toBe('second');
  expect(pdf.addImage.mock.calls[1][1]).toBe('PNG');
  expect(pdf.addImage.mock.calls[1][3]).toBeCloseTo(14 + 900 * 182 / 794);
  expect(pdf.save).toHaveBeenCalledWith('continuous.pdf', { returnPromise: true });
});
