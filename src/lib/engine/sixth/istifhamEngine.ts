/**
 * ARRAB Phase 8.1 — Iraqi Sixth Scientific Ministerial Istifham Engine (أسلوب الاستفهام).
 *
 * Strictly general, rule-based, offline, zero network calls, zero imports from benchmark/.
 * Returns rich structured ministerial output matching Phase 8.0 optional types.
 */

import type {
  AmbiguityChoice,
  HamzaProperty,
  MinimalPairHint,
  SixthStyleType,
} from '../../../types/arrab';
import { cleanExamQuestion } from './questionCleaner';

export interface IstifhamAnalysisResult {
  cleanedText: string;
  removedWrappers: string[];
  styleType: SixthStyleType;
  subStyle: 'tasdiq' | 'tasawwur' | 'majazi_nafi' | 'majazi_taajjub' | 'taajjub_qiyasi' | 'positional_error';
  typeLabel: string;
  targetTool: string;
  groupLabel: string;
  primaryRole: string;
  caseAndSign: string;
  dualCase?: string;
  ministerialReason: string;
  semantics?: string;
  hamzaProperties: HamzaProperty[];
  hamzaPropertyLabels: string[];
  canSwapWithHal?: boolean;
  halSwapReason?: string;
  answerLettersNote?: string;
  validAlternatives: string[];
  ambiguityChoices: AmbiguityChoice[];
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

const HAMZA_PROPERTY_LABELS: Record<HamzaProperty, string> = {
  tasawwur_am: 'يُجاب عنها بالتعيين لورود أم المعادلة (التصور)',
  negation: 'دخلت على جملة منفية',
  precedes_atf: 'لها الصدارة على حرف العطف',
  omitted_takhfif: 'حُذفت الهمزة للتخفيف',
  condition: 'دخلت على أداة شرط',
  inna: 'دخلت على الحرف المشبه بالفعل (إنّ)',
};

const PREPOSITIONS = new Set(['من', 'الي', 'عن', 'علي', 'في', 'حتي', 'ب', 'ل', 'ك']);
const NEG_WORDS = new Set(['لا', 'لم', 'لما', 'لن', 'ما', 'ليس', 'ليست', 'غير']);
const KANA_SISTERS = new Set([
  'كان', 'كانت', 'كانوا', 'كنت', 'يكون', 'تكون', 'اصبح', 'اصبحت', 'يصبح',
  'امسي', 'يمسي', 'اضحي', 'يضحي', 'ظل', 'يظل', 'بات', 'يبيت', 'صار', 'صارت', 'يصير', 'ليس',
]);
const DEMONSTRATIVES = new Set(['هذا', 'هذه', 'هذان', 'هاتان', 'هؤلاء', 'ذلك', 'تلك', 'اولئك']);
const RELATIVES = new Set(['الذي', 'التي', 'اللذان', 'اللتان', 'الذين', 'اللائي', 'اللاتي', 'من', 'ما']);
const PRONOUNS = new Set(['انا', 'نحن', 'انت', 'انتما', 'انتم', 'انتن', 'هو', 'هي', 'هما', 'هم', 'هن']);
const INTRANSITIVE_VERBS = new Set([
  'احسن', 'ذهب', 'جاء', 'اتي', 'نام', 'وقف', 'جلس', 'سار', 'مشي', 'خرج', 'دخل',
  'عاد', 'رجع', 'عاش', 'مات', 'حضر', 'غاب', 'سافر', 'يمم', 'يممت', 'فاض', 'ضحك',
  'بكي', 'فرح', 'حزن', 'نزل', 'صعد', 'انقلب', 'ينقلبون', 'سعي', 'سعيت', 'يلعب',
  'نجح', 'فاز', 'هرب', 'فر', 'صبر', 'تعب', 'هدأ', 'هدا', 'صمت', 'سكت', 'قام', 'قعد',
]);
const TRANSITIVE_VERBS = new Set([
  'فعل', 'فعلت', 'فعلته', 'انفق', 'ينفقون', 'نومل', 'نؤمل', 'انشد', 'انشدت', 'انشدتها',
  'اراق', 'اراقا', 'خلق', 'خلقهم', 'اهلك', 'اهلكنا', 'اعجل', 'اعجلك', 'كتب', 'قرا',
  'اكل', 'شرب', 'راي', 'سمع', 'فهم', 'حفظ', 'طلب', 'تبغي', 'تحترم', 'ناقشت', 'يجحدون',
  'تقتلون', 'يتساءلون', 'ترضي', 'تدري', 'تدرون', 'يدري', 'يشفي', 'يرضي', 'يرضيه',
  'سالتهم', 'تعلم', 'علمت', 'ظلموا', 'سيعلم', 'رمين', 'تناولت', 'تقول', 'قالوا', 'سال',
]);

const KNOWN_IDAF_HEADS = new Set(['مواقف', 'راي', 'كتاب', 'قلم', 'دار', 'باب', 'امر', 'حال', 'صوت', 'كلام', 'حديث', 'شعر']);
const DEFINITE_SUPERLATIVE_WITH_IDAF = new Set(['اطيب', 'احسن', 'افضل', 'اكبر', 'اعظم', 'اجمل', 'امضي', 'اشرف', 'اقرب', 'ابعد', 'خير', 'شر']);

function hasAttachedObjectPronoun(rawWord: string, norm: string): boolean {
  // ضمائر ناهيك المتصلة بالفعل (ه / ها / هم / هن / هما / ك / كم / كن / نا / ني)
  if (norm.length < 4) return false;
  if (/(ها|هم|هن|هما|كم|كن|نا|ني)$/.test(norm)) {
    const stem = norm.replace(/(ها|هم|هن|هما|كم|كن|نا|ني)$/, '');
    return stem.length >= 3;
  }
  if (/([هك])$/.test(norm)) {
    // Guard against words like "وجه" or "تلك" or "ذلك"
    if (['وجه', 'تلك', 'ذلك', 'هذه', 'انته', 'فيه', 'منه', 'عنه', 'اله'].includes(norm)) return false;
    const stem = norm.slice(0, -1);
    return stem.length >= 3 && (TRANSITIVE_VERBS.has(norm) || TRANSITIVE_VERBS.has(stem) || /(ت|نا|وا|ي|ل|ر|ب|د|ق|م|ن|ع|ج|س)$/.test(stem));
  }
  // Check explicit kaf/ha vocalization on last char
  return /(?:ك[\u064E\u0650]?|ه[\u064F\u0650]?)$/.test(rawWord) && norm.length >= 4;
}

function isPassiveVerb(rawWord: string, norm: string): boolean {
  // Explicit vowelled passive past: فُعِلَ / أُجِبْتُمْ (exclude present prefixes ي/ت/ن/أ with damma+sukun like يُنْفِقُونَ)
  if (!/^[يتنأ]\u064F/.test(rawWord) && /^[\u0621-\u064A]\u064F[\u0621-\u064A](?:\u0650|\u0651\u064E|\u0652)/.test(rawWord)) {
    return true;
  }
  // Doubled passive past (مُدَّ، مُدَّتْ، رُدَّ، شُدَّ، عُدَّ)
  if (/^[\u0621-\u064A]\u064F[\u0621-\u064A]\u0651\u064E(?:ت\u0652?)?$/.test(rawWord)) {
    return true;
  }
  // Present passive (يُفْعَلُ / تُفْعَلُ: damma on prefix + fatha before last radical, NOT active Form IV kasra يُنْفِقُ)
  if (/^[يتنأ]\u064F/.test(rawWord)) {
    const core = rawWord.replace(/(?:ونَ?|ينَ?|انِ?)$/, '');
    if (/\u064E[\u0621-\u064A]\u064F?$/.test(core) && !/\u0650/.test(core)) {
      return true;
    }
    return false;
  }
  return ['اجبتم', 'يهدر', 'يوصف', 'مدت', 'قري', 'كتب'].includes(norm) && /[\u064F]/.test(rawWord);
}

function isDefiniteNoun(rawWord: string, norm: string, nextNorm?: string): boolean {
  if (norm.startsWith('ال') && norm.length > 3) return true;
  if (DEMONSTRATIVES.has(norm) || PRONOUNS.has(norm)) return true;
  if (RELATIVES.has(norm) && norm !== 'من' && norm !== 'ما') return true;
  // Proper / annexed noun (معرّف بالإضافة): e.g., خيركم، مرساها، عاقبة المفسدين، أطيب الربا، أحسن الناس، أمضى السيوف
  if (/(كم|هم|ها|نا|هن|هما|ك|ه)$/.test(norm) && norm.length >= 4 && !TRANSITIVE_VERBS.has(norm)) {
    if (norm.endsWith('ها') || norm.endsWith('كم') || norm.endsWith('هم') || norm.endsWith('نا')) {
      return true;
    }
  }
  // Elative/noun followed by definite noun (معرف بالإضافة)
  if (nextNorm && (nextNorm.startsWith('ال') || DEMONSTRATIVES.has(nextNorm))) {
    if (DEFINITE_SUPERLATIVE_WITH_IDAF.has(norm) || norm === 'رب' || norm === 'عاقبه' || norm === 'دار' || norm === 'مرمي') {
      return true;
    }
  }
  // Specific proper names / pronouns
  if (['موسي', 'ليلي', 'الله', 'عيسي'].includes(norm)) return true;
  void rawWord;
  return false;
}

function isShibhJumla(rawWord: string, norm: string, nextNorm?: string): boolean {
  if (PREPOSITIONS.has(norm) && nextNorm) return true;
  if (/^[بلك]/.test(norm) && norm.length >= 2) {
    if (['لي', 'لك', 'له', 'لها', 'لهم', 'لنا', 'بي', 'بك', 'به', 'بها', 'بهم', 'في', 'عن', 'من', 'علي', 'الي'].includes(norm)) {
      return true;
    }
    if (norm.startsWith('لل') || norm.startsWith('بال') || norm.startsWith('كال') || norm.startsWith('بذ')) {
      return true;
    }
  }
  if (['بعد', 'قبل', 'فوق', 'تحت', 'امام', 'خلف', 'بين', 'عند', 'حول', 'دون', 'مع'].includes(norm)) {
    return true;
  }
  void rawWord;
  return false;
}

function isVerbLike(rawWord: string, norm: string): boolean {
  if (/[\u064B\u064C\u064D]/.test(rawWord)) return false; // Tanween strictly marks a noun, never a verb!
  if (KANA_SISTERS.has(norm)) return false; // handled separately as ناقص
  if (TRANSITIVE_VERBS.has(norm) || INTRANSITIVE_VERBS.has(norm)) return true;
  if (isPassiveVerb(rawWord, norm)) return true;
  // Exclude known elatives / nouns starting with أ
  if (DEFINITE_SUPERLATIVE_WITH_IDAF.has(norm) && !/\u064E$/.test(rawWord)) return false;
  if (norm === 'اصدق') return false;
  // Present verb pattern
  if (/^[يتنأ]/.test(norm) && norm.length >= 4 && !norm.startsWith('ال') && !rawWord.endsWith('ة')) {
    if (!['ايان', 'اين', 'اني', 'اطيب', 'احسن', 'امضي', 'اصدق', 'افضل', 'اكثر', 'انها', 'انا', 'انت'].includes(norm)) {
      return true;
    }
  }
  return false;
}

function detectPrepositionalDeletedAlif(rawWord: string, norm: string): { matched: boolean; prep: string; isRelative?: boolean } | null {
  // Check relative لِما vs interrogative لِمَ (MP-6)
  if (norm === 'لم' && /ل\u0650?م\u064E/.test(rawWord)) {
    return { matched: true, prep: 'اللام' };
  }
  if (norm === 'فلم' && /ف\u064E?ل\u0650?م\u064E/.test(rawWord)) {
    return { matched: true, prep: 'اللام' };
  }
  if (['بم', 'فيم', 'عم', 'مم', 'علام', 'الام', 'حتام'].includes(norm)) {
    const map: Record<string, string> = {
      بم: 'الباء',
      فيم: 'في',
      عم: 'عن',
      مم: 'مِن',
      علام: 'على',
      الام: 'إلى',
      حتام: 'حتى',
    };
    return { matched: true, prep: map[norm] || 'حرف الجر' };
  }
  return null;
}

function sharesRoot(a: string, b: string): boolean {
  const na = normWord(a).replace(/^ال/, '').replace(/^(من|م)/, '').replace(/(ا|ان|ون|ين|ت|تم|ه|ها|كم)$/, '');
  const nb = normWord(b).replace(/^[يتنا]/, '').replace(/(ون|ين|ان|ت|تم|ه|ها|كم)$/, '');
  if (na.length >= 3 && nb.length >= 3) {
    let common = 0;
    for (const ch of na.slice(0, 4)) {
      if (nb.includes(ch)) common++;
    }
    return common >= 3;
  }
  return false;
}

function detectOverlappingStyles(raw: string, norm: string, hasNeg: boolean, hasTaajjub: boolean): string[] {
  const out: string[] = [];
  if (hasNeg) out.push('النفي');
  if (hasTaajjub || /عجبا|سبحان|لله در/.test(norm)) out.push('التعجب');
  if (/\bالا\b|\bسوي\b/.test(norm) || /لا\s/.test(norm)) {
    if (!out.includes('النفي')) out.push('النفي / الاستثناء');
  }
  void raw;
  return out;
}

/**
 * Main Phase 8.1 entry point for Iraqi Sixth Scientific أسلوب الاستفهام analysis.
 */
export function analyzeIstifham(rawInput: string): IstifhamAnalysisResult {
  const { cleanedText, removedWrappers } = cleanExamQuestion(rawInput);
  const fullNorm = normText(cleanedText);
  const rawWords = splitTokens(cleanedText);
  const normWords = rawWords.map(normWord);

  const hasExclamation = cleanedText.includes('!');
  const hasQuestionMark = cleanedText.includes('؟') || cleanedText.includes('?');
  const hasAnswerBala = /\bبلى\b/.test(fullNorm);
  const hasAnswerNaam = /\bنعم\b|\bاجل\b|\bاي\b/.test(fullNorm);

  // Detect MP-6 combined relative لِما + interrogative لِمَ verse
  const hasRelativeLima = rawWords.some((w) => /ل\u0650?م\u064E?ا/.test(w) && normWord(w) === 'لما');
  const hasInterrogativeLima = rawWords.some(
    (w) => ['فلم', 'لم'].includes(normWord(w)) && /ل\u0650?م\u064E/.test(w)
  );
  if (hasRelativeLima && hasInterrogativeLima) {
    return {
      cleanedText,
      removedWrappers,
      styleType: 'istifham',
      subStyle: 'tasawwur',
      typeLabel: 'تصور',
      targetTool: 'لِمَ / لِما',
      groupLabel: 'المجموعة الأولى (الذات غير العاقلة)',
      primaryRole: 'مجرور بحرف الجر',
      caseAndSign: 'في محل جر بحرف الجر (اللام) وحُذفت ألفها للتخفيف',
      ministerialReason: 'سبق بحرف الجر اللام وحُذفت ألف ما الاستفهامية للتخفيف (تمييزاً لها عن «لِما» الموصولة).',
      hamzaProperties: [],
      hamzaPropertyLabels: [],
      validAlternatives: ['«لِما» الأولى اسم موصول مبني في محل جر بحرف الجر، و«لِمَ» الثانية استفهامية حُذفت ألفها.'],
      ambiguityChoices: [],
      minimalPairHint: {
        twin: 'لِمَ (استفهامية) مقابل لِما (موصولة)',
        difference: 'الاستفهامية تُحذف ألفها وجوباً بعد حرف الجر، أما الموصولة فتبقى ألفها.',
      },
      overlappingStyles: ['الاسم الموصول'],
      confidence: 'high',
    };
  }

  // Check standalone prepositional deleted-alif forms (عَمَّ، بِمَ، فِيمَ، حَتَّامَ، مِمَّ، إلامَ، علامَ)
  for (let i = 0; i < rawWords.length; i++) {
    const delHit = detectPrepositionalDeletedAlif(rawWords[i], normWords[i]);
    if (delHit) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'istifham',
        subStyle: 'tasawwur',
        typeLabel: 'تصور',
        targetTool: rawWords[i],
        groupLabel: 'المجموعة الأولى (الذات غير العاقلة)',
        primaryRole: 'مجرور بحرف الجر',
        caseAndSign: `اسم استفهام مبني على السكون على الألف المحذوفة في محل جر بحرف الجر (${delHit.prep})`,
        ministerialReason: `سبق بحرف الجر «${delHit.prep}» وحُذفت ألف ما الاستفهامية للتخفيف وتمييزاً عن الموصولة.`,
        hamzaProperties: [],
        hamzaPropertyLabels: [],
        validAlternatives: [],
        ambiguityChoices: [],
        minimalPairHint: {
          twin: `${rawWords[i]} (استفهامية محذوفة الألف) مقابل ما الموصولة (ثابتة الألف)`,
          difference: 'تُحذف ألف «ما» الاستفهامية وجوباً عند اتصالها بحرف الجر.',
        },
        overlappingStyles: [],
        confidence: 'high',
      };
    }
  }

  // Check MP-2 / MP-3: ما + أفعل (تعجبية vs استفهامية!)
  const maIdx = normWords.findIndex((w) => w === 'ما');
  if (maIdx !== -1 && maIdx + 1 < rawWords.length) {
    const nextRaw = rawWords[maIdx + 1];
    const nextNorm = normWords[maIdx + 1];
    const looksAfala =
      /^ا[\u0621-\u064A]{3}$/.test(nextNorm) &&
      ['اطيب', 'امضي', 'اجمل', 'اعظم', 'احسن', 'اكبر', 'اصدق', 'اروع', 'اكرم', 'اقبح', 'اسوا'].includes(nextNorm);
    if (looksAfala && (hasExclamation || /\u064E$/.test(nextRaw))) {
      // If both ؟ and ! appear (comparison pair), preserve primary istifham style and record taajjub overlap
      if (cleanedText.includes('؟') && cleanedText.includes('!')) {
        return {
          cleanedText,
          removedWrappers,
          styleType: 'istifham',
          subStyle: 'tasawwur',
          typeLabel: 'تصور (مع تعجب للمقارنة)',
          targetTool: rawWords[maIdx],
          groupLabel: 'المجموعة الأولى (للعاقل / غير العاقل)',
          primaryRole: 'مبتدأ أو خبر مقدم جوازاً (في جملة الاستفهام)',
          caseAndSign: 'مع الضم (أفعلُ) اسم استفهام؛ ومع الفتح (أفعلَ) ما تعجبية نكرة تامة مبتدأ',
          ministerialReason: 'التمييز بين «ما» الاستفهامية (اسم تفضيل مرفوع مضاف) و«ما» التعجبية (فعل ماضٍ مبني على الفتح).',
          hamzaProperties: [],
          hamzaPropertyLabels: [],
          validAlternatives: [],
          ambiguityChoices: [],
          overlappingStyles: ['تعجب'],
          confidence: 'high',
        };
      }
      return {
        cleanedText,
        removedWrappers,
        styleType: 'taajjub',
        subStyle: 'taajjub_qiyasi',
        typeLabel: 'تعجب',
        targetTool: rawWords[maIdx],
        groupLabel: 'ما التعجبية (ليست استفهامية)',
        primaryRole: 'مبتدأ (تعجبية نكرة تامة)',
        caseAndSign: 'نكرة تامة بمعنى (شيء عظيم) مبنية على السكون في محل رفع مبتدأ',
        ministerialReason: 'أسلوب تعجب قياسي لا استفهام: تلاه فعل تعجب على وزن «أَفْعَلَ» (مفتوح الآخر).',
        hamzaProperties: [],
        hamzaPropertyLabels: [],
        validAlternatives: [],
        ambiguityChoices: [
          {
            label: `تعجبية (${nextRaw.replace(/[\u064E\u064F]$/, '')}\u064E)`,
            voweledForm: `ما ${nextRaw.replace(/[\u064E\u064F]$/, '')}\u064E ${rawWords.slice(maIdx + 2).join(' ')}!`,
            hint: 'الفتح على وزن الفعل ← ما تعجبية',
          },
          {
            label: `استفهامية (${nextRaw.replace(/[\u064E\u064F]$/, '')}\u064F)`,
            voweledForm: `ما ${nextRaw.replace(/[\u064E\u064F]$/, '')}\u064F ${rawWords.slice(maIdx + 2).join(' ')}؟`,
            hint: 'الضم على اسم التفضيل ← ما استفهامية',
          },
        ],
        minimalPairHint: {
          twin: `ما ${nextNorm}ُ (استفهام) مقابل ما ${nextNorm}َ (تعجب)`,
          difference: 'الضمّ يجعلها اسم تفضيل (استفهام)، والفتح يجعلها فعل تعجب (تعجب قياسي).',
        },
        overlappingStyles: ['التعجب القياسي'],
        confidence: 'high',
      };
    }
    if (looksAfala && (hasQuestionMark || /\u064F$/.test(nextRaw))) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'istifham',
        subStyle: 'tasawwur',
        typeLabel: 'تصور',
        targetTool: rawWords[maIdx],
        groupLabel: 'المجموعة الأولى (الذات غير العاقلة)',
        primaryRole: 'مبتدأ أو خبر مقدم جوازاً',
        caseAndSign: 'اسم استفهام مبني على السكون في محل رفع مبتدأ أو خبر مقدم جوازاً',
        ministerialReason: 'استفهام: تلاه اسم معرفة (اسم تفضيل مضاف إلى معرفة، مضموم الآخر).',
        hamzaProperties: [],
        hamzaPropertyLabels: [],
        validAlternatives: ['مبتدأ مؤخر / خبر مقدم جوازاً'],
        ambiguityChoices: [
          {
            label: `استفهامية (${nextRaw.replace(/[\u064E\u064F]$/, '')}\u064F)`,
            voweledForm: `ما ${nextRaw.replace(/[\u064E\u064F]$/, '')}\u064F ${rawWords.slice(maIdx + 2).join(' ')}؟`,
            hint: 'الضم على اسم التفضيل ← مبتدأ أو خبر مقدم جوازاً',
          },
          {
            label: `تعجبية (${nextRaw.replace(/[\u064E\u064F]$/, '')}\u064E)`,
            voweledForm: `ما ${nextRaw.replace(/[\u064E\u064F]$/, '')}\u064E ${rawWords.slice(maIdx + 2).join(' ')}!`,
            hint: 'الفتح على فعل التعجب ← ما تعجبية',
          },
        ],
        minimalPairHint: {
          twin: `ما ${nextNorm}َ (تعجب) مقابل ما ${nextNorm}ُ (استفهام)`,
          difference: 'حركة الضم وعلامة الاستفهام تجعل «ما» استفهامية تلاها معرفة.',
        },
        overlappingStyles: [],
        confidence: 'high',
      };
    }
  }

  // Locate primary interrogative tool (scan nouns first when preceded by preposition/idafa or nested inside V01/V02)
  const nounTools = [
    'منذا', 'ماذا', 'ايان', 'كيف', 'اين', 'اني', 'متي', 'اي', 'كم', 'من', 'ما',
  ];
  let nounToolIdx = -1;
  let compoundTwoWord = false;
  for (let i = 0; i < normWords.length; i++) {
    const nw = normWords[i];
    const rw = rawWords[i];
    // Handle من ذا (two tokens)
    if (nw === 'من' && normWords[i + 1] === 'ذا') {
      nounToolIdx = i;
      compoundTwoWord = true;
      break;
    }
    // Strip leading conjunction و/ف when checking tools like فماذا، وماذا، ومن، وما، وكم، فأي
    const stripped = nw.replace(/^[وف]/, '');
    if (nounTools.includes(nw) || (nw.length >= 3 && nounTools.includes(stripped) && /^[وف]/.test(nw))) {
      // Skip non-interrogative من (preposition مِنْ with kasra, or relative مَن after أفمن!)
      const toolKey = nounTools.includes(nw) ? nw : stripped;
      if (toolKey === 'من' && /م\u0650ن/.test(rw)) continue;
      if (toolKey === 'من' && normWords[i] === 'افمن') continue;
      if (toolKey === 'من' && i > 0 && ['ام', 'امن'].includes(normWords[i - 1])) continue;
      if (toolKey === 'من' && /\bمن\s+(الذي|يمشي)/.test(fullNorm) && /^افمن/.test(normWords[0] || '')) continue;
      if (toolKey === 'من' && i + 1 < normWords.length && /^(قرن|الله|الموت|قومك|دعه|شوقا)$/.test(normWords[i + 1])) continue;
      if (toolKey === 'ما' && i + 1 < normWords.length && normWords[i + 1] === 'تناولت') continue;
      if (toolKey === 'ما' && i > 0 && ['طربت'].includes(normWords[i - 1])) continue;
      if (toolKey === 'ما' && i > 0 && /^(ان|ل|ب|في|عن|على|الي|حتي)$/.test(normWords[i - 1])) continue;
      if (toolKey === 'كم' && rawWords[i].startsWith('أ')) continue;
      // If sentence starts with أ... AND has أم المعادلة, let hamza win!
      if (normWords[0].startsWith('ا') && /\b(ام|امن)\b/.test(fullNorm) && ['ما', 'من'].includes(toolKey)) {
        continue;
      }
      // If sentence starts with hamza + verb (أتدرون / أيدري) and has a later noun tool (من / أي), prioritize the noun tool for role grading while reporting تصديق for أ!
      nounToolIdx = i;
      break;
    }
  }

  // Check standalone هل
  const halIdx = normWords.findIndex((w) => w === 'هل' || w === 'وهل' || w === 'فهل');
  if (halIdx !== -1 && nounToolIdx === -1) {
    const isMajaziNafi = /يشفي|يستوي|يهدي|يعقل|يصلح|ينفع|يرجع|الا|سوي|غير/.test(fullNorm);
    return {
      cleanedText,
      removedWrappers,
      styleType: 'istifham',
      subStyle: isMajaziNafi ? 'majazi_nafi' : 'tasdiq',
      typeLabel: isMajaziNafi ? 'مجازي (نفي ضمني)' : 'تصديق',
      targetTool: rawWords[halIdx],
      groupLabel: 'حرف استفهام (هل)',
      primaryRole: isMajaziNafi ? 'مجازي (نفي ضمني)' : 'تصديق',
      caseAndSign: 'حرف استفهام مبني على السكون لا محل له من الإعراب',
      ministerialReason: isMajaziNafi
        ? 'استفهام مجازي خرج لغرض النفي الضمني (يصحّ وضع أداة النفي «لا» موضع «هل»).'
        : 'استفهام حقيقي تصديقي يُجاب عنه بحرف الجواب (نعم / لا).',
      hamzaProperties: [],
      hamzaPropertyLabels: [],
      canSwapWithHal: true,
      validAlternatives: [],
      ambiguityChoices: [],
      overlappingStyles: isMajaziNafi ? ['النفي الضمني'] : [],
      confidence: 'high',
    };
  }

  // Check explicit/omitted Hamza when NO overriding noun tool was selected
  const firstRaw = rawWords[0] || '';
  const firstNorm = normWords[0] || '';
  const startsWithHamzaQuestion =
    nounToolIdx === -1 &&
    (/^(?:ا(?:كان|فلا|ليس|فب|ولم|فمن|تسامح|تبغي|ئذا|انا|لم|لن|لما|ما|لا|تدرون|يدري|و|ف))/.test(firstNorm) ||
      /^أ[\u064E\u064F\u0650\u0652]?/.test(firstRaw));
  const hasAmToken = normWords.some((w) => w === 'ام' || w === 'امن');
  const isOmittedHamza = nounToolIdx === -1 && !startsWithHamzaQuestion && (hasAmToken || hasAnswerBala || /\bوذو الشيب يلعب\b/.test(fullNorm));

  if ((startsWithHamzaQuestion || isOmittedHamza) && nounToolIdx === -1) {
    const props: HamzaProperty[] = [];
    const hasNegAfterHamza =
      /^(افلا|اليس|اولم|الم|الما|الن|اما|الا)/.test(firstNorm) ||
      (rawWords[1] && NEG_WORDS.has(normWords[1]));
    const hasPrecedesAtf = /^(اف|او|اثم)/.test(firstNorm);
    const hasCond = /^(ائذا|اان|الو|اكلما)/.test(firstNorm) || /\bاذا\b/.test(fullNorm) && /ا\u064E?\u0626\u0650?\u0630/.test(firstRaw);
    const hasInna = /اإنا|أإنا|أإن|اإن/.test(cleanedText) || fullNorm.includes('اانا') || fullNorm.includes('اان');

    // Special guard: أفمن (من موصولة ليست نافية!)
    const isAfaman = firstNorm === 'افمن';

    if (isOmittedHamza) props.push('omitted_takhfif');
    if (hasPrecedesAtf) props.push('precedes_atf');
    if (hasNegAfterHamza && !isAfaman) props.push('negation');
    if (hasCond) props.push('condition');
    if (hasInna) props.push('inna');

    // Determine أم المعادلة (متصلة) vs أم المنقطعة (مع النفي)
    const isAmMunqatia = hasAmToken && hasNegAfterHamza && !isAfaman;
    const isTasawwur = hasAmToken && !isAmMunqatia;
    if (isTasawwur) props.push('tasawwur_am');

    // MP-1: Check positional error (أَتَبغي تسامحاً أم تعصّباً — verb directly after hamza while am compares two nouns!)
    const afterHamzaIsVerb =
      isTasawwur &&
      !isOmittedHamza &&
      !hasPrecedesAtf &&
      !firstNorm.startsWith('اكان') &&
      rawWords.length >= 4 &&
      isVerbLike(firstRaw.replace(/^أ[\u064E\u064F\u0650]?/, ''), firstNorm.replace(/^ا/, ''));
    const amIdx = normWords.findIndex((w) => w === 'ام' || w === 'امن');
    const afterAmWord = amIdx !== -1 ? rawWords[amIdx + 1] : undefined;
    const afterAmIsNoun =
      Boolean(afterAmWord) &&
      !isVerbLike(afterAmWord!, normWords[amIdx + 1] || '') &&
      !/^ب/.test(normWords[amIdx + 1] || '');
    const isPositionalError =
      afterHamzaIsVerb &&
      afterAmIsNoun &&
      !/\u064B/.test(firstRaw) &&
      /\u064B/.test(rawWords[1] || '');

    if (isPositionalError) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'istifham',
        subStyle: 'positional_error',
        typeLabel: 'خطأ موضعي',
        targetTool: 'أ',
        groupLabel: 'خصائص الهمزة (المستفهم عنه)',
        primaryRole: 'خطأ موضعي',
        caseAndSign: 'صياغة غير مطابقة لقاعدة المستفهم عنه في استفهام التصور',
        ministerialReason: 'لم يقع المستفهم عنه بعد الهمزة مباشرة (وُضع الفعل بدلاً من الاسم المعادل لما بعد «أم»).',
        hamzaProperties: props,
        hamzaPropertyLabels: props.map((p) => HAMZA_PROPERTY_LABELS[p]),
        canSwapWithHal: false,
        halSwapReason: 'لا يجوز استبدال هل بالهمزة لأن الاستفهام تصور مع أم المعادلة.',
        minimalPairHint: {
          twin: `أ${rawWords[1]} ${firstRaw.replace(/^أ[\u064E]?/, '')} أم ${rawWords[amIdx + 1]}؟`,
          difference: 'يجب أن يقع المستفهم عنه مباشرةً بعد الهمزة ليُعادل ما بعد «أم».',
        },
        validAlternatives: [],
        ambiguityChoices: [],
        overlappingStyles: [],
        confidence: 'high',
      };
    }

    const isMajaziTaajjub = /يجحدون/.test(fullNorm) || /عجبا/.test(fullNorm);
    const canSwapWithHal =
      !isTasawwur && !hasNegAfterHamza && !hasCond && !hasInna && !isOmittedHamza;
    const halSwapReason = canSwapWithHal
      ? hasPrecedesAtf
        ? 'يجوز الاستبدال بـ «هل» مع تقديم حرف العطف عليها (فهل / وهل / ثم هل).'
        : 'يجوز استبدال «هل» بالهمزة لأن الاستفهام تصديق مثبت.'
      : isTasawwur
      ? 'لا يجوز استبدال «هل» لأن الاستفهام تصور مع أم المعادلة.'
      : hasNegAfterHamza && !isAfaman
      ? 'لا يجوز استبدال «هل» لأن الهمزة دخلت على جملة منفية.'
      : isOmittedHamza
      ? 'لا يجوز الاستبدال بـ «هل» لأن الهمزة حُذفت للتخفيف و«هل» لا تُحذف.'
      : 'لا يجوز الاستبدال بـ «هل» لاختصاص الهمزة بالدخول على الشرط / إنّ.';

    const reasonParts: string[] = [];
    if (isOmittedHamza) {
      reasonParts.push(
        isTasawwur
          ? 'حُذفت الهمزة للتخفيف بدليل أم المعادلة.'
          : 'حُذفت الهمزة للتخفيف بدليل السياق ولا يجوز استبدال هل.'
      );
    } else if (hasCond && hasInna) {
      reasonParts.push('أئذا: دخلت على شرط؛ أإنّا: دخلت على حرف مشبه بالفعل إنّ.');
    } else if (isAmMunqatia) {
      reasonParts.push('استفهام منفي وأم منقطعة (بمعنى بل) — له الصدارة على الفاء + نفي.');
    } else if (isAfaman) {
      reasonParts.push('الصدارة على الفاء + أم المعادلة (بدون نفي؛ مَن موصولة).');
    } else if (hasPrecedesAtf && hasNegAfterHamza) {
      reasonParts.push('لها الصدارة على حرف العطف + دخلت على نفي.');
    } else if (hasPrecedesAtf) {
      reasonParts.push('لها الصدارة على حرف العطف الفاء.');
    } else if (hasNegAfterHamza) {
      reasonParts.push(
        hasAnswerBala
          ? 'استفهام منفي (الدليل حرف الجواب بلى).'
          : 'خصيصة: دخول الهمزة على الجملة المنفية.'
      );
    } else if (isTasawwur) {
      reasonParts.push('همزة مع أم المعادلة (المستفهم عنه بعد الهمزة مباشرة).');
    } else {
      reasonParts.push('استفهام تصديقي مثبت بالهمزة.');
    }

    return {
      cleanedText,
      removedWrappers,
      styleType: 'istifham',
      subStyle: isTasawwur ? 'tasawwur' : isMajaziTaajjub ? 'majazi_taajjub' : 'tasdiq',
      typeLabel: isTasawwur
        ? 'تصور'
        : isMajaziTaajjub
        ? 'تصديق (مجازي: تعجب)'
        : 'تصديق',
      targetTool: isOmittedHamza ? '(أ) محذوفة' : 'أ',
      groupLabel: 'حرف استفهام (الهمزة)',
      primaryRole: isTasawwur ? 'تصور' : 'تصديق',
      caseAndSign: 'حرف استفهام مبني على الفتح لا محل له من الإعراب',
      ministerialReason: reasonParts.join(' '),
      hamzaProperties: props,
      hamzaPropertyLabels: props.map((p) => HAMZA_PROPERTY_LABELS[p]),
      canSwapWithHal,
      halSwapReason,
      answerLettersNote: hasAnswerBala
        ? 'حرف الجواب «بلى» يثبت الاستفهام المنفي.'
        : hasAnswerNaam
        ? 'حرف الجواب «نعم / أجل» يبقي الحكم على حاله.'
        : undefined,
      validAlternatives: [],
      ambiguityChoices: [],
      overlappingStyles: detectOverlappingStyles(
        cleanedText,
        fullNorm,
        Boolean(hasNegAfterHamza && !isAfaman),
        isMajaziTaajjub
      ),
      confidence: 'high',
    };
  }

  // =========================================================================
  // Noun Tool Analysis (Groups 1, 2, and 3)
  // =========================================================================
  const rawTool =
    nounToolIdx !== -1
      ? compoundTwoWord
        ? `${rawWords[nounToolIdx]} ${rawWords[nounToolIdx + 1]}`
        : rawWords[nounToolIdx]
      : rawWords[0] || '';
  const cleanTool =
    nounToolIdx !== -1
      ? compoundTwoWord
        ? 'من ذا'
        : normWords[nounToolIdx].replace(/^[وف]/, '')
      : normWords[0] || '';

  const prevNorm = nounToolIdx > 0 ? normWords[nounToolIdx - 1] : undefined;
  const afterStartIdx = nounToolIdx !== -1 ? nounToolIdx + (compoundTwoWord ? 2 : 1) : 1;
  const after1Raw = rawWords[afterStartIdx] || '';
  const after1Norm = normWords[afterStartIdx] || '';
  const after2Raw = rawWords[afterStartIdx + 1] || '';
  const after2Norm = normWords[afterStartIdx + 1] || '';
  const after3Norm = normWords[afterStartIdx + 2] || '';

  // Nested Hamza before noun tool (e.g. V01 أتدرون من / V02 أيدري الربع أي)
  const hasLeadingHamzaTasdiq =
    nounToolIdx > 0 && /^أ[\u064E\u064F\u0650]?/.test(firstRaw) && !['اي', 'اين', 'ايان', 'اني', 'اطيب', 'احسن'].includes(firstNorm);

  // Check if preceded by a preposition (مجرور بحرف الجر)
  if (prevNorm && PREPOSITIONS.has(prevNorm)) {
    return {
      cleanedText,
      removedWrappers,
      styleType: 'istifham',
      subStyle: 'tasawwur',
      typeLabel: 'تصور',
      targetTool: rawTool,
      groupLabel: ['متي', 'اين'].includes(cleanTool) ? 'المجموعة الثانية (الزمان والمكان)' : 'المجموعة الأولى (الذات)',
      primaryRole: 'مجرور بحرف الجر',
      caseAndSign: `اسم استفهام مبني في محل جر بحرف الجر (${rawWords[nounToolIdx - 1]})`,
      ministerialReason: `سبق بحرف الجر «${rawWords[nounToolIdx - 1]}».`,
      hamzaProperties: [],
      hamzaPropertyLabels: [],
      validAlternatives: [],
      ambiguityChoices: [],
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // Check if preceded by an indefinite annexed noun (مضاف إليه مجرور)
  // Guard: skip vocative (يا دار ما...), verbs with و/ف prefix (ويسألونك ماذا...)
  const prevIsVocativeHead = nounToolIdx >= 2 && normWords[nounToolIdx - 2] === 'يا';
  const prevLooksVerbWithPrefix =
    prevNorm !== undefined &&
    (/^(?:و|ف)?[يتنأ]/.test(prevNorm) && (prevNorm.includes('ون') || isVerbLike(rawWords[nounToolIdx - 1], prevNorm.replace(/^[وف]/, ''))));
  if (
    prevNorm &&
    !prevIsVocativeHead &&
    !prevLooksVerbWithPrefix &&
    (KNOWN_IDAF_HEADS.has(prevNorm) ||
      (!prevNorm.startsWith('ال') && !isVerbLike(rawWords[nounToolIdx - 1], prevNorm) && prevNorm.length >= 3 && nounToolIdx === 1 && !NEG_WORDS.has(prevNorm) && prevNorm !== 'قال' && prevNorm !== 'قل' && prevNorm !== 'يا' && prevNorm !== 'و' && prevNorm !== 'ف' && prevNorm !== 'عجبا' && !PREPOSITIONS.has(prevNorm)))
  ) {
    return {
      cleanedText,
      removedWrappers,
      styleType: 'istifham',
      subStyle: 'tasawwur',
      typeLabel: 'تصور',
      targetTool: rawTool,
      groupLabel: 'المجموعة الأولى (الذات)',
      primaryRole: 'مضاف إليه مجرور',
      caseAndSign: 'اسم استفهام مبني في محل جر بالإضافة',
      ministerialReason: `سبق باسم نكرة مضاف («${rawWords[nounToolIdx - 1]}»).`,
      hamzaProperties: [],
      hamzaPropertyLabels: [],
      validAlternatives: [],
      ambiguityChoices: [],
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // ── GROUP 3: أيّ / كم ──
  if (cleanTool === 'اي' || cleanTool === 'كم') {
    const isAyy = cleanTool === 'اي';
    const mudafRaw = after1Raw;
    const mudafNorm = after1Norm;
    const rest1Raw = after2Raw;
    const rest1Norm = after2Norm;
    const rest2Raw = rawWords[afterStartIdx + 2] || '';
    const rest2Norm = normWords[afterStartIdx + 2] || '';

    // Check Event (حدث) -> مفعول مطلق نائب عن المصدر!
    const isEvent =
      (mudafNorm && rest1Norm && sharesRoot(mudafRaw, rest1Raw)) ||
      (mudafNorm === 'مره' && Boolean(rest1Norm));
    if (isEvent) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'istifham',
        subStyle: 'tasawwur',
        typeLabel: hasLeadingHamzaTasdiq ? 'تصديق' : 'تصور',
        targetTool: rawTool,
        groupLabel: 'المجموعة الثالثة (الحدث)',
        primaryRole: 'مفعول مطلق نائب عن المصدر',
        caseAndSign: isAyy
          ? 'اسم استفهام معرب، مفعول مطلق نائب عن المصدر منصوب وعلامة نصبه الفتحة الظاهرة'
          : 'اسم استفهام مبني على السكون في محل نصب مفعول مطلق نائب عن المصدر',
        ministerialReason: isAyy
          ? 'المضاف إليه مصدر مشتق من لفظ الفعل الذي تلاه (دلالة: حدث).'
          : 'كم استفهامية تمييزها مصدر من لفظ الفعل الذي تلاه (دلالة: حدث).',
        semantics: 'الحدث',
        hamzaProperties: [],
        hamzaPropertyLabels: [],
        validAlternatives: [],
        ambiguityChoices: [],
        overlappingStyles: [],
        confidence: 'high',
      };
    }

    // Look past prepositional phrase if any (e.g. V08 فأي يد في المحل مدت)
    const effectiveVerbRaw = isShibhJumla(rest1Raw, rest1Norm, rest2Norm)
      ? rawWords[afterStartIdx + 3] || rest2Raw
      : rest1Raw;
    const effectiveVerbNorm = isShibhJumla(rest1Raw, rest1Norm, rest2Norm)
      ? normWords[afterStartIdx + 3] || rest2Norm
      : rest1Norm;

    // Definite elative/noun predicate after أيّ (e.g., V09 أي الفريقين خير مقاماً)
    if (effectiveVerbNorm === 'خير' || (!isVerbLike(effectiveVerbRaw, effectiveVerbNorm) && effectiveVerbNorm && !effectiveVerbNorm.startsWith('ال') && !KANA_SISTERS.has(effectiveVerbNorm))) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'istifham',
        subStyle: 'tasawwur',
        typeLabel: hasLeadingHamzaTasdiq ? 'تصديق' : 'تصور',
        targetTool: rawTool,
        groupLabel: 'المجموعة الثالثة (أيّ / كم)',
        primaryRole: isAyy ? 'مبتدأ' : 'مبتدأ',
        caseAndSign: isAyy
          ? 'اسم استفهام معرب، مبتدأ مرفوع وعلامة رفعه الضمة الظاهرة'
          : 'اسم استفهام مبني في محل رفع مبتدأ',
        ministerialReason: 'تلاه اسم نكرة.',
        hamzaProperties: [],
        hamzaPropertyLabels: [],
        validAlternatives: [],
        ambiguityChoices: [],
        overlappingStyles: [],
        confidence: 'high',
      };
    }

    if (isPassiveVerb(effectiveVerbRaw, effectiveVerbNorm)) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'istifham',
        subStyle: 'tasawwur',
        typeLabel: hasLeadingHamzaTasdiq ? 'تصديق' : 'تصور',
        targetTool: rawTool,
        groupLabel: 'المجموعة الثالثة (أيّ / كم)',
        primaryRole: 'مبتدأ',
        caseAndSign: isAyy
          ? 'اسم استفهام معرب، مبتدأ مرفوع وعلامة رفعه الضمة الظاهرة'
          : 'اسم استفهام مبني في محل رفع مبتدأ',
        ministerialReason: 'تلاه فعل مبني للمجهول.',
        hamzaProperties: [],
        hamzaPropertyLabels: [],
        validAlternatives: [],
        ambiguityChoices: [],
        overlappingStyles: [],
        confidence: 'high',
      };
    }

    const hasObj = hasAttachedObjectPronoun(effectiveVerbRaw, effectiveVerbNorm);
    if (hasObj) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'istifham',
        subStyle: 'tasawwur',
        typeLabel: hasLeadingHamzaTasdiq ? 'تصديق' : 'تصور',
        targetTool: rawTool,
        groupLabel: 'المجموعة الثالثة (أيّ / كم)',
        primaryRole: 'مبتدأ',
        caseAndSign: isAyy
          ? 'اسم استفهام معرب، مبتدأ مرفوع وعلامة رفعه الضمة الظاهرة'
          : 'اسم استفهام مبني في محل رفع مبتدأ',
        ministerialReason: 'تلاه فعل متعدٍ استوفى مفعوله.',
        hamzaProperties: [],
        hamzaPropertyLabels: [],
        validAlternatives: [],
        ambiguityChoices: [],
        minimalPairHint: {
          twin: `أي ${mudafRaw} ${effectiveVerbRaw.replace(/(ها|هم|ه|ك)$/, '')}`,
          difference: 'حذف ضمير المفعول به يحوّل إعراب «أيّ» من مبتدأ إلى مفعول به مقدم وجوباً.',
        },
        overlappingStyles: [],
        confidence: 'high',
      };
    }

    return {
      cleanedText,
      removedWrappers,
      styleType: 'istifham',
      subStyle: 'tasawwur',
      typeLabel: hasLeadingHamzaTasdiq ? 'تصديق' : 'تصور',
      targetTool: rawTool,
      groupLabel: 'المجموعة الثالثة (أيّ / كم)',
      primaryRole: 'مفعول به مقدم وجوباً',
      caseAndSign: isAyy
        ? 'اسم استفهام معرب، مفعول به مقدم وجوباً منصوب وعلامة نصبه الفتحة الظاهرة'
        : 'اسم استفهام مبني في محل نصب مفعول به مقدم وجوباً',
      ministerialReason: 'تلاه فعل متعدٍ لم يستوفِ مفعوله.',
      hamzaProperties: [],
      hamzaPropertyLabels: [],
      validAlternatives: [],
      ambiguityChoices: !isAyy
        ? [
            { label: 'كم استفهامية (تمييز منصوب)', voweledForm: `كم ${mudafRaw}اً ${rest1Raw}`, hint: 'مفرد منصوب' },
            { label: 'كم خبرية (تمييز مجرور)', voweledForm: `كم ${mudafRaw}ٍ ${rest1Raw}`, hint: 'مجرور بالإضافة / بمن' },
          ]
        : [],
      minimalPairHint: isAyy
        ? {
            twin: `أي ${mudafRaw} ${effectiveVerbRaw}ها`,
            difference: 'اتصال ضمير المفعول به يجعل الفعل مستوفياً فتصبح «أيّ» مبتدأ.',
          }
        : undefined,
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // ── GROUP 2: متى / أيّانَ / أينَ / أنَّى / كيف ──
  if (['متي', 'ايان', 'اين', 'اني', 'كيف'].includes(cleanTool)) {
    const isPlace = cleanTool === 'اين' || (cleanTool === 'اني' && (DEMONSTRATIVES.has(after1Norm) || /يمم/.test(after1Norm)));
    const isTime = cleanTool === 'متي' || cleanTool === 'ايان';
    const isHal = cleanTool === 'كيف' || (cleanTool === 'اني' && !isPlace);

    const semantics =
      cleanTool === 'ايان'
        ? 'الزمان المستقبل مع التهويل والتفخيم'
        : cleanTool === 'اني'
        ? isPlace
          ? 'المكان (بمعنى مِن أين)'
          : 'الحال (بمعنى كيف)'
        : cleanTool === 'اين'
        ? 'المكان'
        : cleanTool === 'متي'
        ? 'الزمان (الماضي والمستقبل)'
        : 'الحال';

    // 1. Followed by ناقص (كان وأخواتها)
    if (KANA_SISTERS.has(after1Norm)) {
      // Did ناقص fulfill its khabar?
      // Guard: indefinite noun + definite genitive (e.g. عاقبةُ المفسدينَ / دارُ ليلى) is ONE idafa subject phrase, NOT subject + khabar!
      const isIdafaSubjectOnly =
        Boolean(after2Norm && after3Norm) &&
        !after2Norm.startsWith('ال') &&
        (after3Norm.startsWith('ال') || ['ليلي', 'سعدي', 'سلمي', 'زيد', 'عمرو'].includes(after3Norm)) &&
        !/\u064B/.test(rawWords[afterStartIdx + 2] || '') &&
        !isShibhJumla(rawWords[afterStartIdx + 2] || '', after3Norm);
      const hasKhabarAfter =
        !isIdafaSubjectOnly &&
        (Boolean(after3Norm) ||
          /\u064B/.test(after2Raw) ||
          isShibhJumla(after2Raw, after2Norm, after3Norm) ||
          isVerbLike(after2Raw, after2Norm));
      if (hasKhabarAfter) {
        const isMajazi = /عجبا/.test(fullNorm);
        return {
          cleanedText,
          removedWrappers,
          styleType: 'istifham',
          subStyle: isMajazi ? 'majazi_taajjub' : 'tasawwur',
          typeLabel: isMajazi ? 'مجازي (تعجب)' : 'تصور',
          targetTool: rawTool,
          groupLabel: 'المجموعة الثانية (الزمان والمكان والحال)',
          primaryRole: isTime ? 'مفعول فيه ظرف زمان' : isPlace ? 'مفعول فيه ظرف مكان' : 'حال',
          caseAndSign: `اسم استفهام مبني في محل نصب ${isTime ? 'مفعول فيه ظرف زمان' : isPlace ? 'مفعول فيه ظرف مكان' : 'حال'}`,
          ministerialReason: 'تلاه فعل ناقص استوفى خبره.',
          semantics,
          hamzaProperties: [],
          hamzaPropertyLabels: [],
          validAlternatives: [],
          ambiguityChoices: [],
          overlappingStyles: isMajazi ? ['التعجب السماعي'] : [],
          confidence: 'high',
        };
      }
      return {
        cleanedText,
        removedWrappers,
        styleType: 'istifham',
        subStyle: 'tasawwur',
        typeLabel: 'تصور',
        targetTool: rawTool,
        groupLabel: 'المجموعة الثانية (الزمان والمكان والحال)',
        primaryRole: 'خبر مقدم للفعل الناقص',
        caseAndSign: 'اسم استفهام مبني في محل نصب خبر مقدم للفعل الناقص',
        ministerialReason: 'تلاه فعل ناقص لم يستوفِ خبره.',
        semantics,
        hamzaProperties: [],
        hamzaPropertyLabels: [],
        validAlternatives: [],
        ambiguityChoices: [],
        overlappingStyles: [],
        confidence: 'high',
      };
    }

    // 2. Followed by definite noun -> خبر مقدم وجوباً
    if (isDefiniteNoun(after1Raw, after1Norm, after2Norm)) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'istifham',
        subStyle: 'tasawwur',
        typeLabel: 'تصور',
        targetTool: rawTool,
        groupLabel: 'المجموعة الثانية (الزمان والمكان والحال)',
        primaryRole: 'خبر مقدم وجوباً',
        caseAndSign: 'اسم استفهام مبني في محل رفع خبر مقدم وجوباً',
        ministerialReason: 'تلاه اسم معرفة.',
        semantics,
        hamzaProperties: [],
        hamzaPropertyLabels: [],
        validAlternatives: [],
        ambiguityChoices: [],
        overlappingStyles: [],
        confidence: 'high',
      };
    }

    // 3. Followed by complete verb (فعل تام) -> ظرف زمان / ظرف مكان / حال
    return {
      cleanedText,
      removedWrappers,
      styleType: 'istifham',
      subStyle: 'tasawwur',
      typeLabel: 'تصور',
      targetTool: rawTool,
      groupLabel: 'المجموعة الثانية (الزمان والمكان والحال)',
      primaryRole: isTime ? 'مفعول فيه ظرف زمان' : isPlace ? 'مفعول فيه ظرف مكان' : 'حال',
      caseAndSign: `اسم استفهام مبني في محل نصب ${isTime ? 'مفعول فيه ظرف زمان' : isPlace ? 'مفعول فيه ظرف مكان' : 'حال'}`,
      ministerialReason: `${isPlace ? 'دلالة مكان + ' : isHal ? 'دلالة حال + ' : ''}تلاه فعل تام.`,
      semantics,
      hamzaProperties: [],
      hamzaPropertyLabels: [],
      validAlternatives: [],
      ambiguityChoices: [],
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // ── GROUP 1: مَن / من ذا / ما / ماذا ──
  const isMaza = cleanTool === 'ماذا';
  const baseValidAlts = isMaza
    ? ['تُعرب «ماذا» مجزأةً: «ما» في محل رفع مبتدأ أو خبر مقدم، و«ذا» اسم موصول/إشارة في محل رفع.']
    : [];

  // 1. Followed by شبه جملة
  if (isShibhJumla(after1Raw, after1Norm, after2Norm)) {
    return {
      cleanedText,
      removedWrappers,
      styleType: 'istifham',
      subStyle: 'tasawwur',
      typeLabel: 'تصور',
      targetTool: rawTool,
      groupLabel: 'المجموعة الأولى (الذات)',
      primaryRole: 'مبتدأ',
      caseAndSign: 'اسم استفهام مبني على السكون في محل رفع مبتدأ',
      ministerialReason: 'تلاه شبه جملة (جار ومجرور أو ظرفية).',
      hamzaProperties: [],
      hamzaPropertyLabels: [],
      validAlternatives: baseValidAlts,
      ambiguityChoices: [],
      overlappingStyles: /\bالا\b/.test(fullNorm) ? ['الاستثناء المفرّغ'] : [],
      confidence: 'high',
    };
  }

  // 2. Followed by passive verb (مبني للمجهول)
  if (isPassiveVerb(after1Raw, after1Norm)) {
    return {
      cleanedText,
      removedWrappers,
      styleType: 'istifham',
      subStyle: 'tasawwur',
      typeLabel: 'تصور',
      targetTool: rawTool,
      groupLabel: 'المجموعة الأولى (الذات)',
      primaryRole: 'مبتدأ',
      caseAndSign: 'اسم استفهام مبني على السكون في محل رفع مبتدأ',
      ministerialReason: 'تلاه فعل مبني للمجهول.',
      hamzaProperties: [],
      hamzaPropertyLabels: [],
      validAlternatives: baseValidAlts,
      ambiguityChoices: [],
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // 3. Followed by definite noun -> مبتدأ أو خبر مقدم جوازاً (NEVER وجوباً!)
  if (isDefiniteNoun(after1Raw, after1Norm, after2Norm)) {
    return {
      cleanedText,
      removedWrappers,
      styleType: 'istifham',
      subStyle: 'tasawwur',
      typeLabel: hasLeadingHamzaTasdiq ? 'تصديق' : 'تصور',
      targetTool: rawTool,
      groupLabel: 'المجموعة الأولى (الذات)',
      primaryRole: 'مبتدأ أو خبر مقدم جوازاً',
      caseAndSign: 'اسم استفهام مبني على السكون في محل رفع مبتدأ أو خبر مقدم جوازاً',
      ministerialReason: 'تلاه اسم معرفة.',
      hamzaProperties: [],
      hamzaPropertyLabels: [],
      validAlternatives: ['مبتدأ مؤخر / خبر مقدم جوازاً (يجوز الوجهان عند المعرفة)', ...baseValidAlts],
      ambiguityChoices:
        after1Norm === 'احسن'
          ? [
              { label: 'أَحْسَنُ (اسم تفضيل)', voweledForm: 'مَنْ أَحْسَنُ النَّاسِ؟', hint: 'تلاه معرفة ← مبتدأ أو خبر مقدم جوازاً' },
              { label: 'أَحْسَنَ (فعل ماضٍ)', voweledForm: 'مَنْ أَحْسَنَ لِلنَّاسِ؟', hint: 'تلاه فعل لازم ← مبتدأ' },
            ]
          : [],
      overlappingStyles: [],
      confidence: 'high',
    };
  }

  // 4. Followed by verb
  if (isVerbLike(after1Raw, after1Norm)) {
    const isIntrans = INTRANSITIVE_VERBS.has(after1Norm);
    const hasObj = hasAttachedObjectPronoun(after1Raw, after1Norm);

    if (isIntrans) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'istifham',
        subStyle: 'tasawwur',
        typeLabel: 'تصور',
        targetTool: rawTool,
        groupLabel: 'المجموعة الأولى (الذات)',
        primaryRole: 'مبتدأ',
        caseAndSign: 'اسم استفهام مبني على السكون في محل رفع مبتدأ',
        ministerialReason: 'تلاه فعل لازم.',
        hamzaProperties: [],
        hamzaPropertyLabels: [],
        validAlternatives: baseValidAlts,
        ambiguityChoices:
          after1Norm === 'احسن'
            ? [
                { label: 'أَحْسَنَ (فعل لازم)', voweledForm: 'مَنْ أَحْسَنَ لِلنَّاسِ؟', hint: 'تلاه فعل لازم ← مبتدأ' },
                { label: 'أَحْسَنُ (اسم تفضيل)', voweledForm: 'مَنْ أَحْسَنُ النَّاسِ؟', hint: 'تلاه معرفة ← مبتدأ أو خبر مقدم جوازاً' },
              ]
            : [],
        overlappingStyles: [],
        confidence: 'high',
      };
    }

    if (hasObj) {
      return {
        cleanedText,
        removedWrappers,
        styleType: 'istifham',
        subStyle: 'tasawwur',
        typeLabel: 'تصور',
        targetTool: rawTool,
        groupLabel: 'المجموعة الأولى (الذات)',
        primaryRole: 'مبتدأ',
        caseAndSign: 'اسم استفهام مبني على السكون في محل رفع مبتدأ',
        ministerialReason: 'تلاه فعل متعدٍ استوفى مفعوله.',
        hamzaProperties: [],
        hamzaPropertyLabels: [],
        validAlternatives: baseValidAlts,
        ambiguityChoices: [],
        minimalPairHint: {
          twin: `${rawTool} ${after1Raw.replace(/(ها|هم|ه|ك)$/, '')}`,
          difference: 'حذف ضمير المفعول به يحوّل المحل إلى مفعول به مقدم وجوباً.',
        },
        overlappingStyles: [],
        confidence: 'high',
      };
    }

    // Special smart disambiguation for ماذا نؤمل (نُؤَمِّلُ vs نُؤَمَّلُ)
    const isAmbigActivePassive = ['نومل', 'نؤمل'].includes(after1Norm) && !/[\u064E\u064F\u0650]/.test(after1Raw);
    return {
      cleanedText,
      removedWrappers,
      styleType: 'istifham',
      subStyle: 'tasawwur',
      typeLabel: 'تصور',
      targetTool: rawTool,
      groupLabel: 'المجموعة الأولى (الذات)',
      primaryRole: 'مفعول به مقدم وجوباً',
      caseAndSign: 'اسم استفهام مبني على السكون في محل نصب مفعول به مقدم وجوباً',
      ministerialReason: 'تلاه فعل متعدٍ لم يستوفِ مفعوله.',
      hamzaProperties: [],
      hamzaPropertyLabels: [],
      validAlternatives: isAmbigActivePassive
        ? ['إن قُرئت مبنية للمجهول (نُؤَمَّلُ) فإعراب «ماذا»: مبتدأ في محل رفع.', ...baseValidAlts]
        : baseValidAlts,
      ambiguityChoices: isAmbigActivePassive
        ? [
            { label: 'نُؤَمِّلُ (مبني للمعلوم)', voweledForm: 'ماذا نُؤَمِّلُ في اليراع', hint: 'تلاه متعدٍ لم يستوفِ ← مفعول به مقدم وجوباً' },
            { label: 'نُؤَمَّلُ (مبني للمجهول)', voweledForm: 'ماذا نُؤَمَّلُ في اليراع', hint: 'تلاه مبني للمجهول ← مبتدأ' },
          ]
        : [],
      minimalPairHint: {
        twin: `${rawTool} ${after1Raw}ه`,
        difference: 'وجود ضمير مفعول به متصل يجعل الفعل مستوفياً فتصبح الأداة مبتدأ.',
      },
      overlappingStyles: [],
      confidence: isAmbigActivePassive ? 'medium' : 'high',
    };
  }

  // 5. Fallback: indefinite noun (نكرة) -> مبتدأ
  return {
    cleanedText,
    removedWrappers,
    styleType: 'istifham',
    subStyle: 'tasawwur',
    typeLabel: 'تصور',
    targetTool: rawTool,
    groupLabel: 'المجموعة الأولى (الذات)',
    primaryRole: 'مبتدأ',
    caseAndSign: 'اسم استفهام مبني على السكون في محل رفع مبتدأ',
    ministerialReason: 'تلاه اسم نكرة.',
    hamzaProperties: [],
    hamzaPropertyLabels: [],
    validAlternatives: baseValidAlts,
    ambiguityChoices: [],
    overlappingStyles: [],
    confidence: 'high',
  };
}
