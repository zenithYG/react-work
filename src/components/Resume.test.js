import React, { act } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { prepareCareerPdf, saveContinuousPdf } from '../utils/exportCareerPdf';
import { updateResume } from './UpdateData';
import Resume from './Resume';
import Introduction from './Introduction';

jest.mock('../firebase', () => ({ auth: {}, db: {} }));
jest.mock('firebase/auth', () => ({ onAuthStateChanged: jest.fn() }));
jest.mock('firebase/firestore', () => ({ doc: jest.fn(), getDoc: jest.fn() }));
jest.mock('./UpdateData', () => ({ updateResume: jest.fn() }));
jest.mock('../utils/exportCareerPdf', () => ({
  __esModule: true, default: jest.fn(), prepareCareerPdf: jest.fn(), saveContinuousPdf: jest.fn(),
  CAREER_PDF_LAYOUT: { paperWidth: 916, paperHeight: 1295, contentWidth: 794, margin: 61, footerY: 1252, footerFontSize: 14 }
}));

const resume = { name: '지원자', birthday: '1990.01.01', Introduction: { contents: [{ title: '개발 경험', content: '자기소개서 내용' }] } };
const prepared = { pdf: {}, pages: [{ image: 'data:image/png;base64,test', height: 700 }] };
let authCallback;

beforeEach(() => {
  onAuthStateChanged.mockImplementation((auth, callback) => { authCallback = callback; callback({ uid: 'user' }); return () => {}; });
  getDoc.mockResolvedValue({ exists: () => true, data: () => ({ resume }) });
  prepareCareerPdf.mockResolvedValue(prepared);
  saveContinuousPdf.mockResolvedValue(undefined);
  window.ResizeObserver = jest.fn(() => ({ observe: jest.fn(), disconnect: jest.fn() }));
});

function renderPage(token) {
  return render(<MemoryRouter initialEntries={[{ pathname: '/resume', state: { token } }]}><Routes>
    <Route path="/resume" element={<Resume />} />
    <Route path="/intro" element={<Introduction />} />
  </Routes></MemoryRouter>);
}

test('renders the resume preview and preserves the continuous PDF option', async () => {
  renderPage();
  await screen.findByRole('region', { name: '이력서 PDF 미리보기' });
  fireEvent.click(screen.getByRole('button', { name: '한 페이지 PDF' }));
  await waitFor(() => expect(saveContinuousPdf).toHaveBeenCalledWith(prepared, '지원자_이력서.pdf'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeEnabled());
});

test('preserves token access through introduction navigation and back', async () => {
  onAuthStateChanged.mockImplementation((auth, callback) => { callback(null); return () => {}; });
  const token = btoa(JSON.stringify({ k: 'shared-user' }));
  renderPage(token);
  await screen.findByRole('region', { name: '이력서 PDF 미리보기' });
  expect(doc).toHaveBeenLastCalledWith({}, 'Users', 'shared-user');
  document.documentElement.scrollTop = 900;
  fireEvent.click(screen.getByRole('button', { name: '자기소개서', exact: true }));
  await screen.findByRole('region', { name: '자기소개서 PDF 미리보기' });
  expect(document.documentElement.scrollTop).toBe(0);
  expect(screen.getByText('자기소개서 내용')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '이력서로 돌아가기' }));
  await screen.findByRole('region', { name: '이력서 PDF 미리보기' });
  expect(doc).toHaveBeenLastCalledWith({}, 'Users', 'shared-user');
});

test('refreshing data regenerates the preview with the updated resume', async () => {
  renderPage();
  await screen.findByRole('region', { name: '이력서 PDF 미리보기' });
  getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ resume: { ...resume, name: '수정된 지원자' } }) });
  fireEvent.click(screen.getByRole('button', { name: '정보 업데이트' }));
  await waitFor(() => expect(screen.getByText('수정된 지원자')).toBeInTheDocument());
  await waitFor(() => expect(prepareCareerPdf).toHaveBeenCalledTimes(2));
  expect(updateResume).toHaveBeenCalledTimes(1);
});

test('does not expose data from an in-flight request after logout', async () => {
  let finish;
  getDoc.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  renderPage();
  await act(async () => authCallback(null));
  await act(async () => finish({ exists: () => true, data: () => ({ resume }) }));
  expect(screen.queryByText('지원자')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: '로그인' })).toBeInTheDocument();
  expect(prepareCareerPdf).not.toHaveBeenCalled();
});

test('shows a useful error when fetching a resume fails', async () => {
  getDoc.mockRejectedValueOnce(new Error('network error'));
  renderPage();
  expect(await screen.findByRole('alert')).toHaveTextContent('이력서 정보를 불러오지 못했습니다.');
  expect(prepareCareerPdf).not.toHaveBeenCalled();
});
