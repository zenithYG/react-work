import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('./firebase', () => ({ auth: {}, db: {} }));
jest.mock('firebase/auth', () => ({}));
jest.mock('jspdf', () => ({ __esModule: true, default: jest.fn() }));

test('career description is available at its own route', () => {
  window.history.replaceState(null, '', '/career-description');
  render(<App />);
  expect(screen.getByRole('button', { name: 'PDF 다운로드' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '이력서로 돌아가기' })).toBeInTheDocument();
});
