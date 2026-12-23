import React, { act } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DocumentPreview from './DocumentPreview';
import exportCareerPdf, { prepareCareerPdf } from '../utils/exportCareerPdf';

jest.mock('../utils/exportCareerPdf', () => ({
  __esModule: true, default: jest.fn(), prepareCareerPdf: jest.fn(),
  CAREER_PDF_LAYOUT: { paperWidth: 916, paperHeight: 1295, contentWidth: 794, margin: 61, footerY: 1252, footerFontSize: 14 }
}));

const prepared = { pdf: {}, pages: [{ image: 'data:image/png;base64,new', height: 700 }] };

beforeEach(() => {
  window.ResizeObserver = jest.fn(() => ({ observe: jest.fn(), disconnect: jest.fn() }));
  prepareCareerPdf.mockResolvedValue(prepared);
});

test('regenerates the preview when company appearance changes without replacing resume data', async () => {
  const data = { name: '지원자' };
  const view = appearanceKey => <DocumentPreview title="이력서" documentKey={data} appearanceKey={appearanceKey} fileName="resume.pdf">
    {ref => <article ref={ref} data-pdf-block>{data.name}</article>}
  </DocumentPreview>;
  const { rerender } = render(view('company-a-white'));
  await screen.findByRole('region', { name: '이력서 PDF 미리보기' });
  const previousSignal = prepareCareerPdf.mock.calls[0][1].signal;
  rerender(view('company-b-dark'));
  await waitFor(() => expect(prepareCareerPdf).toHaveBeenCalledTimes(2));
  expect(previousSignal.aborted).toBe(true);
  await waitFor(() => expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeEnabled());
});

test.each(['이력서', '자기소개서', '경력기술서'])('%s keeps controls in document flow and returns to the beginning after preview generation', async title => {
  let finish;
  prepareCareerPdf.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  render(<DocumentPreview title={title} documentKey={{}} fileName="document.pdf">
    {ref => <article ref={ref}>문서 내용</article>}
  </DocumentPreview>);
  const toolbar = screen.getByRole('navigation', { name: `${title} 도구` });
  expect(toolbar).toHaveStyle({ position: 'static' });
  expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeDisabled();
  document.documentElement.scrollTop = 480;
  document.body.scrollTop = 480;
  await act(async () => finish(prepared));
  await screen.findByRole('region', { name: `${title} PDF 미리보기` });
  expect(document.documentElement.scrollTop).toBe(0);
  expect(document.body.scrollTop).toBe(0);
  expect(toolbar).toHaveStyle({ position: 'static' });
  expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeEnabled();
});

test('an abandoned preview does not change the scroll position of the next screen', async () => {
  let finish;
  prepareCareerPdf.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const { unmount } = render(<DocumentPreview title="이력서" documentKey={{}} fileName="resume.pdf">
    {ref => <article ref={ref}>문서 내용</article>}
  </DocumentPreview>);
  unmount();
  document.documentElement.scrollTop = 700;
  document.body.scrollTop = 700;
  await act(async () => finish(prepared));
  expect(document.documentElement.scrollTop).toBe(700);
  expect(document.body.scrollTop).toBe(700);
});

test('downloading a prepared PDF does not move the document the user is reading', async () => {
  render(<DocumentPreview title="이력서" documentKey={{}} fileName="resume.pdf">
    {ref => <article ref={ref}>문서 내용</article>}
  </DocumentPreview>);
  await screen.findByRole('region', { name: '이력서 PDF 미리보기' });
  document.documentElement.scrollTop = 650;
  document.body.scrollTop = 650;
  fireEvent.click(screen.getByRole('button', { name: 'PDF 다운로드' }));
  await waitFor(() => expect(exportCareerPdf).toHaveBeenCalledWith(expect.anything(), 'resume.pdf', prepared));
  await waitFor(() => expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeEnabled());
  expect(document.documentElement.scrollTop).toBe(650);
  expect(document.body.scrollTop).toBe(650);
});
