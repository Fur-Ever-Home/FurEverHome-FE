// Elimină orice emoji, pictograme, steaguri și caractere surrogate din Unicode
const EMOJI_AND_SYMBOLS_REGEX =
  /[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D\u20E3]|[\uD800-\uDBFF][\uDC00-\uDFFF]/gu;

export function stripEmojis(value: string): string {
  return value.replace(EMOJI_AND_SYMBOLS_REGEX, '');
}

// Nume, prenume, oraș: doar litere (inclusiv diacritice), spații, cratimă și apostrof (fără cifre sau emoji)
export function sanitizePersonName(value: string): string {
  return stripEmojis(value)
    .replace(/[^\p{L}\s'-]/gu, '')
    .replace(/\s{2,}/g, ' ');
}

// Denumire centru / adăpost: litere, cifre, spații și punctuație de bază (fără emoji)
export function sanitizeShelterName(value: string): string {
  return stripEmojis(value).replace(/[^\p{L}\p{N}\s.,&'"()-]/gu, '');
}

// CUI: opțional RO la început + doar cifre
export function sanitizeCui(value: string): string {
  const cleaned = stripEmojis(value).toUpperCase().replace(/[^RO0-9]/g, '');
  if (cleaned.startsWith('RO')) {
    return 'RO' + cleaned.slice(2).replace(/\D/g, '');
  }
  return cleaned.replace(/\D/g, '');
}

// Număr de telefon: doar cifre, spații și caractere telefonice uzuale
export function sanitizePhone(value: string): string {
  return stripEmojis(value).replace(/[^0-9+\s().-]/g, '');
}

// Email: fără spații, fără emoji, doar caractere standard de email
export function sanitizeEmail(value: string): string {
  return stripEmojis(value)
    .replace(/\s+/g, '')
    .replace(/[^a-zA-Z0-9@._+-]/g, '');
}

// Sume numerice (donații / suprafețe)
export function sanitizeDecimalNumber(value: string): string {
  const cleaned = stripEmojis(value).replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 2) return cleaned;
  return `${parts[0]}.${parts.slice(1).join('')}`;
}