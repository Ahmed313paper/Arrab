/**
 * ARRAB Phase 8.1 — Exam Question Wrapper & Verse Cleaner.
 * Strips pasted Iraqi ministerial exam prefixes/prompts so wrapper words
 * never corrupt "ما تلا الأداة" analysis.
 */

export interface CleanedQuestion {
  cleanedText: string;
  removedWrappers: string[];
  hasHemistich: boolean;
}

const WRAPPER_PATTERNS: Array<{ label: string; re: RegExp }> = [
  { label: 'بادئة السؤال/الجواب', re: /^\s*(?:س|ج)\s*[\/:\-–]\s*/u },
  { label: 'قال تعالى', re: /^\s*قَالَ?\s+تَعَالَى\s*:?\s*/u },
  { label: 'قال الشاعر', re: /^\s*قَالَ?\s+الشَّ?اعِرُ?\s*:?\s*/u },
  { label: 'قال رسول الله', re: /^\s*قَالَ?\s+رَسُولُ\s+اللَّ?هِ[^:]*:?\s*/u },
  { label: 'مطلب وزاري', re: /\s*(?:ما\s+إعراب|أعرب|بيّن\s+نوع|ما\s+خصيصة|استبدل\s+هل|لماذا)[^؟?!\n]*[؟?!]?\s*$/u },
  { label: 'تذييل وزاري', re: /\s*(?:معللاً|موثقاً\s+بالقاعدة|ذاكراً\s+السبب)\s*[.؟!]?\s*$/u },
];

export function cleanExamQuestion(rawInput: string): CleanedQuestion {
  let text = String(rawInput || '').trim();
  const removedWrappers: string[] = [];

  for (const { label, re } of WRAPPER_PATTERNS) {
    const m = text.match(re);
    if (m && m[0].trim()) {
      removedWrappers.push(label);
      text = text.replace(re, ' ').trim();
    }
  }

  // Strip surrounding Quranic/quote brackets cleanly
  text = text.replace(/^[«"“﴾]+|[»"”﴿]+$/g, '').trim();

  // Detect and normalize poetic hemistich separators (صدر / عجز)
  const hasHemistich = /(\.{3,}|…|\s{3,}|\s+[|\/\\]\s+)/.test(text);
  if (hasHemistich) {
    text = text.replace(/(\.{3,}|…|\s+[|\/\\]\s+)/g, ' ').replace(/\s+/g, ' ').trim();
  }

  return {
    cleanedText: text || String(rawInput || '').trim(),
    removedWrappers,
    hasHemistich,
  };
}
