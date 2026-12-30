/**
 * ARRAB Phase 8.2 — Iraqi Sixth Scientific Ministerial Nafi Engine (أسلوب النفي).
 *
 * Strictly general, rule-based, offline, zero network calls, zero imports from benchmark/.
 * Covers all official 2026 Iraqi Sixth Scientific Nafi rules:
 *  - Explicit (صريح/ظاهر): غير، ليس، لاتَ، لم، لمّا، لن، لام الجحود، ما، إنْ، لا (8 أنواع)
 *  - Implicit (ضمني/غير صريح): الاستفهام المجازي، الشرط غير الجازم (لو / لولا / لوما)
 */

import type { MinimalPairHint, SixthStyleType } from '../../../types/arrab';
import { cleanExamQuestion } from './questionCleaner';

export interface NafiAnalysisResult {
  cleanedText: string;
  removedWrappers: string[];
  styleType: SixthStyleType;
  nafiKind: 'explicit' | 'implicit' | 'non_nafi';
  subStyle: string;
  typeLabel: string;
  targetTool: string;
  governedPair?: {
    firstLabel: string;
    firstValue: string;
    secondLabel: string;
    secondValue: string;
  };
  morphEffect: string;
  semanticEffect: string;
  dualCase?: string;
  ministerialReason: string;
  validAlternatives: string[];
  minimalPairHint?: MinimalPairHint;
  overlappingStyles: string[];
  confidence: 'high' | 'medium';
}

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

const TIME_WORDS = new Set([
  'حين', 'وقت', 'ساعه', 'اوان', 'زمان', 'عصر', 'موسم', 'يوم', 'ليله', 'صباح', 'مساء',
]);

const KNOWN_PREPOSITIONS = new Set([
  'من', 'الي', 'عن', 'علي', 'في', 'حتي', 'مع', 'عند', 'لدن', 'فوق', 'تحت', 'بين', 'امام', 'خلف', 'دون', 'بعد', 'قبل',
]);

const PRONOUNS = new Set([
  'انا', 'نحن', 'انت', 'انتما', 'انتم', 'انتن', 'هو', 'هي', 'هما', 'هم', 'هن',
]);

const DEMONSTRATIVES = new Set([
  'هذا', 'هذه', 'هذان', 'هاتان', 'هؤلاء', 'ذلك', 'تلك', 'اولئك',
]);

const RELATIVES = new Set([
  'الذي', 'التي', 'اللذان', 'اللتان', 'الذين', 'اللائي', 'اللاتي',
]);

const KANA_PAST_NEG = [
  'ما كان', 'ما كنت', 'ما كنا', 'ما كانت', 'ما كانوا',
  'لم يكن', 'لم تكن', 'لم اكن', 'لم نكن', 'لم يكونوا',
];

const PAST_VERBS_COMMON = new Set([
  'جاء', 'اتي', 'دنا', 'ذهب', 'خرج', 'دخل', 'رجع', 'عاد', 'قال', 'راي', 'سمع',
  'كتمت', 'اعتذروا', 'طلب', 'طلبت', 'انصرف', 'انصرفت', 'صدق', 'صلي', 'شلت',
  'نامت', 'بوركت', 'بارك', 'خاب', 'جعل', 'ساء', 'ساءني', 'كفر', 'اتخذ', 'اغني',
  'ذل', 'خضعت', 'عرف', 'عرفت', 'غفلت', 'اردنا', 'اعيا', 'زعمت', 'كنت', 'درجت',
  'ذممت', 'اتيت', 'حضر', 'وصل', 'كتب', 'قرا', 'فاز', 'نجح', 'مات', 'عاش', 'كان',
  'نال', 'خفضت', 'غدا',
]);

function isLikelyPrepositionalPhrase(normTok: string): boolean {
  if (KNOWN_PREPOSITIONS.has(normTok)) return true;
  if (/^(لي|لك|لكم|لكن|لنا|له|لها|لهم|لهن|بي|بك|بكم|بنا|به|بها|بهم|فيك|فيه|فيها|فيهم|فينا|منا|منك|منه|منها|منهم|عليك|عليه|عليها|عليهم|عني|عنك|عنه|عنها|معك|معه|عندك|عنده|عندكم|لدي|لديك)$/.test(normTok)) {
    return true;
  }
  // Attached preposition لـ + definite/noun (e.g. للظالمين، لأحد، لحوادث)
  if (/^لل\S{2,}$/.test(normTok) || /^(لاحد|لحوادث|لغير|لبني|لاهل|لكل)$/.test(normTok)) {
    return true;
  }
  return false;
}

function isLikelyDefinite(normTok: string): boolean {
  if (normTok.startsWith('ال') && normTok.length > 3) return true;
  if (PRONOUNS.has(normTok) || DEMONSTRATIVES.has(normTok) || RELATIVES.has(normTok)) return true;
  // Attached possessive pronoun on a noun (not a common verb)
  if (!PAST_VERBS_COMMON.has(normTok) && normTok.length >= 4 && /(ه|ها|هم|هن|ك|كم|نا|ي)$/.test(normTok)) {
    if (/^(هجر|خير|شر|مال|قلب|اهل|قوم|نفس|وجه|يد|عين|دار|شمل|ليل|نهار|قول|عمل|علم)/.test(normTok)) {
      return true;
    }
  }
  return false;
}

function isLikelyPresentVerb(normTok: string): boolean {
  if (normTok.length < 3) return false;
  if (PAST_VERBS_COMMON.has(normTok)) return false;
  if (/^(ال|ب|ل)/.test(normTok) && normTok.startsWith('ال')) return false;
  return /^[يتنا]/.test(normTok) && !PRONOUNS.has(normTok) && !DEMONSTRATIVES.has(normTok) && !TIME_WORDS.has(normTok);
}

function isLikelyPastVerb(normTok: string, rawTok?: string): boolean {
  if (PAST_VERBS_COMMON.has(normTok)) return true;
  // Do NOT treat a bare trailing fatha (َ) as a past verb — nouns like رَيْبَ / جِدَالَ / لِلظَّالِمِينَ end in fatha!
  if (rawTok && /(تْ|تُ|تَ|تِ)$/.test(rawTok) && !rawTok.startsWith('ال') && !rawTok.startsWith('لِ')) return true;
  if (normTok.length >= 4 && /(ت|وا)$/.test(normTok) && !normTok.startsWith('ال') && !normTok.startsWith('لل') && !normTok.endsWith('ات')) {
    return true;
  }
  return false;
}

function detectOverlappingStyles(rawText: string, nText: string): string[] {
  const styles: string[] = [];
  if (/(^|\s)(اولم|افلم|افلا|اولا|اليس|اوليس|اما|الا|هل|كيف|متي|اني|اين|ايان|فما|وما|ماذا|لماذا)(\s|$)/.test(nText) || rawText.includes('؟')) {
    styles.push('استفهام');
  }
  if (/(^|\s)(انما|لا جرم|ب\S+|من\s|ل\S+|والله|تالله)(\s|$)/.test(nText)) {
    if (/(والله|تالله|لئن|انما)/.test(nText)) styles.push('توكيد');
  }
  if (/(^|\s)(لو|لولا|لوما|اذا|ان\s)(\s|$)/.test(nText)) {
    styles.push('شرط');
  }
  return Array.from(new Set(styles));
}

/**
 * Lightweight cue detector used by UI auto-mode to pick between Istifham & Nafi.
 */
export function hasNafiCue(rawText: string): boolean {
  const nt = normText(rawText);
  if (!nt) return false;
  if (/(^|\s)(?:او|اف|ا|و|ف)?(ليس|ليست|لست|لستما|لستم|لسنا|ليسوا|ليسا|لات|لم|لما|لن|غير|بلا|الا|لئلا|لولا|لوما)(\s|$)/.test(nt)) {
    return true;
  }
  if (/(^|\s)(لا|ما|ان|لو)(\s|$)/.test(nt)) return true;
  if (KANA_PAST_NEG.some((k) => nt.includes(k))) return true;
  return false;
}

/**
 * Main Phase 8.2 Nafi analysis entry point.
 */
export function analyzeNafi(rawText: string): NafiAnalysisResult {
  const { cleanedText, removedWrappers } = cleanExamQuestion(rawText);
  const tokens = splitTokens(cleanedText);
  const nTokens = tokens.map(normWord);
  const nt = normText(cleanedText);
  const overlappingStyles = detectOverlappingStyles(cleanedText, nt).filter((s) => s !== 'نفي');

  // ── 1. لَامُ الجُحُود vs لَام التوكيد المزحلقة / الموطئة للقسم ──
  const hasKanaNeg = KANA_PAST_NEG.some((k) => nt.includes(k));
  const hasLamJuhudToken = tokens.some((tok, idx) => {
    const nw = nTokens[idx];
    return /^ل[يتنا]/.test(nw) && nw.length >= 4 && !['ليس', 'ليست', 'ليسا', 'ليسوا', 'لات', 'لكن', 'لعل'].includes(nw) && !isLikelyPrepositionalPhrase(nw) && !/^لئ[نل]/.test(nw) && (idx > 0 && hasKanaNeg);
  });

  if (nt.includes('لئن') && !hasKanaNeg) {
    return {
      cleanedText,
      removedWrappers,
      styleType: 'tawkid',
      nafiKind: 'non_nafi',
      subStyle: 'lam_muwattiya',
      typeLabel: 'لام موطئة للقسم (ليست لام الجحود)',
      targetTool: 'لَئِنْ',
      morphEffect: 'لام مفتوحة داخلة على (إنْ) الشرطية للتوطئة لقسم محذوف.',
      semanticEffect: 'تمهيد لجواب القسم وليست لتوكيد النفي.',
      ministerialReason: 'اللام هنا موطئة للقسم لأنها لم تُسبق بكون منفي ودخلت على أداة الشرط (إنْ).',
      validAlternatives: [],
      minimalPairHint: {
        twin: 'وَمَا كَانَ اللَّهُ لِيُضِيعَ إِيمَانَكُمْ',
        difference: 'لام الجحود مكسورة وتُسبق بكون منفي (ما كان / لم يكن) وتدخل على مضارع منصوب.',
      },
      overlappingStyles,
      confidence: 'high',
    };
  }

  if (hasKanaNeg && hasLamJuhudToken) {
    const targetTok = tokens.find((tok, idx) => /^ل[يتنا]/.test(nTokens[idx]) && nTokens[idx].length >= 4 && !isLikelyPrepositionalPhrase(nTokens[idx])) || 'لِـ';
    return {
      cleanedText,
      removedWrappers,
      styleType: 'nafi',
      nafiKind: 'explicit',
      subStyle: 'lam_juhud',
      typeLabel: 'لام الجحود (توكيد النفي)',
      targetTool: targetTok,
      governedPair: {
        firstLabel: 'الكون المنفي',
        firstValue: KANA_PAST_NEG.find((k) => nt.includes(k)) || 'ما كان / لم يكن',
        secondLabel: 'خبر كان المحذوف وجوباً',
        secondValue: 'تقديره «مريداً»',
      },
      morphEffect: 'لام مكسورة تفيد توكيد النفي؛ الفعل المضارع بعدها منصوب بـ (أنْ) المضمرة وجوباً.',
      semanticEffect: 'توكيد النفي السابق بالكون المنفي وتقويته.',
      ministerialReason: 'لام الجحود: مكسورة مسبوقة بكون منفي، وخبر كان محذوف وجوباً تقديره (مريداً).',
      validAlternatives: [],
      minimalPairHint: {
        twin: 'إِنَّ اللَّهَ بِالنَّاسِ لَرَءُوفٌ',
        difference: 'لام التوكيد المزحلقة تدخل على خبر (إنّ) المرفوع، بينما لام الجحود تدخل على مضارع بعد كون منفي.',
      },
      overlappingStyles: Array.from(new Set([...overlappingStyles, 'توكيد'])),
      confidence: 'high',
    };
  }

  // Check Lam al-Tawkid al-Muzahlaqa (after إنّ / أنَّ)
  if ((nt.startsWith('ان ') || nt.includes(' ان ')) && tokens.some((tok, idx) => idx > 0 && tok.startsWith('لَ') && !['لَيسَ', 'لَعلَّ', 'لَكِنْ'].includes(tok) && !isLikelyPrepositionalPhrase(nTokens[idx]))) {
    const lamTok = tokens.find((tok, idx) => idx > 0 && tok.startsWith('لَ') && !isLikelyPrepositionalPhrase(nTokens[idx])) || 'لَـ';
    return {
      cleanedText,
      removedWrappers,
      styleType: 'tawkid',
      nafiKind: 'non_nafi',
      subStyle: 'lam_tawkid',
      typeLabel: 'لام التوكيد المزحلقة (ليست لام الجحود)',
      targetTool: lamTok,
      morphEffect: 'لام مفتوحة غير عاملة تدخل على خبر (إنّ) لتوكيد الجملة.',
      semanticEffect: 'توكيد الإثبات (ليست للنفي).',
      ministerialReason: 'لام التوكيد المزحلقة لأنها دخلت في جملة (إنّ) المثبتة ولم تُسبق بكون منفي.',
      validAlternatives: [],
      minimalPairHint: {
        twin: 'لَمْ يَكُنِ اللَّهُ لِيَغْفِرَ لَهُمْ',
        difference: 'لام الجحود مكسورة وتُسبق بكون منفي وتنصب المضارع بأنْ المضمرة وجوباً.',
      },
      overlappingStyles: Array.from(new Set([...overlappingStyles, 'توكيد'])),
      confidence: 'high',
    };
  }

  // ── 2. لاتَ ──
  const lataIdx = nTokens.findIndex((w) => w === 'لات' || w === 'ولات' || w === 'فلات');
  if (lataIdx !== -1) {
    const nextN = nTokens[lataIdx + 1] || '';
    const nextRaw = tokens[lataIdx + 1] || '';
    const isTime = TIME_WORDS.has(nextN);
    const definiteTime = isTime ? `ال${nextN.replace(/ه$/, 'ة')}` : 'الحين';
    return {
      cleanedText,
      removedWrappers,
      styleType: 'nafi',
      nafiKind: 'explicit',
      subStyle: isTime ? 'lata_working' : 'lata_unworked',
      typeLabel: isTime ? 'نفي صريح — لاتَ (عاملة عمل ليس)' : 'لاتَ (فقدت شرط الزمان)',
      targetTool: tokens[lataIdx] || 'لاتَ',
      governedPair: isTime
        ? {
            firstLabel: 'اسمها المحذوف وجوباً',
            firstValue: `${definiteTime}ُ (تقديراً)`,
            secondLabel: 'خبرها المنصوب',
            secondValue: nextRaw || '—',
          }
        : undefined,
      morphEffect: isTime
        ? 'تعمل عمل (ليس): ترفع المبتدأ وتنصب الخبر.'
        : 'يشترط لعمل (لاتَ) أن يكون معمولاها من ألفاظ الزمان وحذف أحدهما.',
      semanticEffect: 'تنفي اتصاف اسمها بخبرها في الزمن الحالي.',
      ministerialReason: isTime
        ? 'لاتَ عاملة عمل ليس لأن معموليها من ألفاظ الزمان وحُذف اسمها وجوباً (يقدّر من لفظ الخبر معرفاً بـ ال).'
        : 'فقدت شرط عملها لأن ما بعدها ليس من ألفاظ الزمان.',
      validAlternatives: isTime ? [`مع ليس: ليست ${definiteTime}ُ ${nextRaw} ...`] : ['لجعلها عاملة: لاتَ حينَ ...'],
      minimalPairHint: {
        twin: 'ليست الساعةُ ساعةَ عتبٍ',
        difference: '«ليس» تعمل بلا قيد أو شرط وتُظهر معموليها، بينما «لاتَ» يُشترط فيها الزمان وحذف أحد المعمولين.',
      },
      overlappingStyles,
      confidence: 'high',
    };
  }

  // ── 3. لَيْسَ (وأخواتها التصريفية) ──
  // Allow attached leading conjunctive / interrogative prefixes (و / ف / أ / أو / أف)
  const stripLaysaPrefix = (w: string) => w.replace(/^(?:او|اف|ا|و|ف)(?=(?:ليس|ليست|لست|لسنا|لستم|لستن|لستما|ليسوا|ليسا)$)/, '');
  const LAYSA_FORMS = ['ليس', 'ليست', 'لست', 'لسنا', 'لستم', 'لستن', 'لستما', 'ليسوا', 'ليسا', 'اليس', 'اوليس', 'افليس'];
  const laysaIdx = nTokens.findIndex((w) => LAYSA_FORMS.includes(w) || LAYSA_FORMS.includes(stripLaysaPrefix(w)));
  if (laysaIdx !== -1) {
    const rawL = tokens[laysaIdx];
    const nL = stripLaysaPrefix(nTokens[laysaIdx]);
    const after = tokens.slice(laysaIdx + 1);
    const nAfter = nTokens.slice(laysaIdx + 1);
    const hasAttachedSubj = ['لست', 'لسنا', 'لستم', 'لستن', 'لستما', 'ليسوا', 'ليسا'].includes(nL);
    const baTok = after.find((tok, i) => tok.startsWith('ب') && nAfter[i].length >= 3 && !['بين', 'بعد', 'بعض'].includes(nAfter[i]));
    const minIdx = nAfter.indexOf('من');
    const minTok = minIdx !== -1 ? `${after[minIdx]} ${after[minIdx + 1] || ''}`.trim() : undefined;

    let firstVal = hasAttachedSubj ? 'الضمير المتصل' : 'ضمير مستتر (هو/هي)';
    let secondVal = after.join(' ') || '—';
    let dualCase: string | undefined;

    if (!hasAttachedSubj && nAfter.length >= 2) {
      if (isLikelyPrepositionalPhrase(nAfter[0])) {
        secondVal = after[0];
        firstVal = after.slice(1).join(' ');
      } else {
        firstVal = after[0];
        secondVal = after.slice(1).join(' ');
      }
    }
    if (baTok) {
      secondVal = baTok;
      dualCase = 'مجرور لفظاً منصوب محلاً (خبر ليس المؤكد بالباء الزائدة)';
    } else if (minTok && nAfter[minIdx + 1] && !isLikelyDefinite(nAfter[minIdx + 1])) {
      firstVal = minTok;
      dualCase = 'مجرور لفظاً مرفوع محلاً (اسم ليس المؤكد بمِنْ الزائدة)';
    }

    return {
      cleanedText,
      removedWrappers,
      styleType: 'nafi',
      nafiKind: 'explicit',
      subStyle: 'laysa',
      typeLabel: 'نفي صريح — ليس (فعل نفي ناقص جامد)',
      targetTool: rawL,
      governedPair: {
        firstLabel: 'اسم ليس',
        firstValue: firstVal,
        secondLabel: 'خبر ليس',
        secondValue: secondVal,
      },
      morphEffect: 'فعل ماضٍ ناقص جامد يعمل بلا قيد أو شرط: يرفع المبتدأ اسماً له وينصب الخبر.',
      semanticEffect: 'تنفي اتصاف اسمها بخبرها.',
      dualCase,
      ministerialReason: dualCase
        ? 'دخل حرف الجر الزائد للتوكيد على معمول (ليس) فجُرَّ لفظاً وبقي محله الإعرابي.'
        : 'ليس فعل ماضٍ ناقص جامد يعمل بلا قيد أو شرط (حتى لو تقدّم خبره أو انتقض نفيه بـ إلا).',
      validAlternatives: [],
      minimalPairHint: {
        twin: 'ما النصحُ إلا سبيلٌ',
        difference: '«ليس» تبقى عاملة حتى عند تقدم الخبر أو وجود (إلا)، بينما «ما» الحجازية تُهمل.',
      },
      overlappingStyles,
      confidence: 'high',
    };
  }

  // ── 4. غَيْر (اسم نفي vs اسم استثناء) ──
  const ghayrIdx = nTokens.findIndex((w) => ['غير', 'بغير', 'لغير', 'اغير', 'فغير', 'وغير'].includes(w));
  if (ghayrIdx !== -1) {
    const rawG = tokens[ghayrIdx];
    const manfi = tokens[ghayrIdx + 1] || '—';
    const prevN = nTokens[ghayrIdx - 1] || '';
    const hasPrecedingNeg =
      nTokens.slice(0, ghayrIdx).some((w) => ['لا', 'لم', 'لما', 'لن', 'ما', 'ليس', 'ان'].includes(w));
    // If preceded by a prohibition/negation in an exception frame (e.g. لا تناقش غير العقلاء), treat as istithna
    const isException = hasPrecedingNeg && (prevN === 'تناقش' || prevN === 'يحب' || prevN === 'احب' || prevN === 'يعلم' || prevN === 'يحضر' || prevN === 'يرضي' || prevN === 'تقبل' || prevN === 'يقبل' || prevN === 'اريد' || nTokens[ghayrIdx - 1] === 'الا' || (nTokens[ghayrIdx + 1]?.startsWith('ال') && !['المسكونه', 'الذي', 'المبين'].includes(nTokens[ghayrIdx + 1])));

    return {
      cleanedText,
      removedWrappers,
      styleType: 'nafi',
      nafiKind: isException ? 'non_nafi' : 'explicit',
      subStyle: isException ? 'ghayr_exception' : 'ghayr_nafi',
      typeLabel: isException
        ? 'اسم استثناء — غَيْر (بمعنى إلّا)'
        : 'نفي صريح — غَيْر (اسم نفي)',
      targetTool: rawG,
      governedPair: {
        firstLabel: 'إعراب غير',
        firstValue: rawG.startsWith('ب') || rawG.startsWith('ل') ? 'اسم مجرور بحرف الجر وهو مضاف' : 'يُعرب حسب موقعه من الجملة وهو مضاف',
        secondLabel: isException ? 'المستثنى المضاف إليه' : 'منفيّها (مضاف إليه)',
        secondValue: manfi,
      },
      morphEffect: 'اسم معرب يأخذ حركة الإعراب حسب موقعه في الجملة، وما بعده مضاف إليه مجرور دائماً.',
      semanticEffect: isException
        ? 'تدل على الاستثناء (تصلح بمعنى إلّا) لا النفي المحض.'
        : 'تنفي الاسم المضاف إليها (منفيّها).',
      ministerialReason: isException
        ? '«غير» هنا اسم استثناء لأنها بمعنى (إلّا) وسبقت بنهي/نفي يقتضي إخراج ما بعدها من الحكم.'
        : '«غير» اسم يفيد النفي (لا يصح استبداله بـ إلّا)، ويُعرب حسب موقعه وما بعده مضاف إليه وهو منفيّها.',
      validAlternatives: [],
      minimalPairHint: {
        twin: isException ? 'هذه مناقشةٌ غيرُ علميةٍ' : 'لا تناقش غيرَ العقلاء',
        difference: 'إذا صح وضع (إلّا) مكان «غير» فهي للاستثناء، وإذا لم يصح فهي اسم نفي.',
      },
      overlappingStyles,
      confidence: 'high',
    };
  }

  // ── 5. لَمْ (نفي وجزم وقلب — الماضي المنقطع) ──
  const lamIdx = nTokens.findIndex((w) => ['لم', 'ولم', 'فلم', 'اولم', 'افلم', 'الم'].includes(w));
  if (lamIdx !== -1 && !nTokens[lamIdx].startsWith('لمن')) {
    return {
      cleanedText,
      removedWrappers,
      styleType: 'nafi',
      nafiKind: 'explicit',
      subStyle: 'lam',
      typeLabel: 'نفي صريح — لَمْ (جزم وقلب)',
      targetTool: tokens[lamIdx],
      morphEffect: 'حرف نفي وجزم وقلب: يجزم الفعل المضارع.',
      semanticEffect: 'يقلب دلالة المضارع إلى الماضي المنقطع (نفي مؤكد لا يحتاج قسماً).',
      ministerialReason: 'لَمْ حرف نفي وجزم وقلب ينفي الماضي المنقطع نفياً مؤكداً لا يحتاج إلى قسم.',
      validAlternatives: ['المقابل غير المؤكد: والله ما + فعل ماضٍ.'],
      minimalPairHint: {
        twin: 'لَمّا يحضرِ الطالبُ',
        difference: '«لم» تنفي الماضي المنقطع (غير المتوقع)، بينما «لمّا» تنفي الماضي المتصل بالحاضر (متوقع الحصول).',
      },
      overlappingStyles,
      confidence: 'high',
    };
  }

  // ── 6. لَمَّا (نافية جازمة vs حينية شرطية) ──
  const lammaIdx = nTokens.findIndex((w) => ['لما', 'ولما', 'فلما', 'الما'].includes(w));
  if (lammaIdx !== -1 && !nTokens.slice(Math.max(0, lammaIdx - 1), lammaIdx).some((w) => w === 'مصدقا' || w === 'مصدق')) {
    const nextTok = tokens[lammaIdx + 1] || '';
    const nextN = nTokens[lammaIdx + 1] || '';
    const nextIsPresent = isLikelyPresentVerb(nextN);
    const nextIsPast = !nextIsPresent || isLikelyPastVerb(nextN, nextTok);

    if (nextIsPresent) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'lamma_nafi',
        typeLabel: 'نفي صريح — لَمّا (نافية جازمة)',
        targetTool: tokens[lammaIdx],
        morphEffect: 'حرف نفي وجزم وقلب: يجزم الفعل المضارع.',
        semanticEffect: 'يقلب دلالة المضارع إلى الماضي المتصل بالحاضر (الفعل متوقع الحصول).',
        ministerialReason: 'لَمّا النافية الجازمة لأنها دخلت على فعل مضارع، وتفيد استمرار النفي حتى زمن التكلم مع توقع الحصول.',
        validAlternatives: ['إثبات النفي: قد + فعل ماضٍ.'],
        minimalPairHint: {
          twin: 'لَمّا جاءَ الطالبُ أكرمتُه',
          difference: 'إذا دخلت «لمّا» على فعل ماضٍ فهي حينية شرطية غير جازمة (بمعنى حين) وليست نافية.',
        },
        overlappingStyles,
        confidence: 'high',
      };
    }

    if (nextIsPast) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'non_nafi',
        subStyle: 'lamma_hiniya',
        typeLabel: 'لَمّا الحينية الشرطية (ليست نافية)',
        targetTool: tokens[lammaIdx],
        morphEffect: 'أداة شرط غير جازمة (ظرفية حينية بمعنى حين).',
        semanticEffect: 'لا تفيد النفي؛ تدل على الربط الزمني بين فعلين ماضيين.',
        ministerialReason: 'لَمّا حينية شرطية غير جازمة لأنها دخلت على فعل ماضٍ (بمعنى حين).',
        validAlternatives: [],
        minimalPairHint: {
          twin: 'لَمّا يأتِ الربيعُ',
          difference: 'إذا دخلت «لمّا» على فعل مضارع فهي حرف نفي وجزم وقلب.',
        },
        overlappingStyles: Array.from(new Set([...overlappingStyles, 'شرط'])),
        confidence: 'high',
      };
    }
  }

  // ── 7. لَنْ (نفي ونصب — المستقبل) ──
  const lanIdx = nTokens.findIndex((w) => ['لن', 'ولن', 'فلن'].includes(w));
  if (lanIdx !== -1) {
    return {
      cleanedText,
      removedWrappers,
      styleType: 'nafi',
      nafiKind: 'explicit',
      subStyle: 'lan',
      typeLabel: 'نفي صريح — لَنْ (نفي ونصب)',
      targetTool: tokens[lanIdx],
      morphEffect: 'حرف نفي ونصب واستقبال: ينصب الفعل المضارع.',
      semanticEffect: 'تنفي الفعل في الزمن المستقبل نفياً مؤكداً بلا قرينة.',
      ministerialReason: 'لَنْ تنصب المضارع وتنفي المستقبل نفياً مؤكداً بلا قرينة (وتقابل السين وسوف عند الإثبات).',
      validAlternatives: ['إثبات النفي: سـ / سوف + فعل مضارع مرفوع.'],
      minimalPairHint: {
        twin: 'لا أفرّطُ في حقي غداً',
        difference: '«لن» تنفي المستقبل مؤكداً بلا قرينة، بينما «لا» تحتاج قرينة مثل (غداً) ونفيها غير مؤكد.',
      },
      overlappingStyles,
      confidence: 'high',
    };
  }

  // ── 8. ما (النافية العاملة الحجازية / المهملة / غير العاملة / غير النافية) ──
  // Defer past-`ما` when a later `ولا + noun/preposition` makes the sentence a textbook `لا الزائدة للتوكيد` case.
  const hasLaterWaLaZaida = (() => {
    const wlIdx = nTokens.indexOf('ولا');
    if (wlIdx === -1) return false;
    const prevNeg = nTokens.slice(0, wlIdx).some((w) => ['ما', 'لا', 'لم', 'لما', 'لن', 'ليس'].includes(w));
    const afterWlN = nTokens[wlIdx + 1] || '';
    const afterWlRaw = tokens[wlIdx + 1] || '';
    return prevNeg && afterWlN.length > 0 && !isLikelyPastVerb(afterWlN, afterWlRaw) && !isLikelyPresentVerb(afterWlN);
  })();

  const maIdx = nTokens.findIndex((w) => ['ما', 'وما', 'فما', 'اما'].includes(w));
  if (maIdx !== -1 && !cleanedText.includes('؟') && !hasLaterWaLaZaida) {
    const afterN = nTokens.slice(maIdx + 1);
    const afterRaw = tokens.slice(maIdx + 1);
    const nextN = afterN[0] || '';
    const hasIlla = afterN.includes('الا');
    const isHijazi =
      !hasIlla &&
      afterN.length >= 2 &&
      (isLikelyDefinite(nextN) || PRONOUNS.has(nextN) || DEMONSTRATIVES.has(nextN)) &&
      !isLikelyPrepositionalPhrase(nextN) &&
      !isLikelyPastVerb(nextN, afterRaw[0]) &&
      !isLikelyPresentVerb(nextN);

    if (nTokens[maIdx] === 'ما' && nTokens[maIdx + 1] === 'ان') {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'ma_with_in_zaida',
        typeLabel: 'ما النافية غير العاملة + إنْ زائدة للتوكيد',
        targetTool: 'ما إنْ',
        morphEffect: 'ما: نافية غير عاملة؛ إنْ: زائدة للتوكيد لا عمل لها.',
        semanticEffect: 'توكيد نفي الفعل الماضي أو المضارع.',
        ministerialReason: 'وقعت (إنْ) بعد (ما) النافية فكانت زائدة للتوكيد.',
        validAlternatives: [],
        overlappingStyles: Array.from(new Set([...overlappingStyles, 'توكيد'])),
        confidence: 'high',
      };
    }

    if (isLikelyPastVerb(nextN, afterRaw[0]) && !isHijazi) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'ma_past',
        typeLabel: 'ما نافية غير عاملة (داخلة على الماضي)',
        targetTool: tokens[maIdx],
        morphEffect: 'لا عمل لها إعرابياً؛ تدخل على الفعل الماضي.',
        semanticEffect: 'تنفي الزمن الماضي نفياً غير مؤكد (تُؤكَّد بالقسم: والله ما).',
        ministerialReason: 'ما نافية غير عاملة لدخولها على الفعل الماضي، ونفيها غير مؤكد يحتاج إلى قسم.',
        validAlternatives: ['توكيدها: والله ما ... أو استبدالها بـ (لم + مضارع).'],
        overlappingStyles,
        confidence: 'high',
      };
    }

    if (isLikelyPresentVerb(nextN) && !isHijazi) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'ma_present',
        typeLabel: 'ما نافية غير عاملة (داخلة على المضارع)',
        targetTool: tokens[maIdx],
        morphEffect: 'لا عمل لها إعرابياً؛ يبقى المضارع مرفوعاً.',
        semanticEffect: 'تنفي الزمن الحاضر (الحال) بلا قرينة (ولا يُستعمل معها «الآن»).',
        ministerialReason: 'ما نافية غير عاملة لدخولها على المضارع وتنفي الحال بلا قرينة.',
        validAlternatives: [],
        overlappingStyles,
        confidence: 'high',
      };
    }

    if (isLikelyPrepositionalPhrase(nextN)) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'ma_muhmala_order',
        typeLabel: 'ما نافية مهملة (لتقدّم الخبر)',
        targetTool: tokens[maIdx],
        morphEffect: 'لا عمل لها: شبه الجملة خبر مقدم وما بعدها مبتدأ مؤخر مرفوع (أو مجرور لفظاً بمِن الزائدة).',
        semanticEffect: 'تفيد النفي مع فقدان العمل النحوي.',
        ministerialReason: 'أُهملت (ما) لتقدّم الخبر (شبه الجملة) على اسمها.',
        validAlternatives: [],
        minimalPairHint: {
          twin: 'ما هذا بشراً',
          difference: '«ما» الحجازية تعمل عمل (ليس) إذا تقدّم اسمها ولم ينتقض نفيها بـ (إلا).',
        },
        overlappingStyles,
        confidence: 'high',
      };
    }

    if (hasIlla) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'ma_muhmala_illa',
        typeLabel: 'ما نافية مهملة (لانتقاض النفي بـ إلا)',
        targetTool: tokens[maIdx],
        morphEffect: 'لا عمل لها: يعرب ما بعدها مبتدأ وخبراً مرفوعين.',
        semanticEffect: 'تفيد النفي المنتقض بـ (إلا) لإثبات الحكم لما بعدها (القصر).',
        ministerialReason: 'أُهملت (ما) لانتقاض نفيها بـ (إلا).',
        validAlternatives: [],
        minimalPairHint: {
          twin: 'ما محمدٌ بشراً',
          difference: 'بوجود (إلا) تُهمل (ما) ويرتفع الخبر؛ وبدونها تعمل عمل (ليس) فينتصب الخبر.',
        },
        overlappingStyles,
        confidence: 'high',
      };
    }

    if (isHijazi) {
      const baTok = afterRaw.find((tok, i) => tok.startsWith('ب') && afterN[i].length >= 3);
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'ma_hijazi',
        typeLabel: 'ما حجازية نافية (عاملة عمل ليس)',
        targetTool: tokens[maIdx],
        governedPair: {
          firstLabel: 'اسم ما',
          firstValue: afterRaw[0] || '—',
          secondLabel: 'خبر ما',
          secondValue: baTok || afterRaw.slice(1).join(' ') || '—',
        },
        morphEffect: 'تعمل عمل (ليس): ترفع المبتدأ اسماً لها وتنصب الخبر.',
        semanticEffect: 'تنفي اتصاف اسمها بخبرها.',
        dualCase: baTok ? 'مجرور لفظاً منصوب محلاً (خبر ما المؤكد بالباء الزائدة)' : undefined,
        ministerialReason: 'ما حجازية عاملة عمل ليس لتقدّم اسمها على خبرها وعدم انتقاض نفيها بـ (إلا).',
        validAlternatives: [],
        minimalPairHint: {
          twin: 'ما محمدٌ إلا رسولٌ',
          difference: 'لو انتقض نفيها بـ (إلا) أو تقدم خبرها لأصبحت مهملة.',
        },
        overlappingStyles,
        confidence: 'high',
      };
    }
  }

  // ── 9. إنْ النافية / الشرطية ──
  const inIdx = nTokens.findIndex((w) => ['ان', 'وان', 'فان'].includes(w));
  if (inIdx !== -1 && (tokens[inIdx].includes('ِ') || nTokens[inIdx + 1] === 'الا' || nTokens.includes('الا') || nTokens[inIdx + 1] === 'عليك' || nTokens[inIdx + 1] === 'عندكم' || nTokens[inIdx + 1] === 'انت' || nTokens[inIdx + 1] === 'هي' || nTokens[inIdx + 1] === 'اريد' || nTokens[inIdx + 1] === 'اتبع' || nTokens[inIdx + 1] === 'ادري' || nTokens[inIdx + 1] === 'اردنا')) {
    const afterN = nTokens.slice(inIdx + 1);
    const hasIlla = afterN.includes('الا');
    if (isLikelyPrepositionalPhrase(afterN[0] || '') || hasIlla) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'in_muhmala',
        typeLabel: 'إنْ نافية مهملة',
        targetTool: tokens[inIdx],
        morphEffect: 'لا عمل لها إعرابياً.',
        semanticEffect: 'بمعنى (ما) النافية وأُهملت.',
        ministerialReason: isLikelyPrepositionalPhrase(afterN[0] || '')
          ? 'إنْ نافية مهملة لتقدّم الخبر على اسمها.'
          : 'إنْ نافية مهملة لانتقاض نفيها بـ (إلا).',
        validAlternatives: [],
        overlappingStyles,
        confidence: 'high',
      };
    }
    return {
      cleanedText,
      removedWrappers,
      styleType: 'nafi',
      nafiKind: 'explicit',
      subStyle: 'in_non_working',
      typeLabel: 'إنْ نافية غير عاملة',
      targetTool: tokens[inIdx],
      morphEffect: 'لا عمل لها لدخولها على الفعل.',
      semanticEffect: 'تنفي الجملة بمعنى (ما) النافية.',
      ministerialReason: 'إنْ نافية غير عاملة لدخولها على فعل (بمعنى ما).',
      validAlternatives: [],
      overlappingStyles,
      confidence: 'medium',
    };
  }

  // ── 10. لا (الأنواع الثمانية) ──
  const laIdx = nTokens.findIndex((w) => ['لا', 'ولا', 'فلا', 'الا', 'بلا', 'لئلا'].includes(w));
  if (laIdx !== -1) {
    const rawLa = tokens[laIdx];
    const nLa = nTokens[laIdx];
    const prevN = nTokens[laIdx - 1] || '';
    const nextRaw = tokens[laIdx + 1] || '';
    const nextN = nTokens[laIdx + 1] || '';
    const afterRaw = tokens.slice(laIdx + 1);
    const hasPrecedingNeg = nTokens.slice(0, laIdx).some((w) => ['لا', 'لم', 'لما', 'لن', 'ما', 'ليس', 'غير'].includes(w));

    // (أ) معترضة بين الجار والمجرور / الناصب والمنصوب / الجازم والمجزوم
    if (nLa === 'بلا' || nLa === 'لئلا' || (nLa === 'الا' && (rawLa.startsWith('أ') || rawLa.startsWith('إ')) && !nt.includes('ما ') && !nt.includes('ان ')) || (prevN === 'كي' && nLa === 'لا')) {
      const subLabel =
        nLa === 'بلا'
          ? 'الجار والمجرور'
          : prevN === 'كي' || nLa === 'لئلا' || rawLa.startsWith('أ')
            ? 'الناصب والمنصوب'
            : 'الجازم والمجزوم';
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'la_muatarida',
        typeLabel: `لا نافية غير عاملة معترضة (بين ${subLabel})`,
        targetTool: rawLa,
        morphEffect: 'لا تؤثر إعرابياً فيما بعدها (تتوسط المتلازمين).',
        semanticEffect: 'تفيد النفي في التركيب الاعتراضي.',
        ministerialReason: `لا معترضة غير عاملة لأنها توسطت بين ${subLabel}.`,
        validAlternatives: [],
        minimalPairHint: {
          twin: 'ما قلتُ سوءاً ولا كذباً',
          difference: 'لا الزائدة للتوكيد تُسبق بنفي/نهي وتقترن بالواو قبل مفرد أو شبه جملة.',
        },
        overlappingStyles,
        confidence: 'high',
      };
    }

    // (ب) داخلة على مصدر منصوب للدعاء (مفعول مطلق)
    const isDuaMasdar = /^(رعيا|سقيا|بعدا|مرحبا|اهلا|حبذا|سحقا|هنيئا|تعسا|تبا|ويلا|جدعا|حزنا|عجبا)$/.test(nextN);
    if (isDuaMasdar) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'la_masdar_dua',
        typeLabel: 'لا نافية غير عاملة (داخلة على مصدر منصوب للدعاء)',
        targetTool: rawLa,
        morphEffect: 'غير عاملة؛ المصدر بعدها مفعول مطلق منصوب لفعل محذوف.',
        semanticEffect: 'تفيد الدعاء بالخير أو الشر.',
        ministerialReason: 'دخلت (لا) على مصدر منصوب منوّن يفيد الدعاء، ويعرب المصدر مفعولاً مطلقاً.',
        validAlternatives: [],
        overlappingStyles,
        confidence: 'high',
      };
    }

    // (ج) زائدة للتوكيد (نفي/نهي + واو + مفرد/شبه جملة)
    if (nLa === 'ولا' && hasPrecedingNeg && !isLikelyPastVerb(nextN, nextRaw) && !isLikelyPresentVerb(nextN)) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'la_zaida',
        typeLabel: 'لا زائدة للتوكيد',
        targetTool: rawLa,
        morphEffect: 'لا عمل لها إعرابياً؛ تتكرر لتوكيد النفي.',
        semanticEffect: 'توكيد النفي أو النهي السابق.',
        ministerialReason: 'لا زائدة للتوكيد لتوفر الشروط الثلاثة: سُبقت بنفي/نهي، واقترنت بالواو، وتلاها مفرد أو شبه جملة.',
        validAlternatives: [],
        minimalPairHint: {
          twin: 'أريدُ الصدقَ لا الكذبَ',
          difference: 'لا العاطفة تُسبق بكلام مثبت أو أمر، ولا تقترن بالواو.',
        },
        overlappingStyles: Array.from(new Set([...overlappingStyles, 'توكيد'])),
        confidence: 'high',
      };
    }

    // (د) عاطفة (مثبت/أمر + بلا واو + مفرد/شبه جملة، خاصة بعد كلمة اسمية أو أمر)
    if (nLa === 'لا' && laIdx > 0 && !hasPrecedingNeg && !isLikelyPastVerb(nextN, nextRaw) && !isLikelyPresentVerb(nextN) && (isLikelyDefinite(nextN) || nextRaw.startsWith('ب') || prevN.endsWith('ا') || isLikelyDefinite(prevN) || /^(اريد|اختر|اقرا|قل|احب|خطيبا|مشرطا|كارها)/.test(prevN))) {
      // Guard against معترضة بين مبتدأ وخبر / صفة وموصوف / حال وصاحبها when repeated with ولا
      const hasRepeatedWaLa = nTokens.slice(laIdx + 1).includes('ولا');
      if (hasRepeatedWaLa) {
        return {
          cleanedText,
          removedWrappers,
          styleType: 'nafi',
          nafiKind: 'explicit',
          subStyle: 'la_muatarida',
          typeLabel: 'لا نافية غير عاملة معترضة (بين متلازمين)',
          targetTool: rawLa,
          morphEffect: 'غير عاملة؛ تتوسط بين المبتدأ والخبر أو الصفة والموصوف أو الحال وصاحبها.',
          semanticEffect: 'نفي الوصفين معاً بتكرارها مع الواو.',
          ministerialReason: 'لا معترضة غير عاملة وقعت بين متلازمين وتكررت بـ (ولا) الزائدة للتوكيد.',
          validAlternatives: [],
          minimalPairHint: {
            twin: 'احبُّ الصدقَ لا الكذبَ',
            difference: 'لا العاطفة لا تتكرر بالواو وتثبت الحكم لما قبلها وتنفيه عما بعدها.',
          },
          overlappingStyles,
          confidence: 'high',
        };
      }
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'la_atifa',
        typeLabel: 'لا عاطفة',
        targetTool: rawLa,
        morphEffect: 'حرف عطف يتبع ما بعده لما قبله في الإعراب.',
        semanticEffect: 'تثبت الحكم لما قبلها وتنفيه عما بعدها.',
        ministerialReason: 'لا عاطفة لأنها سُبقت بمثبت أو أمر، ولم تقترن بالواو، وتلاها مفرد أو شبه جملة.',
        validAlternatives: [],
        minimalPairHint: {
          twin: 'ما قلتُ الصدقَ ولا الكذبَ',
          difference: 'لا الزائدة للتوكيد تُسبق بنفي/نهي وتقترن بالواو.',
        },
        overlappingStyles,
        confidence: 'high',
      };
    }

    // (هـ) ناهية جازمة
    if (nLa === 'لا' && /^ت/.test(nextN) && (nextRaw.includes('ْ') || nextRaw.includes('نّ') || /وا$/.test(nextN) || /ي$/.test(nextN) || nextN.startsWith('تظلم') || nextN.startsWith('تنكر') || nextN.startsWith('تخف') || nextN.startsWith('تكذب') || nextN.startsWith('تقل'))) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'non_nafi',
        subStyle: 'la_nahiya',
        typeLabel: 'لا الناهية الجازمة (طلب — ليست نافية)',
        targetTool: rawLa,
        morphEffect: 'تجزم الفعل المضارع بعدها.',
        semanticEffect: 'تفيد النهي والطلب (الكف عن الفعل) وليست نفياً خبرياً.',
        ministerialReason: 'لا الناهية الجازمة: تفيد طلب الكفّ عن الفعل وتجزم المضارع.',
        validAlternatives: [],
        overlappingStyles: ['نهي'],
        confidence: 'high',
      };
    }

    // (و) غير عاملة داخلة على الفعل المضارع
    if (isLikelyPresentVerb(nextN)) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'la_present',
        typeLabel: 'لا نافية غير عاملة (داخلة على المضارع)',
        targetTool: rawLa,
        morphEffect: 'لا عمل لها إعرابياً؛ يبقى المضارع مرفوعاً.',
        semanticEffect: 'تنفي الزمن الحاضر والمستقبل معاً إلا بوجود قرينة.',
        ministerialReason: 'لا نافية غير عاملة لدخولها على الفعل المضارع.',
        validAlternatives: [],
        overlappingStyles,
        confidence: 'high',
      };
    }

    // (ز) غير عاملة داخلة على الفعل الماضي (نفي ماضٍ vs دعاء)
    if (isLikelyPastVerb(nextN, nextRaw)) {
      const isRepeatedOrNeg = hasPrecedingNeg || nTokens.slice(laIdx + 1).includes('ولا') || nTokens.includes('الا');
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: isRepeatedOrNeg ? 'la_past' : 'la_past_dua',
        typeLabel: isRepeatedOrNeg
          ? 'لا نافية غير عاملة (لنفي الماضي)'
          : 'لا نافية غير عاملة (تفيد الدعاء)',
        targetTool: rawLa,
        morphEffect: 'لا عمل لها إعرابياً؛ الفعل الماضي مبني.',
        semanticEffect: isRepeatedOrNeg
          ? 'تنفي الزمن الماضي (لأنها تكررت أو سُبقت بنفي أو وردت إلا في سياقها).'
          : 'تفيد الدعاء بالخير أو الشر (لأنها غير مكررة وبلا نفي سابق ولا إلا).',
        ministerialReason: isRepeatedOrNeg
          ? 'لا داخلة على الماضي وأفادت نفي الماضي لتكرارها/سبقها بنفي/وجود إلا.'
          : 'لا داخلة على الماضي وأفادت الدعاء لأنها لم تتكرر ولم تُسبق بنفي ولم ترد (إلا).',
        validAlternatives: [],
        overlappingStyles,
        confidence: 'high',
      };
    }

    // (ح) نافية للجنس (عاملة عمل إنّ) vs مهملة (لدخولها على معرفة)
    if (isLikelyDefinite(nextN)) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'nafi',
        nafiKind: 'explicit',
        subStyle: 'la_muhmala',
        typeLabel: 'لا نافية مهملة (لدخولها على معرفة)',
        targetTool: rawLa,
        morphEffect: 'لا عمل لها، وتجب إعادتها، ويعرب ما بعدها مبتدأ مرفوعاً.',
        semanticEffect: 'تفيد النفي مع فقدان العمل بسبب معرفة الاسم.',
        ministerialReason: 'أُهملت (لا) لدخولها على اسم معرفة (ويجب تكرارها).',
        validAlternatives: [],
        minimalPairHint: {
          twin: 'لا ريبَ فيه',
          difference: 'لا النافية للجنس تعمل عمل (إنّ) فقط إذا كان اسمها نكرة متصلاً بها.',
        },
        overlappingStyles,
        confidence: 'high',
      };
    }

    // La Nafiya lil-Jins: distinguish مفرد (مبني) vs مضاف / شبيه بالمضاف (معرب منصوب)
    const isShabih = nextRaw.includes('ً') || nextRaw.includes('اً') || (nextN.endsWith('ين') && ['علي', 'في', 'عن', 'من', 'الي', 'ب'].some((p) => (nTokens[laIdx + 2] || '') === p));
    const afterNextN = nTokens[laIdx + 2] || '';
    const isMudaf = !isShabih && afterNextN && !isLikelyPrepositionalPhrase(afterNextN) && !['ولا', 'لا', 'موجود', 'باق', 'نافع', 'دائم'].includes(afterNextN) && (afterRaw.length >= 2 && nextN.length >= 2 && !afterRaw[1].startsWith('في') && !afterRaw[1].startsWith('من') && !afterRaw[1].startsWith('ل'));
    const isSoundFem = nextN.endsWith('ات') && nextRaw.includes('ِ');

    return {
      cleanedText,
      removedWrappers,
      styleType: 'nafi',
      nafiKind: 'explicit',
      subStyle: isShabih ? 'la_jins_shabih' : isMudaf ? 'la_jins_mudaf' : 'la_jins_mufrad',
      typeLabel: isShabih
        ? 'لا نافية للجنس (شبيه بالمضاف — معرب منصوب)'
        : isMudaf
          ? 'لا نافية للجنس (مضاف — معرب منصوب)'
          : 'لا نافية للجنس (مفرد — مبني)',
      targetTool: rawLa,
      governedPair: {
        firstLabel: 'اسم لا النافية للجنس',
        firstValue: isShabih
          ? `${nextRaw} (منصوب منوّن — شبيه بالمضاف)`
          : isMudaf
            ? `${nextRaw} ${afterRaw[1] || ''} (معرب منصوب — مضاف)`
            : isSoundFem
              ? `${nextRaw} (مبني على الكسر في محل نصب)`
              : `${nextRaw} (مبني على الفتح في محل نصب)`,
        secondLabel: 'خبر لا النافية للجنس',
        secondValue: afterRaw.slice(isMudaf ? 2 : 1).join(' ') || 'محذوف جوازاً تقديره «موجود»',
      },
      morphEffect:
        isShabih || isMudaf
          ? 'تعمل عمل (إنّ): اسمها معرب منصوب، وخبرها مرفوع.'
          : isSoundFem
            ? 'تعمل عمل (إنّ): اسمها جمع مؤنث سالم مبني على الكسر في محل نصب.'
            : 'تعمل عمل (إنّ): اسمها مفرد مبني على الفتح في محل نصب، ويكثر حذف خبرها جوازاً (موجود).',
      semanticEffect: 'تنفي جنس اسمها عن خبرها نفياً قاطعاً مستغرقاً (أبلغ من غيرها).',
      ministerialReason: isShabih
        ? 'اسم لا النافية للجنس شبيه بالمضاف (منوّن أو متعلق بشبه جملة) فيكون معرباً منصوباً.'
        : isMudaf
          ? 'اسم لا النافية للجنس مضاف (أضيف إلى نكرة) فيكون معرباً منصوباً.'
          : 'اسم لا النافية للجنس مفرد (لا مضاف ولا شبيه بالمضاف) فيكون مبنياً على ما يُنصب به في محل نصب، والخبر محذوف جوازاً تقديره (موجود).',
      validAlternatives: [],
      minimalPairHint: {
        twin: isShabih ? 'لا متعاونينَ فاشلون' : 'لا الخيرُ مكتملٌ ولا الشرُ',
        difference: isShabih
          ? 'المفرد يُبنى على ما ينصب به (غير منوّن)، بينما الشبيه بالمضاف يُعرب منصوباً منوّناً أو متعلقاً بمتبوع.'
          : 'إذا دخلت (لا) على معرفة أُهملت ووجب تكرارها.',
      },
      overlappingStyles,
      confidence: 'high',
    };
  }

  // ── 11. النفي الضمني بأسلوب الشرط غير الجازم (لولا / لوما / لو) ──
  if (nTokens.includes('لولا') || nTokens.includes('لوما') || nTokens.includes('ولولا') || nTokens.includes('ولوما')) {
    const tool = tokens.find((t) => ['لولا', 'لوما', 'ولولا', 'ولوما'].includes(normWord(t))) || 'لولا';
    return {
      cleanedText,
      removedWrappers,
      styleType: 'nafi',
      nafiKind: 'implicit',
      subStyle: 'implicit_lawla',
      typeLabel: 'نفي ضمني — أسلوب الشرط (لولا / لوما)',
      targetTool: tool,
      governedPair: {
        firstLabel: 'الاسم المرفوع بعدها',
        firstValue: tokens[nTokens.findIndex((w) => ['لولا', 'لوما', 'ولولا', 'ولوما'].includes(w)) + 1] || 'مبتدأ مرفوع',
        secondLabel: 'الخبر المحذوف وجوباً',
        secondValue: 'تقديره «موجود»',
      },
      morphEffect: 'حرف امتناع لوجود (شرط غير جازم)؛ خبر المبتدأ بعدها محذوف وجوباً تقديره (موجود).',
      semanticEffect: 'يفيد النفي الضمني (امتنع الجواب لوجود الشرط).',
      ministerialReason: 'نفي ضمني بأسلوب الشرط غير الجازم (لولا/لوما — حرف امتناع لوجود، والخبر محذوف وجوباً تقديره موجود).',
      validAlternatives: [],
      overlappingStyles: ['شرط'],
      confidence: 'high',
    };
  }

  if (nTokens.includes('لو') || nTokens.includes('ولو')) {
    const tool = tokens.find((t) => ['لو', 'ولو'].includes(normWord(t))) || 'لو';
    return {
      cleanedText,
      removedWrappers,
      styleType: 'nafi',
      nafiKind: 'implicit',
      subStyle: 'implicit_law',
      typeLabel: 'نفي ضمني — أسلوب الشرط (لو)',
      targetTool: tool,
      morphEffect: 'حرف امتناع لامتناع (شرط غير جازم).',
      semanticEffect: 'يفيد النفي الضمني (امتنع الجواب لامتناع الشرط).',
      ministerialReason: 'نفي ضمني بأسلوب الشرط غير الجازم (لو — حرف امتناع لامتناع).',
      validAlternatives: [],
      overlappingStyles: ['شرط'],
      confidence: 'high',
    };
  }

  // ── 12. النفي الضمني بأسلوب الاستفهام المجازي ──
  if (/(^|\s)(هل|وهل|فهل|كيف|وكيف|فكيف|متي|ومتي|اني|واني)(\s|$)/.test(nt)) {
    const tool = tokens.find((t) => /^(هل|وهل|فهل|كيف|وكيف|فكيف|متي|ومتي|اني|واني)$/.test(normWord(t))) || tokens[0];
    return {
      cleanedText,
      removedWrappers,
      styleType: 'nafi',
      nafiKind: 'implicit',
      subStyle: 'implicit_istifham',
      typeLabel: 'نفي ضمني — الاستفهام المجازي',
      targetTool: tool,
      morphEffect: 'استفهام مجازي خرج لغرض النفي الضمني (يصح وضع أداة نفي مكان الأداة).',
      semanticEffect: 'لا يُراد به الجواب بل إنكار وقوع المعنى.',
      ministerialReason: 'نفي ضمني بأسلوب الاستفهام المجازي الذي خرج لغرض النفي الضمني.',
      validAlternatives: [],
      overlappingStyles: ['استفهام'],
      confidence: 'medium',
    };
  }

  // Fallback
  return {
    cleanedText,
    removedWrappers,
    styleType: 'nafi',
    nafiKind: 'non_nafi',
    subStyle: 'unknown',
    typeLabel: 'لم يُرصد أسلوب نفي واضح',
    targetTool: tokens[0] || '—',
    morphEffect: 'تحقق من كتابة أداة النفي (ليس، لات، لم، لمّا، لن، ما، إنْ، لا، غير، أو لو/لولا/لوما).',
    semanticEffect: '—',
    ministerialReason: 'لم تتطابق الجملة مع أداة نفي صريح أو ضمني معروفة.',
    validAlternatives: [],
    overlappingStyles,
    confidence: 'medium',
  };
}
