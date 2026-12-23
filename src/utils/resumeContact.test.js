import { RESUME_EMAIL, resumeEmail } from './resumeContact';

test('uses the new email for resumes saved with the previous address', () => {
  expect(RESUME_EMAIL).toBe('geuni0110@kakao.com');
  expect(resumeEmail('smart_yg01@naver.com')).toBe(RESUME_EMAIL);
  expect(resumeEmail(' SMART_YG01@NAVER.COM ')).toBe(RESUME_EMAIL);
  expect(resumeEmail(RESUME_EMAIL)).toBe(RESUME_EMAIL);
});

test.each(['other@example.com', '', undefined, null])('preserves other contact information: %s', email => {
  expect(resumeEmail(email)).toBe(email);
});
