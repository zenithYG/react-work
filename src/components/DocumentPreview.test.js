import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import DocumentPreview from './DocumentPreview';
import { prepareCareerPdf } from '../utils/exportCareerPdf';

jest.mock('../utils/exportCareerPdf', () => ({
  __esModule: true, default: jest.fn(), prepareCareerPdf: jest.fn(),
  CAREER_PDF_LAYOUT: { paperWidth: 916, paperHeight: 1295, contentWidth: 794, margin: 61, footerY: 1252, footerFontSize: 14 }
}));

test('regenerates the preview when company appearance changes without replacing resume data', async () => {
  window.ResizeObserver = jest.fn(() => ({ observe: jest.fn(), disconnect: jest.fn() }));
  prepareCareerPdf.mockResolvedValue({ pdf: {}, pages: [{ image: 'data:image/png;base64,new', height: 700 }] });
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
