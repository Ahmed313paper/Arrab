/**
 * ARRAB Phase 8.5 — Iraqi Sixth Scientific Ministerial Tahdhir & Ighra Engine (أسلوب التحذير والإغراء).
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

function splitTokens(s: string): string[] {
  return s
    .replace(/[.,،؛:«»"'()[\]{}<>|/\\…﴿﴾]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/[؟!]+$/g, '').trim())
    .filter(Boolean);
}

const IYYA = new Set(['اياك', 'اياكم', 'اياكما', 'اياكن', 'اياي']);
const BAD_WORDS = new Set(['الكذب', 'الغرور', 'الرياء', 'النميمه', 'الياس', 'الحسد', 'النفاق', 'الجلوس', 'كذب', 'الكسل', 'البخل', 'الخداع']);

export function hasTahdhirIghraCue(rawText: string): boolean {
  const toks = splitTokens(rawText).map(normWord);
  if (!toks.length) return false;
  if (IYYA.has(toks[0])) return true;
  if (toks.length >= 2 && toks[0] === toks[1]) return true;
  return /^(الاجتهاد|العمل|الشهامه|الصدق|الصلاه|الحريه|الكذب|الغرور|الرياء|النميمه|الياس|اخاك|العفو)$/.test(toks[0]);
}

export function analyzeTahdhirIghra(rawText: string): SimpleSixthResult {
  const { cleanedText: cleaned, removedWrappers } = cleanExamQuestion(rawText);
  const tokensRaw = splitTokens(cleaned);
  const tokens = tokensRaw.map(normWord);
  const f = tokens[0] || '';
  const s = tokens[1] || '';

  // 1. التحذير بـ إيّاك / إيّاكم (حذف الفعل وجوباً دائماً)
  if (IYYA.has(f)) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tahdhir_ighra',
      roleKey: 'tahdhir_wajib_iyya',
      typeLabel: 'تحذير بـ (إيّاك) — حذف الفعل وجوباً',
      targetItem: tokensRaw.join(' '),
      ministerialReason: 'أسلوب تحذير بضمير النصب المنفصل (إيّاك/إيّاكم)؛ وحكم حذف الفعل وجوباً دائماً في جميع صوره',
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  const isBad = BAD_WORDS.has(f);
  const styleName = isBad ? 'تحذير' : 'إغراء';

  // 2. صورة المكرر (حذف الفعل وجوباً)
  if (tokens.length >= 2 && f === s) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tahdhir_ighra',
      roleKey: isBad ? 'tahdhir_wajib_repeat' : 'ighra_wajib_repeat',
      typeLabel: `${styleName} (مكرر) — حذف الفعل وجوباً`,
      targetItem: `${tokensRaw[0]} ${tokensRaw[1]}`,
      ministerialReason: `جاء في صورة المكرر، فالأول مفعول به لفعل محذوف وجوباً (والثاني توكيد لفظي)`,
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // 3. صورة المعطوف (حذف الفعل وجوباً)
  if (tokens.length >= 2 && s.startsWith('و') && s.length >= 3) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tahdhir_ighra',
      roleKey: isBad ? 'tahdhir_wajib_atf' : 'ighra_wajib_atf',
      typeLabel: `${styleName} (معطوف) — حذف الفعل وجوباً`,
      targetItem: `${tokensRaw[0]} ${tokensRaw[1]}`,
      ministerialReason: `جاء في صورة المعطوف، لذا يُحذف الفعل (العامل) وجوباً`,
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // 4. صورة المفرد (حذف الفعل جوازاً)
  return {
    cleanedText: cleaned,
    removedWrappers,
    styleType: 'tahdhir_ighra',
    roleKey: isBad ? 'tahdhir_jaiz_mufrad' : 'ighra_jaiz_mufrad',
    typeLabel: `${styleName} (مفرد) — حذف الفعل جوازاً`,
    targetItem: tokensRaw[0] || '',
    ministerialReason: `جاء في صورة المفرد (غير مكرر ولا معطوف ولا بـ إيّاك)، لذا يجوز حذف الفعل أو ذكره`,
    overlappingStyles: [],
    confidence: 'high',
  };
}
