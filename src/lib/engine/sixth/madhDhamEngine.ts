/**
 * ARRAB Phase 8.5 — Iraqi Sixth Scientific Ministerial Madh & Dham Engine (أسلوب المدح والذم).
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

export function hasMadhDhamCue(rawText: string): boolean {
  const n = normText(rawText);
  return /(^|\s)(نعم|بئس|ساء|حبذا|لا حبذا|لبيئس|لبئس|فبئس|فنعم|ونعم|لنعما|نعما)(\s|$)/.test(n);
}

export function analyzeMadhDham(rawText: string): SimpleSixthResult {
  const { cleanedText: cleaned, removedWrappers } = cleanExamQuestion(rawText);
  const tokensRaw = splitTokens(cleaned);
  const tokens = tokensRaw.map(normWord);
  const n = normText(cleaned);

  // 1. حبّذا / لا حبّذا
  if (n.includes('حبذا')) {
    const isNeg = n.includes('لا حبذا');
    const idx = tokens.indexOf('حبذا');
    const makhsus = tokensRaw[idx + 1] || '—';
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'madh_dham',
      roleKey: isNeg ? 'dham_lahabbaza' : 'madh_habbaza',
      typeLabel: isNeg ? 'ذم بـ (لا حبّذا)' : 'مدح بـ (حبّذا)',
      targetItem: makhsus,
      toolLabel: 'الفاعل دائماً اسم الإشارة (ذا)',
      ministerialReason: `الفاعل هو اسم الإشارة (ذا) دائماً؛ والمخصوص (${makhsus}) مبتدأ مؤخر مرفوع فقط لا يجوز تقديمه ولا حذفه`,
      overlappingStyles: isNeg ? ['نفي'] : [],
      confidence: 'high',
    };
  }

  // 2. نعمَ / بئسَ / ساءَ
  const vIdx = tokens.findIndex((t) => /^(نعم|فنعم|ونعم|لنعم|نعما|بئس|لبئس|فبئس|ساء)$/.test(t));
  if (vIdx >= 0) {
    const vRaw = tokensRaw[vIdx];
    const vNorm = tokens[vIdx];
    const isMadh = vNorm.includes('نعم');
    const next = tokens[vIdx + 1] || '';
    const nextRaw = tokensRaw[vIdx + 1] || '';
    const afterNext = tokens[vIdx + 2] || '';

    let failType = 'معرّف بـ (ال)';
    let roleKey = isMadh ? 'madh_al' : 'dham_al';
    if (vNorm === 'نعما' || next === 'ما' || next === 'من') {
      failType = 'اسم موصول (ما / مَن)';
      roleKey = 'madh_dham_mawsul';
    } else if (/\u064B/.test(nextRaw) || /(سبيلا|صفه|امرا|طريقا|عملا|خلقا|صديقا)$/.test(next)) {
      failType = 'ضمير مستتر وجوباً مفسّر بنكرة منصوبة (تمييز)';
      roleKey = 'madh_dham_tamyiz';
    } else if (!next.startsWith('ال') && afterNext.startsWith('ال')) {
      failType = 'مضاف إلى معرّف بـ (ال)';
      roleKey = 'madh_dham_mudaf';
    }

    const makhsusNote =
      vIdx > 0 && !['ف', 'و', 'يا'].includes(tokens[vIdx - 1])
        ? 'المخصوص متقدم (وجه واحد: مبتدأ مرفوع)'
        : tokens.length <= vIdx + 2
        ? 'المخصوص محذوف جوازاً لدلالة ما قبله'
        : 'المخصوص مؤخر (وجهان: مبتدأ مؤخر أو خبر لمبتدأ محذوف وجوباً)';

    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'madh_dham',
      roleKey,
      typeLabel: isMadh ? `مدح بـ (نعمَ) — الفاعل: ${failType}` : `ذم بـ (${vRaw}) — الفاعل: ${failType}`,
      targetItem: nextRaw || vRaw,
      toolLabel: `الأركان: فعل (${vRaw}) + فاعل (${failType})`,
      ministerialReason: `نوع الفاعل: ${failType}. ${makhsusNote}`,
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  return {
    cleanedText: cleaned,
    removedWrappers,
    styleType: 'madh_dham',
    roleKey: 'madh_dham_unknown',
    typeLabel: 'أسلوب المدح والذم',
    targetItem: tokensRaw[0] || '',
    ministerialReason: 'لم يُرصد فعل مدح أو ذم قياسي واضح.',
    overlappingStyles: [],
    confidence: 'medium',
  };
}
