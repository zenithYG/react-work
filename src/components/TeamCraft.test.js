import React from 'react';
import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react';
import { onAuthStateChanged } from 'firebase/auth';
import TeamCraft from './TeamCraft';

jest.mock('../firebase', () => ({ auth: {}, db: {} }));
jest.mock('firebase/auth', () => ({ onAuthStateChanged: jest.fn() }));
jest.mock('firebase/firestore', () => ({ doc: jest.fn(), getDoc: jest.fn() }));
jest.mock('./UpdateData', () => ({ updateTeam: jest.fn() }));

const css = fs.readFileSync(path.join(process.cwd(), 'src/components/TeamCraft.css'), 'utf8');
let stylesheet;

function loadStyles() {
  stylesheet = document.createElement('style');
  stylesheet.textContent = css;
  document.head.appendChild(stylesheet);
}

afterEach(() => stylesheet?.remove());

test('loading team styles does not vertically center or constrain the application body', () => {
  loadStyles();
  const body = getComputedStyle(document.body);
  expect(body.display).not.toBe('flex');
  expect(body.alignItems).not.toBe('center');
  expect(body.height).not.toBe('100vh');
});

test('team styles do not affect headings, tables, fields, or buttons outside the team screen', () => {
  const { container } = render(<div className="container">
    <h1>다른 화면</h1><table><tbody><tr><th>제목</th><td>내용</td></tr></tbody></table>
    <input type="text" aria-label="텍스트" /><input type="number" aria-label="숫자" />
    <select aria-label="선택"><option>선택</option></select><button className="complete-button">다른 버튼</button>
  </div>);
  const elements = [...container.querySelectorAll('*')];
  const styles = () => elements.map(element => {
    const style = getComputedStyle(element);
    return [style.display, style.width, style.margin, style.padding, style.backgroundColor, style.textAlign, style.boxShadow];
  });
  const before = styles();
  loadStyles();
  expect(styles()).toEqual(before);
});

test('team controls retain their styles inside an isolated, growing page wrapper', () => {
  onAuthStateChanged.mockImplementation((auth, callback) => { callback(null); return () => {}; });
  render(<TeamCraft />);
  loadStyles();
  const page = screen.getByRole('heading', { name: '인원 입력' }).closest('.team-craft-page');
  expect(page).not.toBeNull();
  expect(getComputedStyle(page).minHeight).toBe('calc(100vh - 40px)');
  expect(getComputedStyle(page).height).not.toBe('100vh');
  expect(getComputedStyle(screen.getByRole('button', { name: 'Add' })).backgroundColor).toBe('rgb(0, 123, 255)');
});
