import { normalizeArabic } from '../arabicNormalize';
import {
  CLOSED_CLASS_MAP,
  DIPTOTE_SET,
  FIVE_NOUNS_MAP,
  NON_HUMAN_PLURAL_SET,
  OPEN_LEXICON_MAP,
  PROTECTED_TA_NOUNS,
  PURPOSE_VERBAL_NOUNS,
  UNMARKED_FEMININE_SET,
  VERBAL_NOUN_SET,
  type Animacy,
  type ClosedClassEntry,
  type OpenLexiconEntry,
  type Transitivity,
} from './lexiconTables';

export type NumberCategory =
  | 'singular'
  | 'dual'
  | 'sound_masc_plural'
  | 'sound_fem_plural'
  | 'unknown';

export type NounSubtype = 'regular' | 'maqsur' | 'manqus' | 'five_nouns';

export type WeakVerbType =
  | 'none'
  | 'past_alif'        // اشترى, مشى, دعا
  | 'past_alif_ta'     // رأت, اشترت, مشت (تاء التأنيث بعد ألف محذوفة)
  | 'present_alif'     // يسعى, يرى, يخشى
  | 'present_waw_ya'   // يدعو, يمشي, يشتري
  | 'jussive_apocopated'; // يمشِ, يدعُ, يسعَ, يرَ

export interface ProcliticSegment {
  text: string;
  normalized: string;
  role: 'conjunction' | 'preposition' | 'definite';
  label: string;
}

export interface EncliticSegment {
  text: string;
  normalized: string;
  role: 'pronoun_possessive_or_obj' | 'subject_pronoun' | 'feminine_ta' | 'verb_ending' | 'prevention_nun';
  label: string;
}

export interface MorphAnalysis {
  rawSurface: string;
  normalized: string;
  proclitics: ProcliticSegment[];
  stem: string;
  enclitics: EncliticSegment[];
  hasDefiniteAl: boolean;
  hasPrepositionPrefix: boolean;
  hasConjunctionPrefix: boolean;
  numberCategory: NumberCategory;
  nounSubtype: NounSubtype;
  fiveNounCase?: 'nominative' | 'accusative' | 'genitive';
  isDiptote: boolean;
  diptoteReason?: string;
  hasTanweenFath: boolean;
  hasTanweenDamm: boolean;
  hasTanweenKasr: boolean;
  /** True when word ends with unvocalized accusative tanween alif heuristic (e.g. جميلا) */
  looksAccusativeTanweenAlif: boolean;
  /** True when form is a present-tense verb */
  isInferredPresentVerb: boolean;
  inferredPresentPrefix?: string;
  isFiveVerbs: boolean;
  weakVerbType: WeakVerbType;
  /** True when word is a past verb with feminine تاء التأنيث الساكنة (e.g. رأت, قرأت) */
  hasFeminineTa: boolean;
  /** True when a noun is made definite by an attached possessive pronoun (معرّف بالإضافة) */
  isDefiniteByIdafa: boolean;
  /** True when word is a derived participle / state word (hal/na't cue) */
  isDerivedParticiple: boolean;
  /** True when word is a non-human plural (behaves as f-sg for agreement) */
  isNonHumanPlural: boolean;
  /** True when word is a singular imperative verb (e.g., اكتب, اقرأ, اجتهد) */
  isImperativeVerb: boolean;
  /** True ONLY when explicit vocalization marks passive voice (كُتِبَ / يُكْتَبُ) */
  isPassiveVoice: boolean;
  /** True when word is a verbal noun (مصدر) usable as مفعول مطلق */
  isVerbalNoun: boolean;
  /** True when word is a common purpose verbal noun (مفعول لأجله) */
  isPurposeNoun: boolean;
  /** True when word was recognized by morphological pattern rather than lexicon */
  inferredByPattern: boolean;
  inferredPatternLabel?: string;
  inferredWordClass?: 'noun' | 'verb';
  inferredTransitivity?: Transitivity;
  inferredAnimacy?: Animacy;
  genderHint?: 'm' | 'f';
  closedClass?: ClosedClassEntry;
  lexicon?: OpenLexiconEntry;
}

const IMPERATIVE_MAP: Record<string, { surface: string; transitivity: Transitivity; root: string; meaning: string }> = {
  اكتب: { surface: 'اكْتُبْ', transitivity: 'transitive', root: 'ك-ت-ب', meaning: 'أمر بالكتابة.' },
  اقرا: { surface: 'اقْرَأْ', transitivity: 'transitive', root: 'ق-ر-أ', meaning: 'أمر بالقراءة.' },
  ادرس: { surface: 'ادْرُسْ', transitivity: 'transitive', root: 'د-ر-س', meaning: 'أمر بالدراسة.' },
  اجتهد: { surface: 'اجْتَهِدْ', transitivity: 'intransitive', root: 'ج-ه-د', meaning: 'أمر ببذل الجهد والجد.' },
  اجلس: { surface: 'اجْلِسْ', transitivity: 'intransitive', root: 'ج-ل-س', meaning: 'أمر بالجلوس.' },
  انهض: { surface: 'انْهَضْ', transitivity: 'intransitive', root: 'ن-ه-ض', meaning: 'أمر بالنهوض.' },
  احفظ: { surface: 'احْفَظْ', transitivity: 'transitive', root: 'ح-ف-ظ', meaning: 'أمر بالحفظ.' },
  افتح: { surface: 'افْتَحْ', transitivity: 'transitive', root: 'ف-ت-ح', meaning: 'أمر بالفتح.' },
  اغلق: { surface: 'اغْلِقْ', transitivity: 'transitive', root: 'غ-ل-ق', meaning: 'أمر بالإغلاق.' },
  اسمع: { surface: 'اسْمَعْ', transitivity: 'transitive', root: 'س-م-ع', meaning: 'أمر بالاستماع.' },
  استمع: { surface: 'اسْتَمِعْ', transitivity: 'intransitive', root: 'س-م-ع', meaning: 'أمر بالإصغاء.' },
  انظر: { surface: 'انْظُرْ', transitivity: 'intransitive', root: 'ن-ظ-ر', meaning: 'أمر بالنظر.' },
  اذهب: { surface: 'اذْهَبْ', transitivity: 'intransitive', root: 'ذ-ه-ب', meaning: 'أمر بالذهاب.' },
  اشرب: { surface: 'اشْرَبْ', transitivity: 'transitive', root: 'ش-ر-ب', meaning: 'أمر بالشرب.' },
  اعمل: { surface: 'اعْمَلْ', transitivity: 'intransitive', root: 'ع-م-ل', meaning: 'أمر بالعمل.' },
  احترم: { surface: 'احْتَرِمْ', transitivity: 'transitive', root: 'ح-ر-م', meaning: 'أمر بالاحترام والتوقير.' },
};

/**
 * Strict vocalized-only passive voice detector.
 * NEVER guesses passive voice on unvocalized bare verbs.
 */
function detectVocalizedPassive(rawWord: string, isPresent: boolean): boolean {
  const clean = rawWord.replace(/^[وف][\u064E-\u0652]*/, '');
  // Must actually contain explicit Damma plus either Kasra (past) or Fatha (present)
  if (!clean.includes('\u064F')) return false;
  const syllables = clean.match(/[\u0621-\u064A][\u064B-\u065F\u0670]*/g);
  if (!syllables || syllables.length < 3) return false;
  const first = syllables[0];
  const penult = syllables[syllables.length - 2];
  if (isPresent) {
    return (
      syllables.length >= 4 &&
      /^[يتنأ]/.test(first) &&
      first.includes('\u064F') &&
      penult.includes('\u064E')
    );
  }
  return first.includes('\u064F') && penult.includes('\u0650');
}

const NO_STRIP_INITIAL = new Set([
  'و', 'في', 'فوق', 'فهم', 'فاز', 'فتح', 'فصل', 'فاطمه', 'فعل', 'فرح', 'فكر', 'فقر', 'فقد', 'فقط',
  'فرق', 'فرص', 'فم', 'فجر', 'فندق', 'فطور', 'فلاح', 'فتي', 'فراشه', 'فيل',
  'بنت', 'بيت', 'باب', 'بدا', 'بني', 'بين', 'بل', 'بات', 'بحر', 'بلد', 'بعد', 'بعض', 'بقي', 'بطيء',
  'برج', 'بستان', 'برتقال', 'بقره', 'باع', 'بكي', 'بحث', 'بغداد', 'بارد', 'بعيد', 'بلد', 'بنك',
  'كبير', 'كثير', 'كريم', 'كتاب', 'كتب', 'كان', 'كيف', 'كي', 'كل', 'كلا', 'كلام', 'كلمه', 'كرسي',
  'كره', 'كسر', 'كشف', 'كوكب', 'كلب', 'كاتب', 'كثيره', 'كبيره', 'كوب',
  'لعب', 'لكن', 'ليس', 'ليت', 'لعل', 'لم', 'لما', 'لن', 'لا', 'ليل', 'لون', 'لسان', 'لذيذ', 'لوحه',
  'لحم', 'لغه', 'لاعب', 'ليلي', 'ليلا', 'لحظه',
  'ولد', 'وقف', 'وصل', 'واسع', 'ورده', 'وقت', 'وجه', 'وطن', 'ورق', 'ورقه', 'وجد', 'وعد', 'وزن',
  'وضع', 'وادي', 'واجب', 'وحده', 'وزير', 'وفاء',
]);

// Words starting with ت/ي/ن/أ that are NOUNS (or past verbs), NOT present-tense verbs
const NO_PRESENT_WORDS = new Set([
  'تفاح', 'تفاحه', 'تلميذ', 'تلميذه', 'تلاميذ', 'تاريخ', 'تجاره', 'تمر', 'تين', 'تراب', 'تاجر',
  'تقرير', 'تربيه', 'تعليم', 'تدريب', 'تعبير', 'تفكير', 'تنظيم', 'تصوير', 'تلوين', 'تركيب',
  'تشجيع', 'تحقيق', 'تحديث', 'تحسين', 'تحميل', 'تطوير', 'تعاون', 'تلفاز', 'تذكره',
  'يوم', 'يد', 'يمين', 'يسار', 'ياسمين', 'يقين', 'يوسف', 'يعقوب', 'ينبوع', 'اليوم',
  'نهر', 'نور', 'نجم', 'نار', 'نفس', 'ناس', 'نوم', 'نبات', 'نحله', 'نجاح', 'نافذه', 'نمر',
  'نصيحه', 'نظافه', 'نهايه', 'نسيم', 'نخل', 'نخله', 'نظام', 'نتيجه', 'نعمه', 'نقطه', 'نصف',
  'احمد', 'ارض', 'اب', 'ام', 'اخ', 'اخت', 'اسد', 'امل', 'ارز', 'استاذ', 'اسبوع', 'امام', 'امس',
  'امر', 'اصل', 'اثر', 'امانه', 'اخلاق', 'اطفال', 'اقلام', 'ابواب', 'اشجار', 'انهار', 'اوراق',
  'امتحان', 'انسان', 'امراه', 'اخذ', 'اكل', 'اغلق', 'اعطي', 'انحي', 'انهي', 'ارسل', 'اصلح',
  'احب', 'اجاب', 'اضحي', 'امسي', 'اصبح', 'ابراهيم', 'اسماعيل', 'اسحاق', 'اخطاء', 'احمر', 'اخضر',
  'ازرق', 'اصفر', 'ابيض', 'اسود', 'اكبر', 'اصغر', 'اجمل', 'افضل', 'اعظم', 'احسن', 'امير', 'امين',
]);

const DUAL_PLURAL_EXCEPTIONS = new Set([
  'انسان', 'مكان', 'زمان', 'لسان', 'عنوان', 'ميدان', 'بستان', 'فستان', 'برهان', 'سلطان',
  'رمضان', 'شعبان', 'عثمان', 'لبنان', 'عمان', 'قران', 'بيان', 'امان', 'ايمان', 'احسان',
  'الوان', 'اخوان', 'جدران', 'بنيان', 'امتحان', 'حصان', 'ميزان', 'حيوان', 'فرحان', 'تعبان',
  'عين', 'دين', 'حين', 'طين', 'بين', 'اين', 'لين', 'مسكين', 'سكين', 'يمين', 'يقين', 'حنين',
  'رنين', 'امين', 'متين', 'حزين', 'سمين', 'ثمين', 'مبين', 'تين', 'حين', 'فلسطين', 'برلين',
  'قانون', 'زيتون', 'فنون', 'عيون', 'ظنون', 'جنون', 'سكون', 'لون', 'كون', 'دون', 'عون', 'صون',
  'نون', 'قرون', 'بطون', 'مديون', 'مضمون', 'صابون', 'ليمون', 'بالون', 'قارون', 'هارون',
]);

const FEM_PLURAL_EXCEPTIONS = new Set([
  'نبات', 'حياه', 'مات', 'فات', 'بات', 'ذات', 'ميقات', 'فرات', 'ثبات', 'شتات', 'فتاه', 'صلاه', 'زكاه',
]);

// Known nouns ending in ي (منقوص)
const MANQUS_NOUNS = new Set([
  'قاضي', 'ساعي', 'داعي', 'راعي', 'وادي', 'نادي', 'محامي', 'شادي', 'هادي', 'ماضي', 'تالي',
  'عالي', 'غالي', 'خالي', 'باقي', 'صافي', 'راضي', 'حامي', 'رامي', 'باني', 'ناجي', 'سامي',
  'مباني', 'معاني', 'اغاني', 'ثواني', 'اماني', 'مقاهي', 'مواني', 'ليالي', 'اعالي', 'نواحي',
]);

// Apocopated weak jussive stems: e.g. يمشِ -> يمشي, يدعُ -> يدعو, يسعَ -> يسعى, يرَ -> يرى
const APOCOPATED_WEAK_MAP: Record<string, { fullPresent: string; basePastNorm: string; root: string; meaning: string; transitivity: Transitivity }> = {
  يمش: { fullPresent: 'يَمْشِي', basePastNorm: 'مشي', root: 'م-ش-ي', meaning: 'سار على قدميه.', transitivity: 'intransitive' },
  تمش: { fullPresent: 'تَمْشِي', basePastNorm: 'مشي', root: 'م-ش-ي', meaning: 'سارت على قدميها.', transitivity: 'intransitive' },
  نمش: { fullPresent: 'نَمْشِي', basePastNorm: 'مشي', root: 'م-ش-ي', meaning: 'نسير على أقدامنا.', transitivity: 'intransitive' },
  يدع: { fullPresent: 'يَدْعُو', basePastNorm: 'دعا', root: 'د-ع-و', meaning: 'نادى أو دعا.', transitivity: 'transitive' },
  تدع: { fullPresent: 'تَدْعُو', basePastNorm: 'دعا', root: 'د-ع-و', meaning: 'تدعو.', transitivity: 'transitive' },
  يسع: { fullPresent: 'يَسْعَى', basePastNorm: 'سعي', root: 'س-ع-ي', meaning: 'جدّ واجتهد ومشى.', transitivity: 'intransitive' },
  تسع: { fullPresent: 'تَسْعَى', basePastNorm: 'سعي', root: 'س-ع-ي', meaning: 'تسعى.', transitivity: 'intransitive' },
  ير: { fullPresent: 'يَرَى', basePastNorm: 'راي', root: 'ر-أ-ي', meaning: 'أبصر بعينه أو أدرك.', transitivity: 'transitive' },
  تر: { fullPresent: 'تَرَى', basePastNorm: 'راي', root: 'ر-أ-ي', meaning: 'ترى.', transitivity: 'transitive' },
  يرم: { fullPresent: 'يَرْمِي', basePastNorm: 'رمي', root: 'ر-م-ي', meaning: 'ألقى وقذف.', transitivity: 'transitive' },
  يبن: { fullPresent: 'يَبْنِي', basePastNorm: 'بني', root: 'ب-ن-ي', meaning: 'شيّد وأقام.', transitivity: 'transitive' },
  يقض: { fullPresent: 'يَقْضِي', basePastNorm: 'قضي', root: 'ق-ض-ي', meaning: 'حكم أو أمضى.', transitivity: 'transitive' },
  يجر: { fullPresent: 'يَجْرِي', basePastNorm: 'جري', root: 'ج-ر-ي', meaning: 'أسرع في السير أو سال.', transitivity: 'intransitive' },
  يبك: { fullPresent: 'يَبْكِي', basePastNorm: 'بكي', root: 'ب-ك-ي', meaning: 'ذرفت عيناه الدمع.', transitivity: 'intransitive' },
  يخش: { fullPresent: 'يَخْشَى', basePastNorm: 'خشي', root: 'خ-ش-ي', meaning: 'خاف وأشفق.', transitivity: 'transitive' },
  يرض: { fullPresent: 'يَرْضَى', basePastNorm: 'رضي', root: 'ر-ض-ي', meaning: 'قبل واطمأن.', transitivity: 'intransitive' },
  ينم: { fullPresent: 'يَنْمُو', basePastNorm: 'نما', root: 'ن-م-و', meaning: 'كبر وازداد.', transitivity: 'intransitive' },
  يشتر: { fullPresent: 'يَشْتَرِي', basePastNorm: 'اشتري', root: 'ش-ر-ي', meaning: 'اقتنى الشيء بمال.', transitivity: 'transitive' },
};

// Weak past verbs conjugated with feminine تاء التأنيث الساكنة (الف محذوفة)
const PAST_WEAK_FEM_TA_MAP: Record<string, string> = {
  رات: 'راي',
  مشت: 'مشي',
  رمت: 'رمي',
  دعت: 'دعا',
  سعت: 'سعي',
  قضت: 'قضي',
  بكت: 'بكي',
  جرت: 'جري',
  اشترت: 'اشتري',
  انهت: 'انهي',
  اعطت: 'اعطي',
  نمت: 'نما',
};

// Cache normalized present-tense forms from the lexicon
const PRESENT_TO_PAST_CACHE = new Map<string, OpenLexiconEntry>();
for (const entry of Object.values(OPEN_LEXICON_MAP)) {
  if (entry.wordClass === 'verb' && entry.presentForm) {
    PRESENT_TO_PAST_CACHE.set(normalizeArabic(entry.presentForm), entry);
  }
  if (entry.verbEntry?.presentForm) {
    PRESENT_TO_PAST_CACHE.set(normalizeArabic(entry.verbEntry.presentForm), {
      ...entry,
      surface: entry.verbEntry.surface,
      wordClass: 'verb',
      transitivity: entry.verbEntry.transitivity,
      transitive: entry.verbEntry.transitive,
      presentForm: entry.verbEntry.presentForm,
      pattern: entry.verbEntry.pattern,
      meaning: entry.verbEntry.meaning,
    });
  }
}

function lookupStem(stem: string): OpenLexiconEntry | undefined {
  return OPEN_LEXICON_MAP[stem];
}

function resolveLexiconStem(stem: string, rawWord = ''): {
  lexicon?: OpenLexiconEntry;
  isPresentVerb: boolean;
  presentPrefix?: string;
  weakVerbType: WeakVerbType;
} {
  if (!stem) return { isPresentVerb: false, weakVerbType: 'none' };

  if (stem === 'الله' || stem === 'لله') {
    return { lexicon: OPEN_LEXICON_MAP['الله'], isPresentVerb: false, weakVerbType: 'none' };
  }

  // Exact match
  const direct = lookupStem(stem);
  if (direct) {
    // Disambiguate 1st-person present prefix أ (e.g., أَحْتَرِمُ / أستمع) vs past hamzat al-wasl ا (احْتَرَمَ / استمع)
    const strippedRaw = rawWord.replace(/^[وف][\u064E-\u0652]*/, '');
    if (
      direct.wordClass === 'verb' &&
      strippedRaw.startsWith('أ') &&
      !direct.surface.startsWith('أ') &&
      /^ا(?:ست|ن|.ت)/.test(direct.normalized)
    ) {
      const rawPres = direct.presentForm || '';
      const finalWeak: WeakVerbType = rawPres.includes('ى')
        ? 'present_alif'
        : rawPres.endsWith('و') || rawPres.endsWith('ي')
        ? 'present_waw_ya'
        : 'none';
      return { lexicon: direct, isPresentVerb: true, presentPrefix: 'أ', weakVerbType: finalWeak };
    }
    let weakVerbType: WeakVerbType = 'none';
    if (direct.wordClass === 'verb' && (direct.normalized.endsWith('ي') || direct.normalized.endsWith('ا'))) {
      weakVerbType = 'past_alif';
    }
    return { lexicon: direct, isPresentVerb: false, weakVerbType };
  }

  // Exact present tense form in lexicon (also swaps ي <-> ت/ن/أ so أحترم/نقرأ/تكتب resolve!)
  const exactPresent = PRESENT_TO_PAST_CACHE.get(stem);
  if (exactPresent) {
    const rawPres = exactPresent.presentForm || '';
    const finalWeak: WeakVerbType = rawPres.includes('ى')
      ? 'present_alif'
      : rawPres.endsWith('و') || rawPres.endsWith('ي')
      ? 'present_waw_ya'
      : 'none';
    return { lexicon: exactPresent, isPresentVerb: true, presentPrefix: stem[0], weakVerbType: finalWeak };
  }
  if (stem.length >= 4 && /^[يتنا]/.test(stem) && !NO_PRESENT_WORDS.has(stem)) {
    const yaVariant = 'ي' + stem.slice(1);
    const altPresent = PRESENT_TO_PAST_CACHE.get(yaVariant);
    if (altPresent) {
      const rawPres = altPresent.presentForm || '';
      const finalWeak: WeakVerbType = rawPres.includes('ى')
        ? 'present_alif'
        : rawPres.endsWith('و') || rawPres.endsWith('ي')
        ? 'present_waw_ya'
        : 'none';
      return { lexicon: altPresent, isPresentVerb: true, presentPrefix: stem[0], weakVerbType: finalWeak };
    }
  }

  // Restore weak final on stripped verb stem (e.g., اشتري -> اشترى, مشي -> مشى, دعو -> دعا, راي -> رأى)
  if (stem.length >= 3 && (stem.endsWith('ي') || stem.endsWith('و'))) {
    const restoredKey = stem.endsWith('ي') ? stem : stem.slice(0, -1) + 'ا';
    const restoredHit = OPEN_LEXICON_MAP[restoredKey];
    if (restoredHit && restoredHit.wordClass === 'verb') {
      return { lexicon: restoredHit, isPresentVerb: false, weakVerbType: 'past_alif' };
    }
  }

  // Restore geminate verb stem (e.g., مرر -> مر, ردد -> رد, عدد -> عد, مدد -> مد)
  if (stem.length === 3 && stem[1] === stem[2]) {
    const gemHit = OPEN_LEXICON_MAP[stem.slice(0, 2)];
    if (gemHit && gemHit.wordClass === 'verb') {
      return { lexicon: gemHit, isPresentVerb: false, weakVerbType: 'none' };
    }
  }

  // Weak apocopated jussive form (e.g., يمشِ, يدعُ, يسعَ, يرَ)
  const apoc = APOCOPATED_WEAK_MAP[stem];
  if (apoc) {
    const baseLex = OPEN_LEXICON_MAP[apoc.basePastNorm];
    return {
      lexicon: baseLex || {
        surface: apoc.fullPresent,
        normalized: stem,
        wordClass: 'verb',
        transitivity: apoc.transitivity,
        transitive: apoc.transitivity !== 'intransitive',
        presentForm: apoc.fullPresent,
        root: apoc.root,
        meaning: apoc.meaning,
      },
      isPresentVerb: true,
      presentPrefix: stem[0],
      weakVerbType: 'jussive_apocopated',
    };
  }

  // Weak past feminine (e.g., رأت -> رأى, اشترت -> اشترى)
  const weakFemPastKey = PAST_WEAK_FEM_TA_MAP[stem];
  if (weakFemPastKey && OPEN_LEXICON_MAP[weakFemPastKey]) {
    return {
      lexicon: OPEN_LEXICON_MAP[weakFemPastKey],
      isPresentVerb: false,
      weakVerbType: 'past_alif_ta',
    };
  }

  // Heuristic for triliteral present tense: [يتنا] + 3-letter root stem (e.g. يكتب -> كتب)
  if (stem.length === 4 && /^[يتنا]/.test(stem) && !NO_PRESENT_WORDS.has(stem)) {
    const rest = stem.slice(1);
    const base = lookupStem(rest);
    if (base && (base.wordClass === 'verb' || base.verbEntry)) {
      const targetVerb = base.verbEntry
        ? {
            ...base,
            surface: base.verbEntry.surface,
            wordClass: 'verb' as const,
            transitivity: base.verbEntry.transitivity,
            transitive: base.verbEntry.transitive,
            pattern: base.verbEntry.pattern,
            meaning: base.verbEntry.meaning,
          }
        : base;
      const weakVerbType: WeakVerbType = targetVerb.presentForm?.includes('ى')
        ? 'present_alif'
        : rest.endsWith('ي') || rest.endsWith('و')
        ? 'present_waw_ya'
        : 'none';
      return {
        lexicon: targetVerb,
        isPresentVerb: true,
        presentPrefix: stem[0],
        weakVerbType,
      };
    }
  }

  // Noun stem with تاء مربوطة converted to ت before attached pronoun (مدرست -> مدرسه)
  if (stem.endsWith('ت')) {
    const withHa = stem.slice(0, -1) + 'ه';
    const haHit = lookupStem(withHa);
    if (haHit) return { lexicon: haHit, isPresentVerb: false, weakVerbType: 'none' };
  }

  return { isPresentVerb: false, weakVerbType: 'none' };
}

/**
 * Infer verb pattern for unseen words NOT present in lexiconTables.ts.
 */
function inferUnseenVerbPattern(rawSurface: string, normalized: string): {
  isVerb: boolean;
  isPresent: boolean;
  patternLabel?: string;
  transitivity?: Transitivity;
  weakVerbType: WeakVerbType;
} {
  if (!normalized || normalized.length < 3) {
    return { isVerb: false, isPresent: false, weakVerbType: 'none' };
  }
  if (NO_PRESENT_WORDS.has(normalized) || CLOSED_CLASS_MAP[normalized]) {
    return { isVerb: false, isPresent: false, weakVerbType: 'none' };
  }
  if (normalized.startsWith('ال') || normalized.endsWith('ه') || rawSurface.endsWith('ة')) {
    return { isVerb: false, isPresent: false, weakVerbType: 'none' };
  }
  // Tanween strictly marks a noun, never a verb
  if (/[\u064B\u064C\u064D]/.test(rawSurface)) {
    return { isVerb: false, isPresent: false, weakVerbType: 'none' };
  }

  // Check raw weak ending (ى vs ا)
  const rawEndsAlifMaqsura = /ى[\u064B-\u065F]*$/.test(rawSurface);

  // 1. اسْتَفْعَلَ (length 6, starts with است)
  if (normalized.startsWith('است') && normalized.length === 6) {
    return {
      isVerb: true,
      isPresent: false,
      patternLabel: 'اسْتَفْعَلَ',
      transitivity: 'transitive',
      weakVerbType: rawEndsAlifMaqsura || normalized.endsWith('ي') ? 'past_alif' : 'none',
    };
  }

  // 2. افْتَعَلَ / افْتَعَى (length 5, starts with ا, 3rd letter ت)
  if (normalized.length === 5 && normalized[0] === 'ا' && normalized[2] === 'ت') {
    const isWeak = rawEndsAlifMaqsura || normalized.endsWith('ا');
    return {
      isVerb: true,
      isPresent: false,
      patternLabel: isWeak ? 'افْتَعَى' : 'افْتَعَلَ',
      transitivity: isWeak ? 'transitive' : 'intransitive',
      weakVerbType: isWeak ? 'past_alif' : 'none',
    };
  }

  // 3. انْفَعَلَ (length 5, starts with ان, 3rd != ت)
  if (normalized.length === 5 && normalized.startsWith('ان') && normalized[2] !== 'ت') {
    return {
      isVerb: true,
      isPresent: false,
      patternLabel: 'انْفَعَلَ',
      transitivity: 'intransitive',
      weakVerbType: rawEndsAlifMaqsura ? 'past_alif' : 'none',
    };
  }

  // 4. تَفَاعَلَ (length 5, starts with ت, 3rd letter ا)
  if (normalized.length === 5 && normalized[0] === 'ت' && normalized[2] === 'ا') {
    return {
      isVerb: true,
      isPresent: false,
      patternLabel: 'تَفَاعَلَ',
      transitivity: 'intransitive',
      weakVerbType: rawEndsAlifMaqsura ? 'past_alif' : 'none',
    };
  }

  // 5. Present tense unseen verb prefixes: يست / يفت / ينف / يتـ / تست / نست / يـ / تـ / نـ / أـ
  if (
    /^[يتنا]ست/.test(normalized) &&
    normalized.length >= 6 &&
    !NO_PRESENT_WORDS.has(normalized)
  ) {
    return {
      isVerb: true,
      isPresent: true,
      patternLabel: 'يَسْتَفْعِلُ',
      transitivity: 'transitive',
      weakVerbType: rawEndsAlifMaqsura ? 'present_alif' : normalized.endsWith('ي') || normalized.endsWith('و') ? 'present_waw_ya' : 'none',
    };
  }

  if (
    /^[يتن](?:ت|ن)/.test(normalized) &&
    normalized.length >= 5 &&
    !normalized.endsWith('ات') &&
    !normalized.endsWith('ون')
  ) {
    return {
      isVerb: true,
      isPresent: true,
      patternLabel: 'فعل مضارع',
      weakVerbType: rawEndsAlifMaqsura ? 'present_alif' : normalized.endsWith('ي') || normalized.endsWith('و') ? 'present_waw_ya' : 'none',
    };
  }

  // 6. Past weak 3-letter verb ending strictly in ى (مشى, رمى, سعى, بنى, قضى, جرى)
  if (normalized.length === 3 && rawEndsAlifMaqsura) {
    return {
      isVerb: true,
      isPresent: false,
      patternLabel: 'فَعَلَ (معتل الآخر)',
      weakVerbType: 'past_alif',
    };
  }

  return { isVerb: false, isPresent: false, weakVerbType: 'none' };
}

function stripProclitics(word: string): {
  proclitics: ProcliticSegment[];
  stem: string;
  hasDefiniteAl: boolean;
  hasPrepositionPrefix: boolean;
  hasConjunctionPrefix: boolean;
} {
  const proclitics: ProcliticSegment[] = [];
  let stem = word;
  let hasDefiniteAl = false;
  let hasPrepositionPrefix = false;
  let hasConjunctionPrefix = false;

  if (
    CLOSED_CLASS_MAP[stem] ||
    FIVE_NOUNS_MAP[stem] ||
    OPEN_LEXICON_MAP[stem] ||
    PRESENT_TO_PAST_CACHE.has(stem)
  ) {
    return {
      proclitics,
      stem,
      hasDefiniteAl: stem.startsWith('ال') && stem.length > 3 && !CLOSED_CLASS_MAP[stem],
      hasPrepositionPrefix: false,
      hasConjunctionPrefix: false,
    };
  }

  // Step 1: leading conjunction و / ف
  if (
    stem.length >= 4 &&
    (stem[0] === 'و' || stem[0] === 'ف') &&
    !NO_STRIP_INITIAL.has(stem)
  ) {
    const rest = stem.slice(1);
    const restLooksValid =
      rest.startsWith('ال') ||
      rest.startsWith('لل') ||
      rest.startsWith('بال') ||
      rest.startsWith('كال') ||
      Boolean(CLOSED_CLASS_MAP[rest]) ||
      Boolean(FIVE_NOUNS_MAP[rest]) ||
      Boolean(resolveLexiconStem(rest).lexicon) ||
      (rest.length >= 4 && /^[يتنا]/.test(rest) && Boolean(resolveLexiconStem(rest).lexicon));

    if (restLooksValid || stem.startsWith('وال') || stem.startsWith('فال')) {
      const ch = stem[0];
      proclitics.push({
        text: ch,
        normalized: ch,
        role: 'conjunction',
        label: ch === 'و' ? 'حرف عطف' : 'حرف عطف / فاء',
      });
      hasConjunctionPrefix = true;
      stem = rest;
    }
  }

  // Special case: لل -> ل + ال
  if (stem.startsWith('لل') && stem.length >= 4 && !NO_STRIP_INITIAL.has(stem)) {
    proclitics.push({ text: 'لِ', normalized: 'ل', role: 'preposition', label: 'حرف جر' });
    proclitics.push({ text: 'ال', normalized: 'ال', role: 'definite', label: 'أل التعريف' });
    hasPrepositionPrefix = true;
    hasDefiniteAl = true;
    stem = stem.slice(2);
    return { proclitics, stem, hasDefiniteAl, hasPrepositionPrefix, hasConjunctionPrefix };
  }

  // Step 2: leading preposition ب / ك / ل
  if (
    stem.length >= 3 &&
    (stem[0] === 'ب' || stem[0] === 'ك' || stem[0] === 'ل') &&
    !CLOSED_CLASS_MAP[stem] &&
    !OPEN_LEXICON_MAP[stem] &&
    !NO_STRIP_INITIAL.has(stem)
  ) {
    const rest = stem.slice(1);
    const shouldStrip =
      rest.startsWith('ال') ||
      (rest.length >= 3 &&
        (Boolean(CLOSED_CLASS_MAP[rest]) ||
          Boolean(FIVE_NOUNS_MAP[rest]) ||
          Boolean(resolveLexiconStem(rest).lexicon))) ||
      (stem.length === 2 &&
        ['به', 'له', 'بك', 'لك', 'بي', 'لي'].includes(stem));

    if (shouldStrip) {
      const ch = stem[0];
      proclitics.push({
        text: ch,
        normalized: ch,
        role: 'preposition',
        label: ch === 'ك' ? 'حرف جر للتشبيه' : 'حرف جر',
      });
      hasPrepositionPrefix = true;
      stem = rest;
    }
  }

  // Step 3: definite article ال
  if (stem.startsWith('ال') && stem.length >= 4 && !CLOSED_CLASS_MAP[stem]) {
    const rest = stem.slice(2);
    if (rest.length >= 2) {
      proclitics.push({ text: 'ال', normalized: 'ال', role: 'definite', label: 'أل التعريف' });
      hasDefiniteAl = true;
      stem = rest;
    }
  }

  return { proclitics, stem, hasDefiniteAl, hasPrepositionPrefix, hasConjunctionPrefix };
}

const PRONOUN_SUFFIX_SPECS: Array<{
  suffix: string;
  label: string;
  role: EncliticSegment['role'];
}> = [
  { suffix: 'هما', label: 'ضمير متصل (مثنى الغائب)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'تما', label: 'تاء الفاعل للمثنى', role: 'subject_pronoun' },
  { suffix: 'كم', label: 'ضمير متصل (جمع المخاطبين)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'كن', label: 'ضمير متصل (جمع المخاطبات)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'تم', label: 'تاء الفاعل لجمع المخاطبين', role: 'subject_pronoun' },
  { suffix: 'تن', label: 'تاء الفاعل لجمع المخاطبات', role: 'subject_pronoun' },
  { suffix: 'هن', label: 'ضمير متصل (جمع الغائبات)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'هم', label: 'ضمير متصل (جمع الغائبين)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'ها', label: 'ضمير متصل (مفردة غائبة)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'ني', label: 'ياء المتكلم (مفعول به)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'نا', label: 'ضمير متصل (المتكلمين)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'وا', label: 'واو الجماعة (ضمير رفع متصل)', role: 'subject_pronoun' },
  { suffix: 'ه', label: 'ضمير متصل (مفرد غائب)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'ك', label: 'ضمير متصل (مخاطب)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'ي', label: 'ياء المتكلم (ضمير متصل)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'ت', label: 'تاء الفاعل / تاء التأنيث', role: 'verb_ending' },
];

function stripEnclitics(
  rawSurface: string,
  stem: string,
  hasDefiniteAl: boolean
): {
  stem: string;
  enclitics: EncliticSegment[];
  hasFeminineTa: boolean;
  isFiveVerbs: boolean;
} {
  // Definite nouns do NOT take attached possessive pronouns, BUT they DO take dual/plural suffixes!
  if (hasDefiniteAl) {
    if (!DUAL_PLURAL_EXCEPTIONS.has(stem)) {
      for (const suf of ['ون', 'ين', 'ان'] as const) {
        if (stem.endsWith(suf) && stem.length >= 4) {
          const candidate = stem.slice(0, -2);
          const resolved = resolveLexiconStem(candidate);
          if (resolved.lexicon || stem.length >= 5) {
            return {
              stem: resolved.lexicon ? candidate : stem,
              enclitics: [
                {
                  text: suf,
                  normalized: suf,
                  role: 'verb_ending',
                  label:
                    suf === 'ان'
                      ? 'ألف ونون (علامة المثنى)'
                      : suf === 'ون'
                      ? 'واو ونون (جمع المذكر السالم)'
                      : 'ياء ونون (المثنى أو جمع المذكر السالم)',
                },
              ],
              hasFeminineTa: false,
              isFiveVerbs: false,
            };
          }
        }
      }
    }

    if (!FEM_PLURAL_EXCEPTIONS.has(stem) && stem.endsWith('ات') && stem.length >= 4) {
      const candidate = stem.slice(0, -2);
      const resolved = resolveLexiconStem(candidate).lexicon
        ? resolveLexiconStem(candidate)
        : resolveLexiconStem(candidate + 'ه');
      return {
        stem: resolved.lexicon ? candidate + 'ه' : stem,
        enclitics: [
          {
            text: 'ات',
            normalized: 'ات',
            role: 'verb_ending',
            label: 'ألف وتاء (جمع المؤنث السالم)',
          },
        ],
        hasFeminineTa: false,
        isFiveVerbs: false,
      };
    }

    return { stem, enclitics: [], hasFeminineTa: false, isFiveVerbs: false };
  }

  // Exact match check (except weak feminine past verbs like رأت/مشت/اشترت which we DO want to tag!)
  if (PAST_WEAK_FEM_TA_MAP[stem]) {
    return {
      stem,
      enclitics: [
        {
          text: 'تْ',
          normalized: 'ت',
          role: 'feminine_ta',
          label: 'تاء التأنيث الساكنة',
        },
      ],
      hasFeminineTa: true,
      isFiveVerbs: false,
    };
  }

  const openHit = OPEN_LEXICON_MAP[stem];
  const isHaPossessiveHomograph =
    Boolean(openHit) &&
    stem.endsWith('ه') &&
    rawSurface.replace(/[\u064B-\u065F\u0670]+$/g, '').endsWith('ه') &&
    openHit.surface.endsWith('ة') &&
    Boolean(OPEN_LEXICON_MAP[stem.slice(0, -1)]);

  if (
    CLOSED_CLASS_MAP[stem] ||
    FIVE_NOUNS_MAP[stem] ||
    (openHit && !isHaPossessiveHomograph) ||
    PRESENT_TO_PAST_CACHE.has(stem)
  ) {
    return { stem, enclitics: [], hasFeminineTa: false, isFiveVerbs: false };
  }

  // Check Five Verbs (الأفعال الخمسة): [يت]...ون / [يت]...ان / ت...ين
  if (/^[يت]/.test(stem) && stem.length >= 5 && (stem.endsWith('ون') || stem.endsWith('ان'))) {
    const baseStem = stem.slice(0, -2);
    if (resolveLexiconStem(baseStem).isPresentVerb) {
      return {
        stem: baseStem,
        enclitics: [
          {
            text: stem.slice(-2),
            normalized: stem.slice(-2),
            role: 'subject_pronoun',
            label: stem.endsWith('ون') ? 'واو الجماعة (الأفعال الخمسة)' : 'ألف الاثنين (الأفعال الخمسة)',
          },
        ],
        hasFeminineTa: false,
        isFiveVerbs: true,
      };
    }
  }

  // Pronoun suffixes
  for (const spec of PRONOUN_SUFFIX_SPECS) {
    if (!stem.endsWith(spec.suffix)) continue;
    const candidate = stem.slice(0, -spec.suffix.length);
    if (candidate.length < 2) continue;

    // Support plural subject suffixes (تم / تما / تن) on verbs
    if (['تم', 'تما', 'تن'].some((s) => spec.suffix === s)) {
      const resolved = resolveLexiconStem(candidate);
      if (resolved.lexicon && resolved.lexicon.wordClass === 'verb') {
        return {
          stem: candidate,
          enclitics: [
            {
              text: spec.suffix,
              normalized: spec.suffix,
              role: 'subject_pronoun',
              label: 'تاء الفاعل (ضمير رفع متصل)',
            },
          ],
          hasFeminineTa: false,
          isFiveVerbs: false,
        };
      }
    }

    // Distinguish explicit تاء الفاعل (تُ/تَ/تِ) from تاء التأنيث الساكنة (تْ)
    if (spec.suffix === 'ت') {
      if (PROTECTED_TA_NOUNS.has(stem)) continue;
      const resolved = resolveLexiconStem(candidate);
      if (resolved.lexicon && (resolved.lexicon.wordClass === 'verb' || resolved.lexicon.verbEntry)) {
        const hasTaSukun = /تْ$/.test(rawSurface);
        const hasTaVowel = /ت[\u064E\u064F\u0650]$/.test(rawSurface);
        if (hasTaVowel && !hasTaSukun) {
          return {
            stem: candidate,
            enclitics: [
              {
                text: rawSurface.slice(-2),
                normalized: 'ت',
                role: 'subject_pronoun',
                label: 'تاء الفاعل (ضمير رفع متصل)',
              },
            ],
            hasFeminineTa: false,
            isFiveVerbs: false,
          };
        }
        return {
          stem: candidate,
          enclitics: [
            {
              text: 'ت',
              normalized: 'ت',
              role: 'feminine_ta',
              label: 'تاء التأنيث الساكنة (أو تاء الفاعل حسب السياق)',
            },
          ],
          hasFeminineTa: hasTaSukun || !hasTaVowel,
          isFiveVerbs: false,
        };
      }
    }

    const resolved = resolveLexiconStem(candidate);
    if (spec.suffix === 'ني') {
      const verbInf = !resolved.lexicon ? inferUnseenVerbPattern(rawSurface, candidate) : null;
      const isVerbBase =
        resolved.isPresentVerb ||
        resolved.lexicon?.wordClass === 'verb' ||
        Boolean(resolved.lexicon?.verbEntry) ||
        Boolean(verbInf?.isVerb);
      if (isVerbBase) {
        return {
          stem: candidate,
          enclitics: [
            {
              text: 'نِ',
              normalized: 'ن',
              role: 'prevention_nun',
              label: 'نون الوقاية (حرف لا محل له من الإعراب)',
            },
            {
              text: 'ي',
              normalized: 'ي',
              role: 'pronoun_possessive_or_obj',
              label: 'ياء المتكلم (مفعول به)',
            },
          ],
          hasFeminineTa: false,
          isFiveVerbs: false,
        };
      }
    }
    if (resolved.lexicon || FIVE_NOUNS_MAP[candidate]) {
      return {
        stem: candidate,
        enclitics: [
          {
            text: spec.suffix,
            normalized: spec.suffix,
            role: spec.role,
            label: spec.label,
          },
        ],
        hasFeminineTa: false,
        isFiveVerbs: false,
      };
    }

    // Prepositional attached pronouns (منه، عنه، فيه، عليه، إليه)
    if (
      ['من', 'عن', 'في', 'علي', 'الي', 'ب', 'ل'].includes(candidate) &&
      spec.role === 'pronoun_possessive_or_obj'
    ) {
      return {
        stem: candidate,
        enclitics: [
          {
            text: spec.suffix,
            normalized: spec.suffix,
            role: spec.role,
            label: spec.label,
          },
        ],
        hasFeminineTa: false,
        isFiveVerbs: false,
      };
    }
  }

  // Dual / sound masculine plural stripping (indefinite nouns like كتابين, معلمون, طالبان)
  if (!DUAL_PLURAL_EXCEPTIONS.has(stem)) {
    for (const suf of ['ون', 'ين', 'ان'] as const) {
      if (stem.endsWith(suf) && stem.length >= 4) {
        const candidate = stem.slice(0, -2);
        const resolved = resolveLexiconStem(candidate);
        if (resolved.lexicon) {
          return {
            stem: candidate,
            enclitics: [
              {
                text: suf,
                normalized: suf,
                role: 'verb_ending',
                label:
                  suf === 'ان'
                    ? 'ألف ونون (علامة المثنى)'
                    : suf === 'ون'
                    ? 'واو ونون (جمع المذكر السالم)'
                    : resolved.lexicon.animacy === 'human'
                    ? 'ياء ونون (جمع المذكر السالم أو المثنى)'
                    : 'ياء ونون (علامة المثنى)',
              },
            ],
            hasFeminineTa: false,
            isFiveVerbs: false,
          };
        }
      }
    }
  }

  // Sound feminine plural ات
  if (!FEM_PLURAL_EXCEPTIONS.has(stem) && stem.endsWith('ات') && stem.length >= 4) {
    const candidate = stem.slice(0, -2);
    const resolved = resolveLexiconStem(candidate).lexicon
      ? resolveLexiconStem(candidate)
      : resolveLexiconStem(candidate + 'ه');
    if (resolved.lexicon) {
      return {
        stem: candidate + 'ه',
        enclitics: [
          {
            text: 'ات',
            normalized: 'ات',
            role: 'verb_ending',
            label: 'ألف وتاء (جمع المؤنث السالم)',
          },
        ],
        hasFeminineTa: false,
        isFiveVerbs: false,
      };
    }
  }

  return { stem, enclitics: [], hasFeminineTa: false, isFiveVerbs: false };
}

export function detectNumberCategory(
  rawSurface: string,
  normalizedStemWord: string,
  enclitics: EncliticSegment[] = [],
  lexicon?: OpenLexiconEntry
): NumberCategory {
  if (!normalizedStemWord) return 'unknown';

  const hasSuffix = (s: string) => enclitics.some((e) => e.normalized === s);
  if (hasSuffix('ون')) return 'sound_masc_plural';
  if (hasSuffix('ان')) return 'dual';
  if (hasSuffix('ات')) return 'sound_fem_plural';
  if (hasSuffix('ين')) {
    // Disambiguate -ين using explicit vocalization first, then animacy!
    if (/\u064Eيْ?ن/.test(rawSurface)) return 'dual';
    if (/\u0650ين/.test(rawSurface)) return 'sound_masc_plural';
    if (lexicon && lexicon.animacy && lexicon.animacy !== 'human') {
      return 'dual';
    }
    return 'sound_masc_plural';
  }

  if (DUAL_PLURAL_EXCEPTIONS.has(normalizedStemWord)) return 'singular';
  if (FEM_PLURAL_EXCEPTIONS.has(normalizedStemWord)) return 'singular';

  if (normalizedStemWord.length >= 5 && normalizedStemWord.endsWith('ون')) {
    return 'sound_masc_plural';
  }
  if (normalizedStemWord.length >= 5 && normalizedStemWord.endsWith('ان')) {
    return 'dual';
  }
  if (normalizedStemWord.length >= 5 && normalizedStemWord.endsWith('ين')) {
    if (lexicon && lexicon.animacy && lexicon.animacy !== 'human') return 'dual';
    return 'sound_masc_plural';
  }
  if (normalizedStemWord.length >= 4 && normalizedStemWord.endsWith('ات')) {
    return 'sound_fem_plural';
  }
  return 'singular';
}

export function analyzeMorphology(rawSurface: string): MorphAnalysis {
  const hasTanweenFath = /\u064B/.test(rawSurface);
  const hasTanweenDamm = /\u064C/.test(rawSurface);
  const hasTanweenKasr = /\u064D/.test(rawSurface);
  const normalized = normalizeArabic(rawSurface);
  const rawEndsAlifMaqsura = /ى[\u064B-\u065F]*$/.test(rawSurface);

  // Unvocalized accusative tanween alif (e.g., جميلا -> جميل, غدا -> غد)
  const looksAccusativeTanweenAlif =
    hasTanweenFath ||
    (normalized.length >= 4 &&
      normalized.endsWith('ا') &&
      !rawEndsAlifMaqsura &&
      !CLOSED_CLASS_MAP[normalized] &&
      !OPEN_LEXICON_MAP[normalized] &&
      Boolean(OPEN_LEXICON_MAP[normalized.slice(0, -1)]));

  // 1. Exact closed-class word check (disambiguating كَأَنَّ vs كَانَ by hamza)
  let exactClosed = CLOSED_CLASS_MAP[normalized];
  if (normalized === 'كان' && rawSurface.includes('أ')) {
    exactClosed = {
      surface: 'كَأَنَّ',
      normalized: 'كان',
      category: 'inna_sister',
      shortTag: 'حرف ناسخ',
      examSummary: 'حرف تشبيه ونصب مبني على الفتح لا محل له من الإعراب.',
      reasoning: 'من أخوات إنّ: ينصب الاسم ويرفع الخبر ويفيد التشبيه.',
      meaning: 'التشبيه.',
      role: 'verb_particle',
      wordClass: 'particle',
      fixedBuildSign: 'الفتح',
    };
  }
  if (exactClosed) {
    return {
      rawSurface,
      normalized,
      proclitics: [],
      stem: normalized,
      enclitics: [],
      hasDefiniteAl: normalized.startsWith('ال') && normalized.length > 3,
      hasPrepositionPrefix: false,
      hasConjunctionPrefix: false,
      numberCategory: 'singular',
      nounSubtype: 'regular',
      isDiptote: false,
      hasTanweenFath,
      hasTanweenDamm,
      hasTanweenKasr,
      looksAccusativeTanweenAlif: false,
      isInferredPresentVerb: false,
      isFiveVerbs: false,
      weakVerbType: 'none',
      hasFeminineTa: false,
      isDefiniteByIdafa: false,
      isDerivedParticiple: false,
      isNonHumanPlural: false,
      isImperativeVerb: false,
      isPassiveVoice: false,
      isVerbalNoun: false,
      isPurposeNoun: false,
      inferredByPattern: false,
      closedClass: exactClosed,
    };
  }

  // 1b. Exact imperative singular verb check (اكتب، اقرأ، ادرس، اجتهد...)
  // Guard: explicit hamzat al-qat أ (e.g. أَحْتَرِمُ / أحترم) is 1st-person present, NOT imperative!
  const impHit = IMPERATIVE_MAP[normalized];
  const startsWithExplicitQatA = rawSurface.replace(/^[وف][\u064E-\u0652]*/, '').startsWith('أ');
  if (impHit && !startsWithExplicitQatA && !/[\u064E\u064F\u0650]$/.test(rawSurface)) {
    return {
      rawSurface,
      normalized,
      proclitics: [],
      stem: normalized,
      enclitics: [],
      hasDefiniteAl: false,
      hasPrepositionPrefix: false,
      hasConjunctionPrefix: false,
      numberCategory: 'singular',
      nounSubtype: 'regular',
      isDiptote: false,
      hasTanweenFath,
      hasTanweenDamm,
      hasTanweenKasr,
      looksAccusativeTanweenAlif: false,
      isInferredPresentVerb: false,
      isFiveVerbs: false,
      weakVerbType: 'none',
      hasFeminineTa: false,
      isDefiniteByIdafa: false,
      isDerivedParticiple: false,
      isNonHumanPlural: false,
      isImperativeVerb: true,
      isPassiveVoice: false,
      isVerbalNoun: false,
      isPurposeNoun: false,
      inferredByPattern: false,
      lexicon: {
        surface: impHit.surface,
        normalized,
        wordClass: 'verb',
        transitivity: impHit.transitivity,
        transitive: impHit.transitivity !== 'intransitive',
        root: impHit.root,
        meaning: impHit.meaning,
      },
    };
  }

  // 2. Five Nouns (الأسماء الخمسة: أبو/أبا/أبي، أخو/أخا/أخي، حمو، فو، ذو/ذا/ذي)
  const fiveHit = FIVE_NOUNS_MAP[normalized];
  if (fiveHit) {
    return {
      rawSurface,
      normalized,
      proclitics: [],
      stem: normalized,
      enclitics: [],
      hasDefiniteAl: false,
      hasPrepositionPrefix: false,
      hasConjunctionPrefix: false,
      numberCategory: 'singular',
      nounSubtype: 'five_nouns',
      fiveNounCase: fiveHit.caseHint,
      isDiptote: false,
      hasTanweenFath,
      hasTanweenDamm,
      hasTanweenKasr,
      looksAccusativeTanweenAlif: false,
      isInferredPresentVerb: false,
      isFiveVerbs: false,
      weakVerbType: 'none',
      hasFeminineTa: false,
      isDefiniteByIdafa: true,
      isDerivedParticiple: false,
      isNonHumanPlural: false,
      isImperativeVerb: false,
      isPassiveVoice: false,
      isVerbalNoun: false,
      isPurposeNoun: false,
      inferredByPattern: false,
      inferredAnimacy: 'human',
      genderHint: 'm',
      lexicon: {
        surface: fiveHit.baseSurface,
        normalized,
        wordClass: 'noun',
        animacy: 'human',
        gender: 'm',
        root: fiveHit.root,
        meaning: fiveHit.meaning,
      },
    };
  }

  // 3. Proclitic stripping
  const pro = stripProclitics(normalized);

  // Strip trailing accusative alif for lexicon lookup (e.g., جميلا -> جميل)
  const stemForEnc =
    looksAccusativeTanweenAlif &&
    !pro.hasDefiniteAl &&
    pro.stem.endsWith('ا') &&
    OPEN_LEXICON_MAP[pro.stem.slice(0, -1)]
      ? pro.stem.slice(0, -1)
      : pro.stem;

  // 4. Enclitic stripping
  const enc = stripEnclitics(rawSurface, stemForEnc, pro.hasDefiniteAl);

  // 5. Stem lexicon / present verb / apocopated weak lookup
  const stemResolved = resolveLexiconStem(enc.stem, rawSurface);
  const closedAfterStrip = CLOSED_CLASS_MAP[enc.stem];

  // 6. Unseen verb & noun morphological pattern inference
  let inferredByPattern = false;
  let inferredPatternLabel: string | undefined;
  let inferredWordClass: 'noun' | 'verb' | undefined;
  let inferredTransitivity: Transitivity | undefined;
  let inferredAnimacy: Animacy | undefined;
  let isInferredPresentVerb = stemResolved.isPresentVerb;
  let weakVerbType: WeakVerbType =
    enc.hasFeminineTa && PAST_WEAK_FEM_TA_MAP[enc.stem]
      ? 'past_alif_ta'
      : stemResolved.weakVerbType;

  if (!stemResolved.lexicon && !closedAfterStrip) {
    // Try unseen verb pattern only if no definite ال / preposition prefix
    if (!pro.hasDefiniteAl && !pro.hasPrepositionPrefix) {
      const verbInf = inferUnseenVerbPattern(rawSurface, enc.stem);
      if (verbInf.isVerb) {
        inferredByPattern = true;
        inferredWordClass = 'verb';
        inferredPatternLabel = verbInf.patternLabel;
        inferredTransitivity = verbInf.transitivity;
        isInferredPresentVerb = verbInf.isPresent;
        weakVerbType = verbInf.weakVerbType;
      }
    }

    // Otherwise check definite ال / ة / tanween / ات / ون / ان / ين noun markers
    if (!inferredByPattern) {
      const hasTaMarbuta = rawSurface.endsWith('ة') || (enc.stem.length >= 3 && enc.stem.endsWith('ه') && !CLOSED_CLASS_MAP[enc.stem]);
      const hasDefNoun = pro.hasDefiniteAl && enc.stem.length >= 2;
      const hasTanween = hasTanweenFath || hasTanweenDamm || hasTanweenKasr;
      const hasPluralOrDual =
        enc.enclitics.some((e) => ['ون', 'ين', 'ان', 'ات'].includes(e.normalized));

      if (hasDefNoun || hasTaMarbuta || hasTanween || hasPluralOrDual) {
        inferredByPattern = true;
        inferredWordClass = 'noun';
        inferredPatternLabel = hasDefNoun
          ? 'اسم معرّف بـ (ال)'
          : hasTaMarbuta
          ? 'اسم مختوم بتاء مربوطة'
          : hasPluralOrDual
          ? 'اسم مثنى / جمع سالم'
          : 'اسم منوّن';
        inferredAnimacy = enc.enclitics.some((e) => e.normalized === 'ون') ? 'human' : undefined;
      }
    }
  }

  // 7. Number & Case-marker subtype (five_nouns / maqsur / manqus / diptote)
  const numberCategory = detectNumberCategory(
    rawSurface,
    stemForEnc,
    enc.enclitics,
    stemResolved.lexicon
  );

  const attachedFiveHit =
    FIVE_NOUNS_MAP[enc.stem] ||
    (enc.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj')
      ? FIVE_NOUNS_MAP[normalized.slice(0, -1)]
      : undefined);

  let nounSubtype: NounSubtype = 'regular';
  let fiveNounCase: 'nominative' | 'accusative' | 'genitive' | undefined;
  if (attachedFiveHit) {
    nounSubtype = 'five_nouns';
    fiveNounCase = attachedFiveHit.caseHint;
  } else if (stemResolved.lexicon?.nounSubtype) {
    nounSubtype = stemResolved.lexicon.nounSubtype;
  } else if (
    (stemResolved.lexicon?.wordClass === 'noun' || inferredWordClass === 'noun') &&
    !isInferredPresentVerb
  ) {
    if (rawEndsAlifMaqsura && !CLOSED_CLASS_MAP[normalized]) {
      nounSubtype = 'maqsur';
    } else if (
      MANQUS_NOUNS.has(enc.stem) ||
      (pro.hasDefiniteAl && enc.stem.endsWith('ي') && enc.stem.length >= 4 && !enc.stem.endsWith('بي'))
    ) {
      nounSubtype = 'manqus';
    }
  }

  const diptoteKey = stemResolved.lexicon?.normalized || enc.stem;
  const diptoteReason =
    stemResolved.lexicon?.diptoteReason || DIPTOTE_SET[diptoteKey] || DIPTOTE_SET[pro.stem];
  const isDiptote = Boolean(stemResolved.lexicon?.diptote || diptoteReason);

  const stemBaseKey = stemResolved.lexicon?.normalized || enc.stem;
  const isNounWithPossessive =
    !stemResolved.isPresentVerb &&
    stemResolved.lexicon?.wordClass !== 'verb' &&
    !inferredWordClass?.includes('verb') &&
    enc.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj');
  const isDefiniteByIdafa = isNounWithPossessive;
  const isDerivedParticiple = Boolean(stemResolved.lexicon?.isDerivedParticiple);
  const isNonHumanPlural =
    NON_HUMAN_PLURAL_SET.has(stemBaseKey) ||
    NON_HUMAN_PLURAL_SET.has(enc.stem) ||
    Boolean(stemResolved.lexicon?.isNonHumanPlural);
  const isVerbalNoun =
    Boolean(stemResolved.lexicon?.isVerbalNoun) ||
    VERBAL_NOUN_SET.has(stemBaseKey) ||
    VERBAL_NOUN_SET.has(enc.stem);
  const isPurposeNoun =
    PURPOSE_VERBAL_NOUNS.has(stemBaseKey) ||
    PURPOSE_VERBAL_NOUNS.has(enc.stem) ||
    PURPOSE_VERBAL_NOUNS.has(normalized);
  const isVerbLike =
    Boolean(isInferredPresentVerb) ||
    stemResolved.lexicon?.wordClass === 'verb' ||
    inferredWordClass === 'verb';
  const isPassiveVoice =
    isVerbLike && !pro.hasDefiniteAl && !pro.hasPrepositionPrefix
      ? detectVocalizedPassive(rawSurface, isInferredPresentVerb)
      : false;

  const genderHint: 'm' | 'f' | undefined =
    stemResolved.lexicon?.gender ||
    (UNMARKED_FEMININE_SET.has(stemBaseKey) || UNMARKED_FEMININE_SET.has(enc.stem) ? 'f' : undefined) ||
    (isNonHumanPlural ? 'f' : undefined) ||
    (rawSurface.endsWith('ة') || enc.stem.endsWith('ات') || enc.enclitics.some((e) => e.normalized === 'ات')
      ? 'f'
      : undefined);

  return {
    rawSurface,
    normalized,
    proclitics: pro.proclitics,
    stem: enc.stem,
    enclitics: enc.enclitics,
    hasDefiniteAl: pro.hasDefiniteAl,
    hasPrepositionPrefix: pro.hasPrepositionPrefix,
    hasConjunctionPrefix: pro.hasConjunctionPrefix,
    numberCategory,
    nounSubtype,
    fiveNounCase,
    isDiptote,
    diptoteReason,
    hasTanweenFath,
    hasTanweenDamm,
    hasTanweenKasr,
    looksAccusativeTanweenAlif,
    isInferredPresentVerb,
    inferredPresentPrefix: stemResolved.presentPrefix,
    isFiveVerbs: enc.isFiveVerbs,
    weakVerbType,
    hasFeminineTa: enc.hasFeminineTa,
    isDefiniteByIdafa,
    isDerivedParticiple,
    isNonHumanPlural,
    isImperativeVerb: false,
    isPassiveVoice,
    isVerbalNoun,
    isPurposeNoun,
    inferredByPattern,
    inferredPatternLabel,
    inferredWordClass,
    inferredTransitivity,
    inferredAnimacy,
    genderHint,
    closedClass: closedAfterStrip,
    lexicon: stemResolved.lexicon,
  };
}
