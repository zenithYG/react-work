export function companyColor(value, fallback) {
  if (typeof value !== 'string' || !value.trim()) return fallback;
  const color = value.trim().replace(/_1$/, '');
  return /^#?[\da-f]{3}([\da-f]{3})?$/i.test(color) ? `#${color.replace(/^#/, '')}` : color;
}

export function companyTheme(company) {
  return {
    '--application-primary': companyColor(company.COLORS?.PRIMARY, '#FFFFFF'),
    '--application-ink': companyColor(company.COLORS?.PRIMARY_FONT, '#303334')
  };
}

export function documentFileName(name, title) {
  return `${name || '지원자'}_${title}.pdf`.replace(/[\\/:*?"<>|]/g, '_');
}
