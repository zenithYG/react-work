import React from 'react';
import { render, screen } from '@testing-library/react';
import { IntroductionDocument, ResumeDocument } from './ApplicationDocuments';
import { CareerDocument } from './CareerDescription';

jest.mock('jspdf', () => ({ __esModule: true, default: jest.fn() }));

const company = { NAME: '지원 회사', SUPPORT_DEPARTMENT: '모바일 개발', LOGO: '/company-a.png', COLORS: { PRIMARY: '#FFBC00', PRIMARY_FONT: '#545045' } };
const resume = {
  name: '지원자', birthday: '1990.01.01', mobile: '010-0000-0000', executiveSummary: ['모바일 개발 역량'],
  schoolInfo: [{ school: '대학교', endType: '졸업', major: '컴퓨터공학', startDate: '2010-03-02', endDate: '2014-02-12', entireRating: '4.0 / 4.5' }],
  educationInfo: [{ title: '개발자 교육', organization: '교육기관', period: '2014', contents: '개발 과정' }],
  licenseInfo: [{ name: '정보처리기사', organization: '자격기관', licenseNumber: '123', date: '2014.01.01' }],
  militaryInfo: { militaryExperience: '군필', type: '육군', discharger: '만기제대', rank: '병장', startDate: '2008-10-28', endDate: '2010-09-07' },
  workingExperience: [{ company: '근무 회사', startDate: '2022-05-23', endDate: '재직중', projects: [{ title: '통합 앱', seStartDate: '2026-06-15', seEndDate: '진행중', work: ['인증 개발'], technology: 'Swift', workPercent: '30%', result: ['안정적인 운영'] }] }],
  researchProject: [{ title: '연구 프로젝트', number: '과제1', researchNumber: '연구1', percent: '50%' }],
  Introduction: { contents: [{ title: '개발 경험', content: '첫 번째 문단입니다.\n\n두 번째 문단입니다.' }] }
};

test.each([['이력서', ResumeDocument], ['자기소개서', IntroductionDocument]])('%s preserves configurable company branding', (title, Document) => {
  const { rerender } = render(<Document resume={resume} company={company} />);
  const article = screen.getByRole('article');
  expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: '지원 회사' })).toHaveAttribute('src', '/company-a.png');
  expect(article.style.getPropertyValue('--application-primary')).toBe('#FFBC00');
  expect(article.style.getPropertyValue('--application-ink')).toBe('#545045');
  const changed = { ...company, NAME: '다른 회사', LOGO: '/company-b.png', COLORS: { PRIMARY: '#000000', PRIMARY_FONT: '#FFFFFF' } };
  rerender(<Document resume={resume} company={changed} />);
  expect(screen.getByRole('img', { name: '다른 회사' })).toHaveAttribute('src', '/company-b.png');
  expect(article.style.getPropertyValue('--application-primary')).toBe('#000000');
  expect(article.style.getPropertyValue('--application-ink')).toBe('#FFFFFF');
});

test('resume retains education, projects, contribution, outcomes, research, and the original photo', () => {
  render(<ResumeDocument resume={resume} company={company} />);
  for (const text of ['모바일 개발 역량', '컴퓨터공학', '개발자 교육', '정보처리기사', '군필 / 만기제대', '통합 앱', '인증 개발', 'Swift', '30%', '안정적인 운영', '연구 프로젝트']) {
    expect(screen.getByText(text)).toBeInTheDocument();
  }
  expect(screen.getByText('2010.03.02 - 2014.02.12')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: '지원자 증명사진' })).toHaveAttribute('src');
});

test('introduction keeps the supplied wording while separating paragraphs for pagination', () => {
  render(<IntroductionDocument resume={resume} company={company} />);
  expect(screen.getByText('첫 번째 문단입니다.')).toHaveAttribute('data-pdf-block');
  expect(screen.getByText('두 번째 문단입니다.')).toHaveAttribute('data-pdf-block');
  expect(screen.getByText('위 작성한 내용은 사실과 다름없음을 확인합니다.')).toBeInTheDocument();
});

test('missing optional information or a logo does not break the document', () => {
  const { rerender } = render(<ResumeDocument resume={{ name: '지원자' }} company={{ NAME: '로고 없는 회사', COLORS: {} }} />);
  expect(screen.getByText('로고 없는 회사')).toBeInTheDocument();
  rerender(<IntroductionDocument resume={{ name: '지원자' }} company={company} />);
  expect(screen.getByText('등록된 자기소개서가 없습니다.')).toBeInTheDocument();
});

test('stored introduction uses the current application company without changing the saved data or career history', () => {
  const savedResume = {
    ...resume,
    Introduction: { company: '이전 지원 회사', contents: [{ title: '이전 지원 회사 지원동기', content: '근무 회사에서 쌓은 경험을 이전 지원 회사에서 활용하겠습니다.\n이전 지원 회사의 성장에 기여하겠습니다.' }] }
  };
  const original = JSON.stringify(savedResume);
  const { rerender } = render(<IntroductionDocument resume={savedResume} company={company} />);
  expect(screen.getByRole('heading', { name: '지원 회사 지원동기' })).toBeInTheDocument();
  expect(screen.getByText('근무 회사에서 쌓은 경험을 지원 회사에서 활용하겠습니다.')).toHaveAttribute('data-pdf-block');
  expect(screen.getByText('지원 회사의 성장에 기여하겠습니다.')).toBeInTheDocument();
  expect(screen.queryByText(/이전 지원 회사/)).not.toBeInTheDocument();
  expect(JSON.stringify(savedResume)).toBe(original);
  rerender(<ResumeDocument resume={savedResume} company={company} />);
  expect(screen.getByRole('heading', { name: '근무 회사' })).toBeInTheDocument();
});

test.each([ResumeDocument, IntroductionDocument, CareerDocument])('shows the updated email in each document without overwriting saved data', Document => {
  const savedResume = { ...resume, email: 'smart_yg01@naver.com' };
  render(<Document resume={savedResume} company={company} />);
  expect(screen.getByText('geuni0110@kakao.com', { exact: false })).toBeInTheDocument();
  expect(screen.queryByText(/smart_yg01@naver.com/)).not.toBeInTheDocument();
  expect(savedResume.email).toBe('smart_yg01@naver.com');
});
