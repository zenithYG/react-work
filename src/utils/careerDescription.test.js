import { careerDuration, formatCareerDate, formatCareerPeriod, paginateCareer, projectPeriods, textItems } from './careerDescription';

test('formats Firestore, serialized, and string dates without invalid placeholders', () => {
  const date = new Date(2026, 5, 15);
  expect(formatCareerDate({ toDate: () => date })).toBe('2026.06');
  expect(formatCareerDate({ seconds: date.getTime() / 1000 })).toBe('2026.06');
  expect(formatCareerDate('2026.06.15')).toBe('2026.06');
  expect(formatCareerPeriod('2026-06-15', '진행중')).toBe('2026.06 - 현재');
  expect(formatCareerDate('잘못된 날짜')).toBe('-');
});

test('recomputes ongoing periods using today instead of saved durations', () => {
  const now = new Date(2026, 10, 12);
  expect(careerDuration('2026-06-15', '진행중', now)).toBe('5개월');
  expect(careerDuration('2022-05-23', '재직중', now)).toBe('4년 6개월');
  expect(careerDuration('2026-11-01', '진행중', now)).toBe('1개월');
  expect(careerDuration('2027-01-01', '진행중', now)).toBe('');
  expect(careerDuration('2023-12-06', '2026-06-15', now)).toBe('2년 6개월');
});

test('only lists available project periods and valid text', () => {
  expect(projectPeriods({ seStartDate: '2026-06-15', seEndDate: '진행중', sePeriod: '0개월' })[0])
    .toMatchObject({ label: '운영', dates: '2026.06 - 현재' });
  expect(projectPeriods({})).toEqual([]);
  expect(textItems(['업무', '', null])).toEqual(['업무']);
  expect(textItems('성과')).toEqual(['성과']);
  expect(textItems(undefined)).toEqual([]);
});

test('paginates at safe block boundaries with no gaps or overlap', () => {
  expect(paginateCareer(280, 100, [30, 80, 120, 160, 230, 280]))
    .toEqual([{ start: 0, height: 80 }, { start: 80, height: 80 }, { start: 160, height: 70 }, { start: 230, height: 50 }]);
  expect(paginateCareer(100, 100, [30, 30])).toEqual([{ start: 0, height: 100 }]);
  expect(() => paginateCareer(0, 100, [])).toThrow();
  expect(() => paginateCareer(200, 100, [])).toThrow();
});
