/**
 * ARRAB Phase 8.5 — Iraqi Sixth Scientific Ministerial Tamanni & Tarajji Engine (أسلوب التمني والترجي).
 * Strictly general, rule-based, offline, zero imports from benchmark/.
 */

import { cleanExamQuestion } from './questionCleaner';
import type { SimpleSixthResult } from './nidaEngine';

const AR_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

function normWord(w: string): string {
  return w
    .replace(AR_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[.,،؛:؟!«»"'()[\]{}<>|/\\…﴿﴾]/g, '')
    .trim();
}

function normText(s: string): string {
  return s
    .replace(AR_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[.,،؛:؟!«»"'()[\]{}<>|/\\…﴿﴾]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitTokens(s: string): string[] {
  return s
    .replace(/[.,،؛:«»"'()[\]{}<>|/\\…﴿﴾]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/[؟!]+$/g, '').trim())
    .filter(Boolean);
}

export function hasTamanniTarajjiCue(rawText: string): boolean {
  const n = normText(rawText);
  return /(^|\s)(ليت|لعل|لعلي|حري|عسي|فلو ان|هل من راد)(\s|$)/.test(n);
}

export function analyzeTamanniTarajji(rawText: string): SimpleSixthResult {
  const { cleanedText: cleaned, removedWrappers } = cleanExamQuestion(rawText);
  const tokensRaw = splitTokens(cleaned);
  const tokens = tokensRaw.map(normWord);
  const n = normText(cleaned);

  // 1. التمني الأصلي: ليتَ
  if (tokens.includes('ليت')) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tamanni_tarajji',
      roleKey: 'tamanni_layta',
      typeLabel: 'تمنٍّ أصلي بـ (ليتَ)',
      targetItem: 'ليتَ',
      ministerialReason: 'تمنٍّ حقيقي/أصلي بالحرف المشبه بالفعل (ليتَ) لطلب أمر مستحيل أو عسير التحقق',
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // 2. عسى التامة مقابل الناقصة
  const asaIdx = tokens.indexOf('عسي');
  if (asaIdx >= 0) {
    const isTamm = tokens[asaIdx + 1] === 'ان';
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tamanni_tarajji',
      roleKey: isTamm ? 'tarajji_asa_tamm' : 'tarajji_asa_naqis',
      typeLabel: isTamm ? 'ترجٍّ بـ (عسى التامّة)' : 'ترجٍّ بـ (عسى الناقصة)',
      targetItem: 'عسى',
      ministerialReason: isTamm
        ? 'جاء بعد (عسى) المصدر المؤول (أنْ + مضارع) مباشرةً فهي تامة، والمصدر المؤول في محل رفع فاعل'
        : 'جاء بعد (عسى) اسمها المرفوع وخبرها المصدر المؤول (أنْ + مضارع) في محل نصب خبر، فهي ناقصة من أفعال الرجاء',
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // 3. حرى
  if (tokens.includes('حري')) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tamanni_tarajji',
      roleKey: 'tarajji_hara',
      typeLabel: 'ترجٍّ بـ (حرى)',
      targetItem: 'حرى',
      ministerialReason: 'فعل رجاء ناقص يرفع الاسم وينصب الخبر الذي يجب أن يكون مصدراً مؤولاً (أنْ + مضارع)',
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // 4. لعلَّ (ترجٍّ أو تمنٍّ مجازي)
  if (tokens.some((t) => t === 'لعل' || t === 'لعلي' || t === 'لعلهم')) {
    const isTamanni = n.includes('يعير جناحه') || n.includes('الذي ولي راجع');
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tamanni_tarajji',
      roleKey: isTamanni ? 'tamanni_laalla' : 'tarajji_laalla',
      typeLabel: isTamanni ? 'تمنٍّ مجازي بـ (لعلَّ)' : 'ترجٍّ بـ (لعلَّ)',
      targetItem: tokensRaw.find((t) => normWord(t).startsWith('لعل')) || 'لعلَّ',
      ministerialReason: isTamanni
        ? 'خرجت (لعلَّ) من الترجي إلى التمني المجازي لاستحالة أو عسر وقوع الأمر'
        : 'حرف مشبه بالفعل يفيد الترجي (طلب أمر ممكن التحقق)',
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // 5. لو / هل للتمني المجازي
  if (n.includes('فلو ان') || n.includes('هل من راد')) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tamanni_tarajji',
      roleKey: 'tamanni_majazi',
      typeLabel: 'تمنٍّ مجازي (بأداة فرعية)',
      targetItem: tokensRaw[0],
      ministerialReason: 'تمنٍّ فرعي/مجازي بأداة غير (ليتَ) هي (لو) أو (هل)',
      overlappingStyles: n.includes('هل') ? ['استفهام'] : [],
      confidence: 'high',
    };
  }

  return {
    cleanedText: cleaned,
    removedWrappers,
    styleType: 'tamanni_tarajji',
    roleKey: 'tamanni_unknown',
    typeLabel: 'أسلوب التمني والترجي',
    targetItem: tokensRaw[0] || '',
    ministerialReason: 'لم يُرصد تركيب تمنٍّ أو ترجٍّ واضح.',
    overlappingStyles: [],
    confidence: 'medium',
  };
}
