import React, { act } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CareerDescription, { CareerDocument } from './CareerDescription';
import exportCareerPdf, { prepareCareerPdf } from '../utils/exportCareerPdf';

jest.mock('../utils/exportCareerPdf', () => ({
  __esModule: true, default: jest.fn(), prepareCareerPdf: jest.fn(),
  CAREER_PDF_LAYOUT: { paperWidth: 916, paperHeight: 1295, contentWidth: 794, margin: 61, footerY: 1252, footerFontSize: 14 }
}));

const prepared = { pdf: {}, pages: [
  { image: 'data:image/png;base64,page1', height: 900 },
  { image: 'data:image/png;base64,page2', height: 700 }
] };

beforeEach(() => {
  prepareCareerPdf.mockResolvedValue(prepared);
  window.ResizeObserver = jest.fn(() => ({ observe: jest.fn(), disconnect: jest.fn() }));
});

const resume = {
  name: '지원자', mobile: '010-0000-0000',
  workingExperience: [{
    company: '테스트 은행', part: '모바일개발부', position: 'iOS 개발',
    startDate: { seconds: new Date(2022, 4, 23).getTime() / 1000 }, endDate: '재직중',
    majorWork: '금융 통합 앱 개발 및 운영',
    projects: [{ title: '금융 통합 앱', subject: '그룹사 서비스 통합',
      seStartDate: '2026-06-15', seEndDate: '진행중', sePeriod: '0개월',
      work: ['인증 및 라우팅 개발', '장애 분석 및 대응'],
      technology: 'Swift, Jira', result: ['안정적인 서비스 제공'] }]
  }]
};

function renderPage(state = { resume }) {
  return render(<MemoryRouter initialEntries={[{ pathname: '/career-description', state }]}>
    <Routes>
      <Route path="/career-description" element={<CareerDescription />} />
      <Route path="/resume" element={<p>이력서 화면</p>} />
    </Routes>
  </MemoryRouter>);
}

test('renders employment, development details, technologies, and results from the resume', async () => {
  renderPage();
  expect(screen.getByRole('heading', { name: '경력기술서' })).toBeInTheDocument();
  expect(screen.getByText('1개 회사, 1개 프로젝트')).toBeInTheDocument();
  expect(screen.getByText('인증 및 라우팅 개발')).toBeInTheDocument();
  expect(screen.getByText('Swift, Jira')).toBeInTheDocument();
  expect(screen.getByText('안정적인 서비스 제공')).toBeInTheDocument();
  expect(screen.getByText(/2026.06 - 현재/)).toBeInTheDocument();
  expect(screen.queryByText('0개월')).not.toBeInTheDocument();
  await screen.findByRole('region', { name: '경력기술서 PDF 미리보기' });
});

test('previews the exact captured pages with matching page numbers', async () => {
  renderPage();
  const preview = await screen.findByRole('region', { name: '경력기술서 PDF 미리보기' });
  expect(preview.querySelectorAll('img')).toHaveLength(2);
  expect(preview.querySelector('img')).toHaveAttribute('src', prepared.pages[0].image);
  expect(screen.getByRole('figure', { name: '1 / 2 페이지' })).toHaveTextContent('1 / 2');
  expect(screen.getByRole('figure', { name: '2 / 2 페이지' })).toHaveTextContent('2 / 2');
  expect(prepareCareerPdf).toHaveBeenCalledTimes(1);
});

test('disables download while preparing pages and allows retry after preparation fails', async () => {
  prepareCareerPdf.mockRejectedValueOnce(new Error('capture failed')).mockResolvedValueOnce(prepared);
  renderPage();
  expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeDisabled();
  expect(await screen.findByRole('alert')).toHaveTextContent('미리보기를 만들지 못했습니다.');
  fireEvent.click(screen.getByRole('button', { name: '미리보기 다시 생성' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeEnabled());
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('exports the visible document and prevents repeat submissions until complete', async () => {
  let complete;
  exportCareerPdf.mockImplementation(() => new Promise(resolve => { complete = resolve; }));
  renderPage();
  await waitFor(() => expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'PDF 다운로드' }));
  expect(screen.getByRole('button', { name: 'PDF 생성 중...' })).toBeDisabled();
  expect(exportCareerPdf).toHaveBeenCalledWith(screen.getByRole('article'), '지원자_경력기술서.pdf', prepared);
  expect(prepareCareerPdf).toHaveBeenCalledTimes(1);
  await act(async () => complete());
  await waitFor(() => expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeEnabled());
});

test('allows retry after a PDF error', async () => {
  exportCareerPdf.mockRejectedValueOnce(new Error('capture failed')).mockResolvedValueOnce(undefined);
  renderPage();
  await waitFor(() => expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'PDF 다운로드' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('PDF를 만들지 못했습니다.');
  fireEvent.click(screen.getByRole('button', { name: 'PDF 다운로드' }));
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  await waitFor(() => expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeEnabled());
});

test('cancels pending preview generation when leaving the page', async () => {
  let complete;
  prepareCareerPdf.mockImplementation(() => new Promise(resolve => { complete = resolve; }));
  renderPage();
  const signal = prepareCareerPdf.mock.calls[0][1].signal;
  fireEvent.click(screen.getByRole('button', { name: '이력서로 돌아가기' }));
  expect(signal.aborted).toBe(true);
  await act(async () => complete(prepared));
  expect(screen.getByText('이력서 화면')).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: '경력기술서 PDF 미리보기' })).not.toBeInTheDocument();
});

test('a direct visit without resume data provides a safe route back', () => {
  renderPage(null);
  expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '이력서로 돌아가기' }));
  expect(screen.getByText('이력서 화면')).toBeInTheDocument();
});

test('handles a resume with no projects or optional details', () => {
  render(<CareerDocument resume={{ name: '지원자' }} />);
  expect(screen.getByText('등록된 경력 정보가 없습니다.')).toBeInTheDocument();
});
