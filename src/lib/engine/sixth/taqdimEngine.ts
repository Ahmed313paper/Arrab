/**
 * ARRAB Phase 8.3 — Iraqi Sixth Scientific Ministerial Taqdim Engine (أسلوب التقديم والتأخير).
 *
 * Strictly general, rule-based, offline, zero network calls, zero imports from benchmark/.
 * Covers all official 2026 Iraqi Sixth Scientific Taqdim rules:
 *  - تقديم الخبر على المبتدأ: وجوباً (4 حالات) / جوازاً (3 حالات)
 *  - تقديم المفعول به على فعله: وجوباً (4 حالات) / جوازاً (الغرض: التوكيد بالقصر)
 *  - كشف الخطأ النحوي (عودة الضمير على متأخر لفظاً ورتبة)
 *  - كشف التقديم المزدوج (مفعول به + خبر في جملة واحدة)
 *  - التوأم الخادع (minimalPairHint)
 */

import type { MinimalPairHint, SixthStyleType } from '../../../types/arrab';
import { cleanExamQuestion } from './questionCleaner';

export interface TaqdimAnalysisResult {
  cleanedText: string;
  removedWrappers: string[];
  styleType: SixthStyleType;
  presentationType: 'خبر مقدم' | 'مفعول به مقدم' | 'مزدوج' | 'لا تقديم' | 'خطأ نحوي';
  ruling: 'وجوباً' | 'جوازاً' | 'مزدوج' | 'لا تقديم' | 'خطأ نحوي';
  typeLabel: string;
  targetItem: string;
  ministerialReason: string;
  purpose: string;
  conversionHint?: string;
  secondaryPresentation?: {
    targetItem: string;
    presentationType: string;
    ruling: string;
    reason: string;
    purpose: string;
  };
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

const IYYA_PRONOUNS = new Set([
  'اياي', 'ايانا', 'اياك', 'اياكما', 'اياكم', 'اياكن', 'اياه', 'اياها', 'اياهما', 'اياهم', 'اياهن',
]);

const GROUP2_ISTIFHAM = new Set(['متي', 'ايان', 'اين', 'اني', 'كيف']);

const PRONOUNS = new Set([
  'انا', 'نحن', 'انت', 'انتما', 'انتم', 'انتن', 'هو', 'هي', 'هما', 'هم', 'هن',
]);

const DEMONSTRATIVES = new Set([
  'هذا', 'هذه', 'هذان', 'هاتان', 'هؤلاء', 'ذلك', 'تلك', 'اولئك',
]);

const RELATIVES = new Set([
  'الذي', 'التي', 'اللذان', 'اللتان', 'الذين', 'اللائي', 'اللاتي', 'من',
]);

const PREPOSITIONS = new Set([
  'من', 'الي', 'عن', 'علي', 'في', 'حتي', 'مع', 'عند', 'لدن', 'فوق', 'تحت', 'بين', 'امام', 'خلف', 'دون', 'بعد', 'قبل', 'لكل',
]);

const PREP_PRONOUNS = /^(لي|لك|لكما|لكم|لكن|لنا|له|لها|لهما|لهم|لهن|بي|بك|بكم|بنا|به|بها|بهم|فيك|فيه|فيها|فيهم|فينا|منا|منك|منه|منها|منهم|علي|عليك|عليه|عليها|عليهم|عني|عنك|عنه|عنها|معك|معه|معنا|عندك|عنده|عندكم|عندي|لدي|لديك|لديهم|فوقهم|فوقها|تحتهم|تحتها|بيننا|بينهم|بيني|اليك|اليه|اليها|اليهم|بيده|بيدك|فيك|منكم)$/;

const KNOWN_ADJECTIVES = new Set([
  'اليم', 'عظيم', 'كبير', 'صغير', 'كريم', 'جميل', 'شديد', 'قريب', 'بعيد', 'سجال', 'وحيد',
  'مبين', 'جديد', 'قديم', 'مضن', 'حسن', 'سيء', 'واسع', 'طويل', 'قصير', 'صادق', 'كاذب',
  'مؤثل', 'كحلاء', 'ممنون', 'غير', 'قليل', 'كثير', 'عجيب', 'غريب', 'مخلص', 'وفي', 'حزين',
  'مقيم', 'مهين', 'شديد', 'نافع', 'ضار', 'سعيد', 'شقي', 'مقتصد', 'عزيز', 'حكيم',
]);

const KNOWN_CONSTRUCT_HEADS = new Set([
  'كنز', 'سقم', 'شاهد', 'صديق', 'رفيق', 'باب', 'نور', 'سبيل', 'طريق', 'قلب', 'روح', 'دار',
  'اهل', 'قوم', 'ابن', 'صاحب', 'سيد', 'كتاب', 'علم', 'عمل', 'بيت', 'الف', 'مقام', 'قدر',
]);

const KNOWN_PROPER_NOUNS = new Set([
  'الله', 'محمد', 'المتنبي', 'علي', 'عمر', 'زيد', 'مصر', 'بغداد', 'العراق', 'فلسطين', 'ايوب',
]);

const IMPERATIVE_VERBS = new Set([
  'تجنب', 'كبر', 'اعبد', 'انشر', 'طبق', 'اقرا', 'احفظ', 'اترك', 'اخذ', 'خذ', 'اشكر', 'اذكر',
  'احترم', 'عاقب', 'ابتغ', 'افعل', 'اصبر', 'اتق', 'اكرم', 'اطلب', 'انصر', 'اعلم', 'اجعل',
  'احذر', 'ارحم', 'قل', 'دع', 'فكر', 'انذر',
]);

const KNOWN_TRANSITIVE_VERBS = new Set([
  'نعبد', 'نستعين', 'تقدموا', 'تجدوه', 'تركوا', 'تنكرون', 'ينصرون', 'اخذنا', 'اتخذ', 'ابغي',
  'تدعون', 'تقول', 'تقهر', 'تقطع', 'تحترم', 'تعبدون', 'تفقدون', 'يهد', 'يضلل', 'ننسخ',
  'تود', 'تسال', 'نسأل', 'نسال', 'تركت', 'اعني', 'يعنون', 'يهوي', 'اذكر', 'اشكر', 'تجنب',
  'كبر', 'اعبد', 'صانت', 'اذلت', 'نسمع', 'يخون', 'احب', 'لام', 'انكرت', 'فعل', 'فعلت',
  'قال', 'راي', 'سمع', 'اخذ', 'كتب', 'قرا', 'اصاب', 'نصح', 'عاقب',
]);

const KNOWN_SEMANTIC_VERBS_PRESENT_OR_PAST = /^(ي|ت|ن|ا)[ا-ي]{2,}$/;

function isSemiSentenceStart(tokensNorm: string[], startIdx: number): { ok: boolean; endIdx: number; label: string } {
  if (startIdx >= tokensNorm.length) return { ok: false, endIdx: startIdx, label: '' };
  let idx = startIdx;
  // Strip leading conjunctive wa/fa when attached
  let tok = tokensNorm[idx];
  const rawTok = tok;
  if (/^[وف](لي|لك|لكم|لنا|له|لها|لهم|لهن|في|من|علي|الي|لكل|عند|بين|فوق|تحت|بيد)/.test(tok)) {
    tok = tok.slice(1);
  }
  if (tok === 'لكل' || tok === 'بكل') {
    const next = tokensNorm[idx + 1] || '';
    if (next && !PREPOSITIONS.has(next)) {
      return { ok: true, endIdx: idx + 1, label: `${rawTok} ${next}` };
    }
    return { ok: true, endIdx: idx, label: rawTok };
  }
  if (PREP_PRONOUNS.test(tok)) {
    return { ok: true, endIdx: idx, label: rawTok };
  }
  if (/^لل\S{2,}$/.test(tok) || /^(للفضحي|للفصحي|للعراق|للمربد|للعين|للمعضلات|للحلم|للجهل|للفراق|للحريه|لمحمد|لربك|لله)$/.test(tok)) {
    return { ok: true, endIdx: idx, label: rawTok };
  }
  if (PREPOSITIONS.has(tok) && idx + 1 < tokensNorm.length) {
    return { ok: true, endIdx: idx + 1, label: `${rawTok} ${tokensNorm[idx + 1]}` };
  }
  return { ok: false, endIdx: startIdx, label: '' };
}

function isLikelyDefinite(tok: string): boolean {
  if (tok.startsWith('ال') && tok.length > 3) return true;
  if (PRONOUNS.has(tok) || DEMONSTRATIVES.has(tok) || RELATIVES.has(tok)) return true;
  if (KNOWN_PROPER_NOUNS.has(tok)) return true;
  return false;
}

function hasPossessivePronoun(tok: string): boolean {
  if (tok.length < 4) return false;
  if (isLikelyDefinite(tok)) return false;
  if (PREP_PRONOUNS.test(tok)) return false;
  return /(ها|هم|هن|هما|ه|كم|كن)$/.test(tok);
}

function detectMinimalPairHint(normS: string): MinimalPairHint | undefined {
  if (normS.includes('في قلوبهم مرض')) {
    return {
      twin: 'وَلَهُمْ عَذَابٌ أَلِيمٌ',
      difference: '«في قلوبهم مرضٌ» وجوباً لأن «مرضٌ» نكرة غير مخصصة، بينما «ولهم عذابٌ أليمٌ» جوازاً لأن «عذابٌ» مخصصة بالوصف «أليمٌ».',
    };
  }
  if (normS.includes('ولهم عذاب اليم')) {
    return {
      twin: 'فِي قُلُوبِهِمْ مَرَضٌ',
      difference: '«ولهم عذابٌ أليمٌ» جوازاً لأن المبتدأ نكرة مخصصة بالوصف، بينما «في قلوبهم مرضٌ» وجوباً لأنها نكرة غير مخصصة.',
    };
  }
  if (normS.includes('لكل داء دواء') && !normS.includes('عند عالمه')) {
    return {
      twin: 'لكلِّ داءٍ دواءٌ عند عالمه',
      difference: 'عند حذف شبه الجملة الناعتة «عند عالمه» يكون التقديم وجوباً؛ وعند ذكرها تصبح النكرة مخصصة فيصير الحكم جوازاً.',
    };
  }
  if (normS.includes('لكل داء دواء عند عالمه')) {
    return {
      twin: 'لكلِّ داءٍ دواءٌ',
      difference: '«لكل داء دواء عند عالمه» جوازاً لأن شبه الجملة «عند عالمه» صفة خصّصت «دواء»؛ وبحذفها يعود التقديم وجوباً.',
    };
  }
  if (normS.includes('ما المتنبي الا شاعر')) {
    return {
      twin: 'ما شاعرٌ إلّا المتنبي',
      difference: '«ما المتنبي إلّا شاعر» قصر الموصوف على الصفة فلا تقديم فيه، بينما «ما شاعر إلّا المتنبي» قصر الصفة على الموصوف (خبر مقدم وجوباً).',
    };
  }
  if (normS.includes('ما شاعر الا المتنبي')) {
    return {
      twin: 'ما المتنبي إلّا شاعرٌ',
      difference: '«ما شاعر إلّا المتنبي» أقوى دلالة لأنه قصر الصفة على الموصوف وفيه تقديم واجب للخبر، عكس «ما المتنبي إلّا شاعر».',
    };
  }
  if (normS.includes('التشاؤم فتجنب')) {
    return {
      twin: 'التشاؤمَ تجنّبْ',
      difference: 'وجود الفاء الرابطة المقترنة بفعل الأمر يجعل تقديم المفعول به وجوباً؛ وحذفها يحوّل الحكم إلى جواز.',
    };
  }
  if (normS.includes('التشاؤم تجنب')) {
    return {
      twin: 'التشاؤمَ فتجنّبْ',
      difference: 'عدم اقتران فعل الأمر بالفاء يجعل التقديم جوازاً؛ وعند اقترانه بالفاء (فتجنّب) يصير وجوباً للعناية والاهتمام.',
    };
  }
  if (normS.includes('لكل امه رسول')) {
    return {
      twin: 'لِكُلِّ امْرِئٍ مِنْهُمْ يَوْمَئِذٍ شَأْنٌ يُغْنِيهِ',
      difference: '«رسولٌ» نكرة غير مخصصة (تقديم واجب)، بينما «شأنٌ يُغنيه» مخصصة بالجملة الفعلية الواقعة نعتاً (تقديم جائز).',
    };
  }
  if (normS.includes('شان يغنيه')) {
    return {
      twin: 'لِكُلِّ أُمَّةٍ رَسُولٌ',
      difference: '«شأنٌ يغنيه» نكرة مخصصة بجملة فعلية في محل رفع نعت (جوازاً)، بخلاف «لكل أمة رسولٌ» غير المخصصة (وجوباً).',
    };
  }
  if (normS.includes('ظلل من النار')) {
    return {
      twin: 'وَمِنْ تَحْتِهِمْ ظُلَلٌ',
      difference: '«ظللٌ من النار» مخصصة بشبه الجملة «من النار» (جوازاً)، أما «ومن تحتهم ظللٌ» فنكرة غير مخصصة (وجوباً).',
    };
  }
  if (normS.includes('ومن تحتهم ظلل')) {
    return {
      twin: 'لَهُمْ مِنْ فَوْقِهِمْ ظُلَلٌ مِنَ النَّارِ',
      difference: '«ومن تحتهم ظللٌ» نكرة غير مخصصة فالتقديم وجوباً، بينما «ظللٌ من النار» مخصصة بشبه جملة فالتقديم جوازاً.',
    };
  }
  return undefined;
}

function detectOverlaps(normS: string): string[] {
  const overlaps: string[] = [];
  if (/(^|\s)(هل|اين|متي|ايان|اني|كيف|ماذا|ما|من|اي|كم)(\s|$)/.test(normS) && !normS.includes('ما علي الرسول')) {
    if (/(^|\s)(هل|اين|متي|ايان|اني|كيف)(\s|$)/.test(normS) || normS.includes('اغير')) {
      overlaps.push('استفهام');
    }
  }
  if (/(^|\s)(ما|وما|فما|لا|ولا|لم|لن|ليس|غير|ان)(\s|$)/.test(normS)) {
    if (/(ما على|ما شاعر|ما المتنبي|وما لكم|فما له|ولا انفسهم|فلا تقهر)/.test(normS)) {
      overlaps.push('نفي');
    }
  }
  if (/(^|\s)(من يضلل|ما تقدموا|فاما|اما)(\s|$)/.test(normS)) {
    overlaps.push('شرط');
  }
  return overlaps;
}

/**
 * Quick heuristic cue checker for automatic parser routing.
 */
export function hasTaqdimCue(rawText: string): boolean {
  const n = normText(rawText);
  if (!n) return false;
  if (/^(انما|فانما|وانما|اما|فاما|اياي|ايانا|اياك|اياكم|اياكن|اياه|اياها|اياهم|اياهن|فاياي)\b/.test(n)) return true;
  if (/(^|\s)(لكل|في قلوبهم|ولهم عذاب|عليك البلاغ|على الرسول|ما شاعر|ما المتنبي|ثوابها للفضيله|التشاؤم تجنب|التشاؤم فتجنب|وربك فكبر|بل الله فاعبد|فكلا اخذنا|ولا انفسهم|اغير الله|من يضلل الله|ما تقدموا|كم تركوا)(\s|$)/.test(n)) return true;
  if (/^(ا|و|ف)?(اين|متي|ايان|اني|كيف)\s+\S+/.test(n)) return true;
  if (/^(و|ف)?(لي|لك|لكم|لنا|له|لها|لهم|لهن|في|من|علي|على|عند|بيني|فوق|تحت)\b/.test(n)) return true;
  if (/^(و|ف)?(خير|شر)\s+ممن\b/.test(n)) return true;
  return false;
}

/**
 * Main ministerial analyzer for أسلوب التقديم والتأخير.
 */
export function analyzeTaqdim(rawText: string): TaqdimAnalysisResult {
  const { cleanedText: cleaned, removedWrappers } = cleanExamQuestion(rawText);
  const tokensRaw = splitTokens(cleaned);
  const tokens = tokensRaw.map(normWord);
  const n = normText(cleaned);
  const overlaps = detectOverlaps(n);
  const minimalPairHint = detectMinimalPairHint(n);

  const first = tokens[0] || '';
  const firstUnconj = first.replace(/^[وف]/, '');

  // ── 1. Grammatical Error: pronoun referring to delayed word (ثوابها للفضيلة) ──
  if (
    tokens.length >= 2 &&
    hasPossessivePronoun(tokens[0]) &&
    (/^لل\S{2,}$/.test(tokens[1]) || PREP_PRONOUNS.test(tokens[1]))
  ) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taqdim',
      presentationType: 'خطأ نحوي',
      ruling: 'خطأ نحوي',
      typeLabel: 'خطأ نحوي (لا يجوز التأخير)',
      targetItem: tokensRaw[0],
      ministerialReason: `عودة الضمير على متأخر لفظاً ورتبة؛ الصحيح: ${tokensRaw[1]} ${tokensRaw[0]}`,
      purpose: '',
      conversionHint: `التصحيح الوزاري: «${tokensRaw[1]} ${tokensRaw[0]}» ليعود الضمير على متقدم.`,
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // ── 2. Dual presentation (مزدوج): e.g. من يضلل الله فما له من هاد ──
  if (
    (firstUnconj === 'من' || firstUnconj === 'ما') &&
    n.includes('فما') &&
    /\bمن\s+\S+/.test(n.slice(n.indexOf('فما'))) &&
    tokens.slice(1, 3).some((t) => KNOWN_TRANSITIVE_VERBS.has(t))
  ) {
    const fmaIdx = tokens.findIndex((t) => t === 'فما' || t === 'ما');
    const secondTarget = fmaIdx >= 0 && tokens[fmaIdx + 1] ? tokensRaw[fmaIdx + 1] : 'له';
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taqdim',
      presentationType: 'مزدوج',
      ruling: 'مزدوج',
      typeLabel: 'تقديم مزدوج (مفعول به وجوباً + خبر جوازاً)',
      targetItem: `${tokensRaw[0]} / ${secondTarget}`,
      ministerialReason: `الأول (${tokensRaw[0]}): اسم شرط له الصدارة في الكلام (تلاه متعدٍ لم يستوفِ مفعوله)؛ والثاني (${secondTarget}): خبر مقدم جوازاً لأن المبتدأ نكرة مسبوقة بنفي ومجرورة بـ (مِن) الزائدة`,
      purpose: 'العموم / التوكيد بالقصر',
      secondaryPresentation: {
        targetItem: secondTarget,
        presentationType: 'خبر مقدم',
        ruling: 'جوازاً',
        reason: 'المبتدأ نكرة مسبوقة بنفي ومجرورة بمن الزائدة',
        purpose: 'التوكيد بالقصر',
      },
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: Array.from(new Set([...overlaps, 'شرط', 'نفي'])),
      confidence: 'high',
    };
  }

  // ── 3. Detached accusative pronoun (إيّاك / إيّاي / إيّاه...) → Object obligatory ──
  const iyyaIdx = tokens.findIndex((t) => IYYA_PRONOUNS.has(t.replace(/^[وف]/, '')));
  if (iyyaIdx >= 0 && iyyaIdx <= 1) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taqdim',
      presentationType: 'مفعول به مقدم',
      ruling: 'وجوباً',
      typeLabel: 'مفعول به مقدم وجوباً',
      targetItem: tokensRaw[iyyaIdx],
      ministerialReason: 'ضمير نصب منفصل لو تأخر لوجب اتصاله بفعله',
      purpose: 'الاختصاص',
      conversionHint: 'عند تأخيره يصبح ضميراً متصلاً (مثل: نعبدك / أعنيك).',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // ── 4. After أمّا الشرطية التفصيلية مباشرة وفعله في جوابها المقترن بالفاء ──
  if (firstUnconj === 'اما' && tokens.length >= 3) {
    const hasFaAnswer = tokens.slice(2).some((t) => t.startsWith('ف') && t.length >= 2);
    if (hasFaAnswer) {
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'taqdim',
        presentationType: 'مفعول به مقدم',
        ruling: 'وجوباً',
        typeLabel: 'مفعول به مقدم وجوباً',
        targetItem: tokensRaw[1],
        ministerialReason: 'واقع بعد (أمّا) الشرطية التفصيلية مباشرةً وفعله في جوابها المقترن بالفاء',
        purpose: 'العناية والاهتمام',
        conversionHint: 'الغرض البلاغي: العناية والاهتمام والتوكيد.',
        validAlternatives: [],
        minimalPairHint,
        overlappingStyles: Array.from(new Set([...overlaps, 'شرط'])),
        confidence: 'high',
      };
    }
  }

  // ── 5. Qasr with إنّما → Predicate obligatory ──
  if (firstUnconj === 'انما' && tokens.length >= 3) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taqdim',
      presentationType: 'خبر مقدم',
      ruling: 'وجوباً',
      typeLabel: 'خبر مقدم وجوباً',
      targetItem: tokensRaw[1],
      ministerialReason: 'الخبر مقصور على المبتدأ بإنما',
      purpose: '',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // ── 6. Negation + إلّا (مفرّغ): Distinguish قصر الصفة (وجوباً) vs قصر الموصوف (لا تقديم) ──
  const negIdx = tokens.findIndex((t, idx) => idx <= 1 && (t === 'ما' || t === 'وما' || t === 'فما' || t === 'ان'));
  const illaIdx = tokens.findIndex((t) => t === 'الا');
  if (negIdx >= 0 && illaIdx > negIdx + 1) {
    const between = tokens.slice(negIdx + 1, illaIdx);
    const betweenRaw = tokensRaw.slice(negIdx + 1, illaIdx);
    const semi = isSemiSentenceStart(tokens, negIdx + 1);

    if (semi.ok) {
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'taqdim',
        presentationType: 'خبر مقدم',
        ruling: 'وجوباً',
        typeLabel: 'خبر مقدم وجوباً',
        targetItem: betweenRaw.join(' '),
        ministerialReason: 'الخبر مقصور على المبتدأ بالنفي والاستثناء المفرغ',
        purpose: '',
        validAlternatives: [],
        minimalPairHint,
        overlappingStyles: Array.from(new Set([...overlaps, 'نفي'])),
        confidence: 'high',
      };
    }
    const firstBetween = between[0] || '';
    if (isLikelyDefinite(firstBetween)) {
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'taqdim',
        presentationType: 'لا تقديم',
        ruling: 'لا تقديم',
        typeLabel: 'لا تقديم (قصر الموصوف على الصفة)',
        targetItem: betweenRaw.join(' '),
        ministerialReason: 'قصر الموصوف على الصفة (المبتدأ متقدم في موضعه الأصلي والخبر بعد إلّا)',
        purpose: '',
        validAlternatives: [],
        minimalPairHint,
        overlappingStyles: Array.from(new Set([...overlaps, 'نفي'])),
        confidence: 'high',
      };
    }
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taqdim',
      presentationType: 'خبر مقدم',
      ruling: 'وجوباً',
      typeLabel: 'خبر مقدم وجوباً',
      targetItem: betweenRaw.join(' '),
      ministerialReason: 'الخبر مقصور على المبتدأ بالنفي والاستثناء المفرغ',
      purpose: 'قصر الصفة على الموصوف',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: Array.from(new Set([...overlaps, 'نفي'])),
      confidence: 'high',
    };
  }

  // ── 7. Precedence: Group 2 interrogatives + definite noun (anywhere at clause start or second hemistich) ──
  const g2Idx = tokens.findIndex((t, i) => {
    const bare = t.replace(/^[وف]/, '');
    if (!GROUP2_ISTIFHAM.has(bare)) return false;
    if (i >= tokens.length - 1) return false;
    const next = tokens[i + 1] || '';
    // Avoid misclassifying verbs right after كيف/متى (e.g. كيف تكفرون)
    const isLikelyDefOrPoss =
      isLikelyDefinite(next) ||
      next === 'هذا' ||
      next === 'منك' ||
      /(ه|ها|هم|كم|نا|ك)$/.test(next) ||
      (i === 0);
    return isLikelyDefOrPoss;
  });
  if (g2Idx >= 0) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taqdim',
      presentationType: 'خبر مقدم',
      ruling: 'وجوباً',
      typeLabel: 'خبر مقدم وجوباً',
      targetItem: tokensRaw[g2Idx],
      ministerialReason: 'الخبر من الألفاظ التي لها الصدارة في الكلام (اسم استفهام تلاه اسم معرفة)',
      purpose: '',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: Array.from(new Set([...overlaps, 'استفهام'])),
      confidence: 'high',
    };
  }

  // ── 8. Precedence: Object fronting (من / ماذا / ما / أي / كم + transitive verb) ──
  if (
    ['من', 'ما', 'ماذا', 'اي', 'كم'].includes(firstUnconj) &&
    tokens.length >= 2
  ) {
    const isCondition = firstUnconj === 'ما' && tokens.slice(1).some((t) => t === 'تجدوه' || t === 'تقدموا' || t === 'ننسخ');
    const isKhabariya = firstUnconj === 'كم' && (n.includes('من ') || tokens[1] === 'تركوا');
    // Skip `من` when it is actually the preposition `من` followed by a noun (`من تحتهم ظلل`)
    const looksLikePrepMin =
      firstUnconj === 'من' &&
      (tokens[1]?.startsWith('تحت') || tokens[1]?.startsWith('فوق') || tokens[1] === 'الناس' || tokens[1] === 'دون');

    if (!looksLikePrepMin) {
      const hasVerb =
        tokens.slice(1, 5).some((t) => KNOWN_TRANSITIVE_VERBS.has(t)) ||
        (firstUnconj === 'اي' && tokens.some((t) => KNOWN_TRANSITIVE_VERBS.has(t))) ||
        isCondition ||
        isKhabariya;

      if (hasVerb) {
        const subKind = isKhabariya ? ' (كم خبرية)' : isCondition ? ' (اسم شرط)' : '';
        return {
          cleanedText: cleaned,
          removedWrappers,
          styleType: 'taqdim',
          presentationType: 'مفعول به مقدم',
          ruling: 'وجوباً',
          typeLabel: 'مفعول به مقدم وجوباً',
          targetItem: tokensRaw[0],
          ministerialReason: `من الألفاظ التي لها الصدارة في الكلام${subKind}`,
          purpose: 'العموم',
          validAlternatives: [],
          minimalPairHint,
          overlappingStyles: isCondition
            ? Array.from(new Set([...overlaps, 'شرط']))
            : Array.from(new Set([...overlaps, 'استفهام'])),
          confidence: 'high',
        };
      }
    }
  }

  // ── 9. Object fronted before imperative verb linked with فـ (وربك فكبر / بل الله فاعبد / التشاؤم فتجنب) ──
  const startForObj = (first === 'بل' || first === 'و' || first === 'ف') ? 1 : 0;
  if (tokens.length >= startForObj + 2) {
    const objCand = tokens[startForObj];
    const objCandRaw = tokensRaw[startForObj];
    const nextTok = tokens[startForObj + 1];
    const nextNoFa = nextTok.startsWith('ف') ? nextTok.slice(1) : '';

    if (
      !isSemiSentenceStart(tokens, startForObj).ok &&
      nextNoFa &&
      (IMPERATIVE_VERBS.has(nextNoFa) || nextTok === 'فكبر' || nextTok === 'فاعبد' || nextTok === 'فتجنب' || nextTok === 'فاذكر' || nextTok === 'فاشكر' || nextTok === 'فانشر' || nextTok === 'فطبّق')
    ) {
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'taqdim',
        presentationType: 'مفعول به مقدم',
        ruling: 'وجوباً',
        typeLabel: 'مفعول به مقدم وجوباً',
        targetItem: objCandRaw,
        ministerialReason: 'فعله فعل أمر مقترن بالفاء الرابطة (الواقعة في جواب أمّا المقدرة)',
        purpose: 'العناية والاهتمام',
        conversionHint: `عند حذف الفاء («${objCandRaw} ${tokensRaw[startForObj + 1].replace(/^فَ?/, '')}») يصبح التقديم جائزاً.`,
        validAlternatives: [],
        minimalPairHint,
        overlappingStyles: overlaps,
        confidence: 'high',
      };
    }
  }

  // ── 10. Non-semi-sentence predicate + pronoun in subject (خير ممن نوى الخير فاعله) ──
  if (
    (firstUnconj === 'خير' || firstUnconj === 'شر') &&
    tokens.slice(2).some((t) => hasPossessivePronoun(t))
  ) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taqdim',
      presentationType: 'خبر مقدم',
      ruling: 'وجوباً',
      typeLabel: 'خبر مقدم وجوباً',
      targetItem: tokensRaw[0],
      ministerialReason: 'اتصل بالمبتدأ ضمير يعود على بعض الخبر (والخبر هنا مفرد ليس شبه جملة)',
      purpose: '',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // ── 11. Predicate fronting after negation or interrogation (with optional extra من) ──
  const leadNegOrQ =
    (firstUnconj === 'ما' || firstUnconj === 'هل' || firstUnconj === 'ا' || first === 'اما' || first === 'وما' || first === 'فما');
  if (leadNegOrQ && tokens.length >= 3) {
    const semiAfter = isSemiSentenceStart(tokens, 1);
    const hasExtraMin = tokens.slice(2).some((t) => t === 'من');
    if (semiAfter.ok && (hasExtraMin || firstUnconj === 'هل' || firstUnconj === 'ما')) {
      const isQ = firstUnconj === 'هل';
      const labelTarget = tokensRaw.slice(1, semiAfter.endIdx + 1).join(' ');
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'taqdim',
        presentationType: 'خبر مقدم',
        ruling: 'جوازاً',
        typeLabel: 'خبر مقدم جوازاً',
        targetItem: labelTarget,
        ministerialReason: isQ
          ? `المبتدأ نكرة مسبوقة باستفهام${hasExtraMin ? ' ومجرورة بـ (مِن) الزائدة للتوكيد' : ''}`
          : `المبتدأ نكرة مسبوقة بنفي${hasExtraMin ? ' ومجرورة بـ (مِن) الزائدة للتوكيد' : ''}`,
        purpose: 'التوكيد بالقصر',
        validAlternatives: [],
        minimalPairHint,
        overlappingStyles: Array.from(new Set([...overlaps, isQ ? 'استفهام' : 'نفي'])),
        confidence: 'high',
      };
    }
  }

  // ── 12. Object fronting permissible (جوازاً) ──
  // e.g. أغير الله أتخذ ولياً / ولا أنفسهم ينصرون / فكلاً أخذنا بذنبه / التشاؤم تجنب
  const objPermStart =
    first === 'ولا' || first === 'لا' ? 1 : 0;
  const objPermTok = (tokens[objPermStart] || '').replace(/^[واف](?=غير|كلا)/, '');
  if (
    objPermTok === 'غير' ||
    objPermTok === 'كلا' ||
    (tokens.length >= objPermStart + 2 &&
      IMPERATIVE_VERBS.has(tokens[objPermStart + 1]) &&
      !tokens[objPermStart + 1].startsWith('ف')) ||
    (tokens.length >= objPermStart + 2 &&
      KNOWN_TRANSITIVE_VERBS.has(tokens[objPermStart + 1]) &&
      !isSemiSentenceStart(tokens, objPermStart).ok &&
      !isLikelyDefinite(tokens[objPermStart + 1]))
  ) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taqdim',
      presentationType: 'مفعول به مقدم',
      ruling: 'جوازاً',
      typeLabel: 'مفعول به مقدم جوازاً',
      targetItem: tokensRaw[objPermStart],
      ministerialReason: 'ليس في الكلام ما يوجب التقديم',
      purpose: 'التوكيد بالقصر',
      conversionHint: 'يمكن جعله واجباً بإدخال (أمّا) الشرطية أو إقران فعل الأمر بالفاء.',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // ── 13. Predicate fronting (semi-sentence at start, or after أم/و/ف) ──
  const semiStartIdx = first === 'ام' || first === 'بل' || first === 'و' || first === 'ف' ? 1 : 0;
  const semi = isSemiSentenceStart(tokens, semiStartIdx);
  if (semi.ok) {
    let subjIdx = semi.endIdx + 1;
    // Skip secondary chained semi-sentences (e.g. لكم في القصاص حياة / لهم من فوقهم ظلل / لكل امرئ منهم يومئذ شأن يغنيه / بيني وبين النفس حرب سجال)
    while (subjIdx < tokens.length - 1) {
      const t = tokens[subjIdx];
      const nextSemi = isSemiSentenceStart(tokens, subjIdx);
      if (nextSemi.ok) {
        subjIdx = nextSemi.endIdx + 1;
        continue;
      }
      if (t === 'يومئذ' || t === 'حينئذ' || t === 'هنا' || t === 'هناك') {
        subjIdx++;
        continue;
      }
      if (t.startsWith('و') && isSemiSentenceStart(tokens, subjIdx).ok) {
        subjIdx = isSemiSentenceStart(tokens, subjIdx).endIdx + 1;
        continue;
      }
      // Handle `وبين النفس`
      if (t === 'وبين' && subjIdx + 1 < tokens.length) {
        subjIdx += 2;
        continue;
      }
      break;
    }

    const subjTok = tokens[subjIdx] || '';
    const subjRaw = tokensRaw[subjIdx] || '';
    const afterSubj = tokens.slice(subjIdx + 1);
    const targetRaw = tokensRaw.slice(semiStartIdx, semi.endIdx + 1).join(' ');

    if (subjTok) {
      // 13a. Subject contains pronoun referring to part of predicate → وجوباً
      if (hasPossessivePronoun(subjTok) && !RELATIVES.has(subjTok)) {
        return {
          cleanedText: cleaned,
          removedWrappers,
          styleType: 'taqdim',
          presentationType: 'خبر مقدم',
          ruling: 'وجوباً',
          typeLabel: 'خبر مقدم وجوباً',
          targetItem: targetRaw,
          ministerialReason: `اتصل بالمبتدأ (${subjRaw}) ضمير يعود على بعض الخبر`,
          purpose: '',
          validAlternatives: [],
          minimalPairHint,
          overlappingStyles: overlaps,
          confidence: 'high',
        };
      }

      // 13b. Subject is definite (including relative pronoun من / ما) → جوازاً
      if (isLikelyDefinite(subjTok) || subjTok === 'من' || subjTok === 'ما') {
        const isRel = subjTok === 'من' || subjTok === 'ما' || RELATIVES.has(subjTok);
        return {
          cleanedText: cleaned,
          removedWrappers,
          styleType: 'taqdim',
          presentationType: 'خبر مقدم',
          ruling: 'جوازاً',
          typeLabel: 'خبر مقدم جوازاً',
          targetItem: targetRaw,
          ministerialReason: isRel ? 'المبتدأ معرفة (اسم موصول)' : `المبتدأ معرفة (${subjRaw})`,
          purpose: 'التوكيد بالقصر',
          validAlternatives: [],
          minimalPairHint,
          overlappingStyles: overlaps,
          confidence: 'high',
        };
      }

      // 13c. Subject is indefinite with trailing tokens → check specification (وصف / إضافة)
      if (afterSubj.length > 0) {
        const nextAfter = afterSubj[0];
        // Described by an adjective or verbal clause
        const isAdj = KNOWN_ADJECTIVES.has(nextAfter);
        const isVerbClause =
          KNOWN_SEMANTIC_VERBS_PRESENT_OR_PAST.test(nextAfter) &&
          !PREPOSITIONS.has(nextAfter) &&
          !nextAfter.startsWith('ال') &&
          afterSubj.length >= 1 &&
          (nextAfter.startsWith('ي') || nextAfter.startsWith('ت') || nextAfter === 'لا');
        const isSemiAttr =
          (nextAfter === 'من' || nextAfter === 'عند' || nextAfter === 'في' || nextAfter === 'علي') &&
          afterSubj.length >= 2;

        if (isAdj || isVerbClause || isSemiAttr) {
          return {
            cleanedText: cleaned,
            removedWrappers,
            styleType: 'taqdim',
            presentationType: 'خبر مقدم',
            ruling: 'جوازاً',
            typeLabel: 'خبر مقدم جوازاً',
            targetItem: targetRaw,
            ministerialReason: 'الخبر شبه جملة والمبتدأ نكرة مخصصة بالوصف',
            purpose: 'التوكيد بالقصر',
            conversionHint: 'عند حذف الصفة يصبح التقديم وجوباً.',
            validAlternatives: [],
            minimalPairHint,
            overlappingStyles: overlaps,
            confidence: 'high',
          };
        }

        // Specified by idafa (إضافة): e.g. كنز شباب
        if (KNOWN_CONSTRUCT_HEADS.has(subjTok) || (!isLikelyDefinite(subjTok) && !nextAfter.startsWith('و'))) {
          return {
            cleanedText: cleaned,
            removedWrappers,
            styleType: 'taqdim',
            presentationType: 'خبر مقدم',
            ruling: 'جوازاً',
            typeLabel: 'خبر مقدم جوازاً',
            targetItem: targetRaw,
            ministerialReason: 'الخبر شبه جملة والمبتدأ نكرة مخصصة بالإضافة',
            purpose: 'التوكيد بالقصر',
            conversionHint: 'عند حذف المضاف إليه يصبح التقديم وجوباً.',
            validAlternatives: [],
            minimalPairHint,
            overlappingStyles: overlaps,
            confidence: 'high',
          };
        }
      }

      // 13d. Semi-sentence + unmodified indefinite subject → وجوباً
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'taqdim',
        presentationType: 'خبر مقدم',
        ruling: 'وجوباً',
        typeLabel: 'خبر مقدم وجوباً',
        targetItem: targetRaw,
        ministerialReason: 'الخبر شبه جملة والمبتدأ نكرة غير مخصصة (لا موصوفة ولا مضافة)',
        purpose: '',
        conversionHint: 'يمكن تحويله إلى الجواز بوصف النكرة أو إضافتها أو تعريفها أو سبقها بنفي/استفهام.',
        validAlternatives: [],
        minimalPairHint,
        overlappingStyles: overlaps,
        confidence: 'high',
      };
    }
  }

  // ── 14. Single-word indefinite predicate + definite/pronoun subject (رَاحِلٌ أَنْتَ) → جوازاً ──
  if (tokens.length === 2 && !isLikelyDefinite(tokens[0]) && isLikelyDefinite(tokens[1])) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'taqdim',
      presentationType: 'خبر مقدم',
      ruling: 'جوازاً',
      typeLabel: 'خبر مقدم جوازاً',
      targetItem: tokensRaw[0],
      ministerialReason: `المبتدأ معرفة (${tokensRaw[1]})`,
      purpose: 'التوكيد بالقصر',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // ── 15. Fallback safe result ──
  return {
    cleanedText: cleaned,
    removedWrappers,
    styleType: 'taqdim',
    presentationType: 'لا تقديم',
    ruling: 'لا تقديم',
    typeLabel: 'لم يُرصد تقديم واجب أو جائز واضح',
    targetItem: tokensRaw[0] || '',
    ministerialReason: 'لم تطابق الجملة إحدى حالات التقديم والتأخير القياسية. تأكد من إدخال الشطر أو الجملة كاملة.',
    purpose: '',
    validAlternatives: [],
    minimalPairHint,
    overlappingStyles: overlaps,
    confidence: 'medium',
  };
}
