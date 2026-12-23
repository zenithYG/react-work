import { companyColor, companyTheme, documentFileName } from './companyTheme';

test('keeps configurable company colors including legacy hex values', () => {
  expect(companyColor('FFBC00_1', '#fff')).toBe('#FFBC00');
  expect(companyColor('#F37321', '#fff')).toBe('#F37321');
  expect(companyColor('rgb(84, 80, 69)', '#fff')).toBe('rgb(84, 80, 69)');
  expect(companyColor(undefined, '#fff')).toBe('#fff');
  expect(companyTheme({ COLORS: { PRIMARY: '#000000', PRIMARY_FONT: '#FFFFFF' } }))
    .toEqual({ '--application-primary': '#000000', '--application-ink': '#FFFFFF' });
});

test('creates a safe personalized PDF filename', () => {
  expect(documentFileName('지원/자', '이력서')).toBe('지원_자_이력서.pdf');
  expect(documentFileName(null, '자기소개서')).toBe('지원자_자기소개서.pdf');
});
