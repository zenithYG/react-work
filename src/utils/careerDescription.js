export const isOngoing = value => value === '진행중' || value === '재직중';

export function toCareerDate(value) {
  if (!value || isOngoing(value)) return null;
  let date;
  if (typeof value.toDate === 'function') date = value.toDate();
  else if (typeof value.seconds === 'number') date = new Date(value.seconds * 1000);
  else date = value instanceof Date ? value : new Date(String(value).replace(/\./g, '-'));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatCareerDate(value, includeDay = false) {
  if (isOngoing(value)) return '현재';
  const date = toCareerDate(value);
  if (!date) return '-';
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}${includeDay ? `.${String(date.getDate()).padStart(2, '0')}` : ''}`;
}

export function formatCareerPeriod(start, end, includeDay = false) {
  return `${formatCareerDate(start, includeDay)} - ${formatCareerDate(end, includeDay)}`;
}

export function careerDuration(start, end, now = new Date()) {
  const from = toCareerDate(start);
  const to = isOngoing(end) ? now : toCareerDate(end);
  if (!from || !to || to < from) return '';
  const months = Math.max(1, (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth());
  return [months >= 12 && `${Math.floor(months / 12)}년`, months % 12 && `${months % 12}개월`]
    .filter(Boolean).join(' ');
}

export function projectPeriods(project, includeDay = false) {
  return [
    ['개발', project.siStartDate, project.siEndDate],
    ['운영', project.seStartDate, project.seEndDate]
  ].filter(([, start, end]) => start || end)
    .map(([label, start, end]) => ({
      label,
      dates: formatCareerPeriod(start, end, includeDay),
      duration: careerDuration(start, end)
    }));
}

export const textItems = value => Array.isArray(value)
  ? value.filter(item => typeof item === 'string' && item.trim()).map(item => item.replace(/^\s*-\s+/, ''))
  : typeof value === 'string' && value.trim() ? [value] : [];

// Breakpoints are measured between content blocks, never inside a normal paragraph.
export function paginateCareer(height, capacity, breakpoints) {
  if (!Number.isFinite(height) || !Number.isFinite(capacity) || height <= 0 || capacity <= 0) {
    throw new Error('출력할 문서의 크기를 확인할 수 없습니다.');
  }
  const points = [...new Set([...breakpoints, height])]
    .filter(point => Number.isFinite(point) && point > 0 && point <= height)
    .sort((a, b) => a - b);
  const pages = [];
  let start = 0;
  while (start < height) {
    let end;
    for (const point of points) {
      if (point > start && point <= start + capacity) end = point;
    }
    if (!end) throw new Error('페이지보다 긴 항목이 있습니다. 내용을 나누어 다시 시도해 주세요.');
    pages.push({ start, height: end - start });
    start = end;
  }
  return pages;
}
