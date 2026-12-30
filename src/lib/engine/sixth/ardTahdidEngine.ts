/**
 * ARRAB Phase 8.5 — Iraqi Sixth Scientific Ministerial Ard & Tahdid Engine (أسلوب العرض والتحضيض).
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

const PAST_VERBS = new Set(['سمعت', 'ذكرت', 'فكرت', 'اقلعت', 'قنعت', 'صفحتم', 'سالت', 'نفر', 'اخرتني', 'قرات']);

function isLikelyPast(normTok: string): boolean {
  if (PAST_VERBS.has(normTok)) return true;
  return normTok.length >= 4 && /(ت|تم|نا|وا)$/.test(normTok) && !normTok.startsWith('ت') && !normTok.startsWith('ي') && !normTok.startsWith('ن');
}

export function hasArdTahdidCue(rawText: string): boolean {
  const n = normText(rawText);
  return /(^|\s)(هلا|لولا|لوما|فلولا|الا|اما|لو)(\s|$)/.test(n);
}

export function analyzeArdTahdid(rawText: string): SimpleSixthResult {
  const { cleanedText: cleaned, removedWrappers } = cleanExamQuestion(rawText);
  const tokensRaw = splitTokens(cleaned);
  const tokens = tokensRaw.map(normWord);

  // 1. ألا / أما للاستفتاح والتنبيه (قبل قسم أو إنّ)
  const f = tokens[0] || '';
  const second = tokens[1] || '';
  if ((f === 'الا' || f === 'اما') && (second === 'ان' || second === 'انهم' || second === 'والله')) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'ard_tahdid',
      roleKey: 'istiftah',
      typeLabel: 'حرف استفتاح وتنبيه (ليس عرضاً)',
      targetItem: tokensRaw[0],
      ministerialReason: `دخلت (${tokensRaw[0]}) على جملة اسمية أو قسم فهي للاستفتاح والتنبيه لا للعرض أو التحضيض`,
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // 2. لولا / لوما الشرطية غير الجازمة (متبوعة باسم)
  const tIdx = tokens.findIndex((t) => /^(هلا|لولا|لوما|فلولا)$/.test(t));
  if (tIdx >= 0) {
    const toolNorm = tokens[tIdx];
    const toolRaw = tokensRaw[tIdx];
    const next = tokens[tIdx + 1] || '';
    if ((toolNorm === 'لولا' || toolNorm === 'لوما') && next.startsWith('ال')) {
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'ard_tahdid',
        roleKey: 'lawla_shart',
        typeLabel: 'أداة شرط غير جازمة (امتناع لوجود)',
        targetItem: toolRaw,
        ministerialReason: `تلا (${toolRaw}) اسم مرفوع فهي حرف امتناع لوجود (شرط غير جازم) وليست للتحضيض، وخبر المبتدأ محذوف وجوباً تقديره موجود`,
        overlappingStyles: ['نفي', 'شرط'],
        confidence: 'high',
      };
    }
    const isPast = isLikelyPast(next);
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'ard_tahdid',
      roleKey: isPast ? 'tawbikh' : 'tahdid',
      typeLabel: isPast ? 'تأنيب ولوم (تحضيض + ماضٍ)' : 'تحضيض (طلب بشدة وحثّ)',
      targetItem: toolRaw,
      ministerialReason: isPast
        ? `أداة تحضيض (${toolRaw}) دخلت على فعل ماضٍ فتفيد التأنيب واللوم`
        : `أداة تحضيض (${toolRaw}) دخلت على فعل مضارع فتفيد التحضيض (الطلب بشدة وحثّ)`,
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // 3. العرض (ألا / أما / لو)
  const aIdx = tokens.findIndex((t) => t === 'الا' || t === 'اما' || t === 'لو');
  if (aIdx >= 0) {
    const toolRaw = tokensRaw[aIdx];
    const next = tokens[aIdx + 1] || '';
    const isPast = isLikelyPast(next);
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'ard_tahdid',
      roleKey: isPast ? 'atb' : 'ard',
      typeLabel: isPast ? 'عتب (عرض + ماضٍ)' : 'عرض (طلب برفق ولين)',
      targetItem: toolRaw,
      ministerialReason: isPast
        ? `أداة عرض (${toolRaw}) دخلت على فعل ماضٍ فتفيد العتب`
        : `أداة عرض (${toolRaw}) دخلت على فعل مضارع فتفيد العرض (الطلب برفق ولين)`,
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  return {
    cleanedText: cleaned,
    removedWrappers,
    styleType: 'ard_tahdid',
    roleKey: 'ard_unknown',
    typeLabel: 'أسلوب العرض والتحضيض',
    targetItem: tokensRaw[0] || '',
    ministerialReason: 'لم يُرصد تركيب عرض أو تحضيض واضح.',
    overlappingStyles: [],
    confidence: 'medium',
  };
}
