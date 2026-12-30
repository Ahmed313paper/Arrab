/**
 * ARRAB Phase 8.5 — Iraqi Sixth Scientific Ministerial Taajjub Engine (أسلوب التعجب).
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

const JAMID_VERBS = new Set(['عسي', 'ليس', 'حبذا', 'نعم', 'بئس']);
const NON_GRADABLE = new Set(['مات', 'غرق', 'عمي', 'فني', 'هلك']);

export function hasTaajjubCue(rawText: string): boolean {
  const n = normText(rawText);
  return /(لله در|سبحان|يا ل|فيا ل|يا لك|فيا لك|يا للهول|ما اكفره|ما اقبح|ما افقر|ما اطيب|ما ابعد|ما ارق|ما اكثر|ما اجمل|ما اصعب|ما اروع|اكرم ب|اعظم ب|اخبث ب|اسمع ب|احبب ب|كيف تكفرون)/.test(n);
}

export function analyzeTaajjub(rawText: string): SimpleSixthResult {
  const { cleanedText: cleaned, removedWrappers } = cleanExamQuestion(rawText);
  const tokensRaw = splitTokens(cleaned);
  const tokens = tokensRaw.map(normWord);
  const n = normText(cleaned);

  // 1. تعجب سماعي: للهِ درُّ... / سبحانَ... / الاستغاثة (يا لَـ) / الاستفهام المجازي
  if (n.includes('لله در') || n.startsWith('لله شقو')) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taajjub',
      roleKey: 'taajjub_samai_lillah',
      typeLabel: 'تعجب سماعي (بالجملة الاسمية)',
      targetItem: tokensRaw.slice(0, 2).join(' '),
      ministerialReason: 'تعجب سماعي بصيغة الجملة الاسمية (للهِ درُّ...)، وإذا جاءت بعدها «مِن + نكرة» فهي تمييز مجرور لفظاً منصوب محلاً',
      overlappingStyles: [],
      confidence: 'high',
    };
  }
  if (tokens.some((t) => t.startsWith('سبحان'))) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taajjub',
      roleKey: 'taajjub_samai_subhan',
      typeLabel: 'تعجب سماعي (بالمفعول المطلق)',
      targetItem: tokensRaw.find((t) => normWord(t).startsWith('سبحان')) || 'سبحان',
      ministerialReason: 'تعجب سماعي بصيغة المصدر المفعول المطلق (سبحانَ) لفعل محذوف وجوباً تقديره أُسبّحُ',
      overlappingStyles: [],
      confidence: 'high',
    };
  }
  if (/(^|\s)(يا|فيا)\s+ل/.test(n)) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taajjub',
      roleKey: 'taajjub_samai_istighatha',
      typeLabel: 'تعجب سماعي (بصيغة الاستغاثة)',
      targetItem: tokensRaw.slice(0, 2).join(' '),
      ministerialReason: 'تعجب سماعي بالاستغاثة (يا + لام مفتوحة + المتعجب منه)، والنداء هنا مجازي خرج للتعجب',
      overlappingStyles: ['نداء'],
      confidence: 'high',
    };
  }
  if (/(كيف تكفرون|افبنعمه|ما للطبيب|ما لكم الا|ما لنا الا)/.test(n)) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taajjub',
      roleKey: 'taajjub_samai_istifham',
      typeLabel: 'تعجب سماعي (بالاستفهام المجازي)',
      targetItem: tokensRaw.slice(0, 2).join(' '),
      ministerialReason: 'تعجب سماعي خرج إليه الاستفهام المجازي',
      overlappingStyles: ['استفهام'],
      confidence: 'high',
    };
  }

  // 2. موانع التعجب مطلقاً (جامد / غير قابل للتفاوت)
  const bareFirst = tokens[0] || '';
  if (JAMID_VERBS.has(bareFirst) || NON_GRADABLE.has(bareFirst)) {
    const why = JAMID_VERBS.has(bareFirst) ? 'فعل جامد لا يُتصرّف' : 'فعل غير قابل للتفاوت أو التفاضل';
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taajjub',
      roleKey: 'taajjub_forbidden',
      typeLabel: 'يمتنع التعجب منه مطلقاً',
      targetItem: tokensRaw[0],
      ministerialReason: `لا يُتعجّب من الفعل (${tokensRaw[0]}) لا مباشرةً ولا بالواسطة لأنه ${why}`,
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // 3. قياسي غير مباشر (مصدر مؤول فقط للمنفي «ألّا» أو المبني للمجهول)
  if (/^ما\s+ا\S+\s+الا\s+/.test(n) || n.includes('الا يرد') || n.includes('الا يظهر')) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taajjub',
      roleKey: 'taajjub_indirect_muawwal',
      typeLabel: 'تعجب قياسي غير مباشر (مصدر مؤول فقط)',
      targetItem: tokensRaw.slice(0, 4).join(' '),
      ministerialReason: 'صيغ بفعل مساعد + مصدر مؤول (أنْ + لا + مضارع) لأن الفعل الأصلي منفي، ولا يجوز المصدر الصريح',
      overlappingStyles: ['نفي'],
      confidence: 'high',
    };
  }

  // 4. قياسي مباشر: أفعلْ به (صيغة فعلية)
  if (/^(ف)?ا\S{3,}\s+ب/.test(n) && !n.startsWith('ما ')) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taajjub',
      roleKey: 'taajjub_qiyasi_afal_bihi',
      typeLabel: 'تعجب قياسي مباشر (صيغة أفْعِلْ بِهِ)',
      targetItem: tokensRaw.slice(0, 2).join(' '),
      ministerialReason: 'فعل ماضٍ جاء على صورة الأمر؛ والباء زائدة لازمة، والمتعجب منه فاعل مجرور لفظاً مرفوع محلاً',
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // 5. قياسي مباشر: ما أفعلَهُ (صيغة اسمية)
  if (/^ما\s+(كان\s+)?ا\S+/.test(n)) {
    const isIndirectNoun = /(كون|احمرار|اخضرار|استعذاب|اعطاء|اتقاء)/.test(n);
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taajjub',
      roleKey: isIndirectNoun ? 'taajjub_indirect_sarih' : 'taajjub_qiyasi_ma_afala',
      typeLabel: isIndirectNoun
        ? 'تعجب قياسي غير مباشر (فعل مساعد + مصدر صريح)'
        : 'تعجب قياسي مباشر (صيغة ما أَفْعَلَهُ)',
      targetItem: tokensRaw.slice(0, 3).join(' '),
      ministerialReason: isIndirectNoun
        ? 'صيغ بطريقة غير مباشرة (فعل مساعد + مصدر صريح أو مؤول) لأن الفعل ناقص أو غير ثلاثي أو وصفه على أفعل/فعلاء'
        : '«ما» نكرة تامة مبنية في محل رفع مبتدأ، والفعل ماضٍ للتعجب، والمتعجب منه مفعول به منصوب',
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  return {
    cleanedText: cleaned,
    removedWrappers,
    styleType: 'taajjub',
    roleKey: 'taajjub_unknown',
    typeLabel: 'أسلوب التعجب',
    targetItem: tokensRaw[0] || '',
    ministerialReason: 'لم يُرصد تركيب تعجب قياسي أو سماعي واضح.',
    overlappingStyles: [],
    confidence: 'medium',
  };
}
