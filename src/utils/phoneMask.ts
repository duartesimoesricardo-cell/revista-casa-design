export function extractBrazilianPhoneDigits(raw: string): string {
  let clean = raw.replace(/\D/g, '');
  // Strip country code +55 automatically when autofilled/typed with 12–13 digits
  if (clean.startsWith('55') && clean.length >= 12) {
    clean = clean.slice(2);
  }
  return clean.slice(0, 11);
}

export function formatDigitsToPhone(raw: string): string {
  const clean = extractBrazilianPhoneDigits(raw);
  if (clean.length === 0) return '';
  if (clean.length <= 2) return `(${clean}`;

  const ddd = clean.slice(0, 2);
  const rest = clean.slice(2);

  if (rest.length <= 4) {
    return `(${ddd}) ${rest}`;
  }
  if (rest.length <= 8) {
    const splitIndex = rest.length - 4;
    return `(${ddd}) ${rest.slice(0, splitIndex)}-${rest.slice(splitIndex)}`;
  }
  return `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`;
}

export function isValidBrazilianPhone(value: string): boolean {
  const digits = extractBrazilianPhoneDigits(value);
  if (digits.length < 10 || digits.length > 11) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  return true;
}
