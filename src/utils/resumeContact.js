export const RESUME_EMAIL = 'geuni0110@kakao.com';

export function resumeEmail(email) {
  return typeof email === 'string' && email.trim().toLowerCase() === 'smart_yg01@naver.com'
    ? RESUME_EMAIL
    : email;
}
