/**
 * Smart Arabic Normalizer for search matching ONLY.
 * NEVER mutates or replaces displayed vocalized/Uthmani text.
 */

// Harakat, shadda, sukun, tanwin, superscript alef, and Quranic annotation marks
const DIACRITICS_REGEX =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/g;

// Tatweel / kashida
const TATWEEL_REGEX = /\u0640/g;

// Punctuation & hemistich delimiters stripped for normalized matching
const PUNCT_REGEX = /[.,،؛:؟!«»"'()[\]{}<>|/\\…\-_ـ۝۞﴿﴾*+~=]/g;

export function normalizeArabic(input: string): string {
  if (!input) return '';
  return input
    .replace(DIACRITICS_REGEX, '')
    .replace(TATWEEL_REGEX, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(PUNCT_REGEX, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalize a triliteral/quadriliteral root input such as "ك-ت-ب" or "ع ر ب" -> "كتب" / "عرب".
 */
export function normalizeRoot(input: string): string {
  return normalizeArabic(input).replace(/\s+/g, '');
}

/**
 * Split input into non-empty Arabic/word tokens while preserving original text for display.
 */
export function tokenizeArabic(input: string): string[] {
  const normalized = normalizeArabic(input);
  if (!normalized) return [];
  return normalized.split(' ').filter(Boolean);
}

/**
 * Check if input contains hemistich separators suggesting a poetry verse.
 */
export function hasHemistichSeparator(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  return /\.\.\.|…|\||\/|\n/.test(trimmed);
}

/**
 * Extract first and second hemistich if delimited.
 */
export function splitHemistichs(input: string): { first: string; second?: string } {
  const trimmed = input.trim();
  const parts = trimmed
    .split(/\s*(?:\.\.\.|…|\||\/|\n+)\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return { first: parts[0], second: parts.slice(1).join(' ') };
  }
  return { first: trimmed };
}

/**
 * Produce a deterministic short hash key for IndexedDB API caching.
 */
export function makeCacheKey(
  text: string,
  kind: string,
  previousVerse?: string
): string {
  const base = `${kind}|${normalizeArabic(text)}|${normalizeArabic(previousVerse || '')}`;
  let h1 = 0xdeadbeef ^ base.length;
  let h2 = 0x41c6ce57 ^ base.length;
  for (let i = 0; i < base.length; i++) {
    const ch = base.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hash = (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  return `c_${kind}_${hash}`;
}
