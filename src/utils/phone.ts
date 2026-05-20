/**
 * Ukrainian phone validation & normalization.
 * Accepts: 0991112233, 380991112233, +380991112233, with spaces/dashes/parens.
 * Returns canonical 380XXXXXXXXX (12 digits, no plus).
 */
export function normalizeUaPhone(raw: string): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D+/g, '');
  if (digits.length === 0) return null;

  let local: string;
  if (digits.length === 12 && digits.startsWith('380')) {
    local = digits.slice(3);
  } else if (digits.length === 11 && digits.startsWith('80')) {
    local = digits.slice(2);
  } else if (digits.length === 10 && digits.startsWith('0')) {
    local = digits.slice(1);
  } else if (digits.length === 9) {
    local = digits;
  } else {
    return null;
  }

  if (!/^\d{9}$/.test(local)) return null;
  const validPrefixes = [
    '39', '50', '63', '66', '67', '68', '73', '89', '91', '92', '93', '94', '95', '96', '97', '98', '99',
  ];
  if (!validPrefixes.includes(local.slice(0, 2))) return null;

  return `380${local}`;
}

export function isValidUaPhone(raw: string): boolean {
  return normalizeUaPhone(raw) !== null;
}
