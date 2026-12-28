/**
 * Curated high-frequency school & literary Arabic nouns, adjectives,
 * participles, verbal nouns (مصادر), proper nouns, and diptotes (~300 entries).
 */

import type { Transitivity, VerbValency } from './verbsLexicon';

export type Animacy = 'human' | 'animal' | 'inanimate' | 'place' | 'time' | 'abstract';
export type SemanticClass = 'heart_masdar' | 'derived_adj' | 'animate' | 'place' | 'time' | 'abstract';

export interface OpenLexiconEntry {
  surface: string;
  normalized: string;
  wordClass: 'verb' | 'noun' | 'proper_noun';
  isAdjective?: boolean;
  isDerivedParticiple?: boolean;
  isNonHumanPlural?: boolean;
  isVerbalNoun?: boolean;
  semanticClass?: SemanticClass;
  transitivity?: Transitivity;
  valency?: VerbValency;
  transitive?: boolean;
  animacy?: Animacy;
  gender?: 'm' | 'f';
  presentForm?: string;
  weakType?: 'sound' | 'defective' | 'hollow' | 'assimilated';
  imperfectHint?: string;
  nounSubtype?: 'maqsur' | 'manqus';
  verbEntry?: {
    surface: string;
    transitive: boolean;
    transitivity: Transitivity;
    presentForm?: string;
    meaning: string;
    pattern: string;
  };
  root?: string;
  pattern?: string;
  meaning: string;
  pluralOrForm?: string;
  diptote?: boolean;
  diptoteReason?: string;
}

export const PROTECTED_TA_NOUNS = new Set([
  'بيت', 'بنت', 'وقت', 'اخت', 'صوت', 'موت', 'زيت', 'توت', 'حوت', 'نبات',
  'نعت', 'صمت', 'سبت',
]);

export const UNMARKED_FEMININE_SET = new Set([
  'شمس', 'ارض', 'نار', 'دار', 'يد', 'عين', 'نفس', 'بنت', 'ام', 'اخت', 'امراه', 'بيداء', 'خيل',
]);

export const NON_HUMAN_PLURAL_SET = new Set([
  'كتب', 'مدارس', 'مساجد', 'اقلام', 'بيوت', 'ابواب', 'اشجار', 'انهار', 'اوراق', 'جبال',
  'بحار', 'شوارع', 'منازل', 'حدائق', 'حدايق', 'دروس', 'قصص', 'رسائل', 'رسايل', 'صور',
  'غرف', 'اسواق', 'كلمات', 'سيارات', 'طائرات', 'طايرات', 'ايام', 'الوان', 'افعال', 'اسماء',
  'نجوم', 'قصائد', 'قصايد', 'مصابيح', 'مفاتيح', 'موائد', 'موايد', 'ازهار', 'نوافذ', 'مدن',
]);

export const DERIVED_STATE_ADJS = new Set([
  'شامخ', 'شامخا', 'سعيد', 'سعيدا', 'مبتسم', 'مبتسما', 'مسرع', 'مسرعا',
  'واقف', 'واقفا', 'جالس', 'جالسا', 'مسرور', 'مسرورا', 'فرح', 'فرحا',
  'حزين', 'حزينا', 'باكي', 'باكيا', 'ضاحك', 'ضاحكا', 'هادئ', 'هادئا',
  'مطمئن', 'مطمئنا', 'مستعد', 'مستعدا', 'نشط', 'نشطا', 'منتصر', 'منتصرا',
]);

export const PURPOSE_VERBAL_NOUNS = new Set([
  'رغبه', 'حبا', 'حب', 'خوفا', 'خوف', 'احتراما', 'احترام', 'طلبا', 'طلب',
  'ايمانا', 'ايمان', 'املا', 'امل', 'شكرا', 'شكر', 'طمعا', 'طمع',
  'حرصا', 'حرص', 'شوقا', 'شوق', 'دفاعا', 'دفاع', 'اخلاصا', 'اخلاص',
  'حفاظا', 'حفاظ', 'اعترافا', 'اعتراف', 'اكراما', 'اكرام', 'طاعه', 'سعيا', 'سعي',
]);

export const VERBAL_NOUN_SET = new Set([
  'قراءه', 'كتابه', 'نجاح', 'سير', 'اجتهاد', 'احترام', 'رغبه', 'حب', 'خوف', 'طلب',
  'امل', 'شكر', 'طمع', 'ايمان', 'حرص', 'شوق', 'دفاع', 'عمل', 'دراسه', 'جلوس',
  'نوم', 'اكل', 'شرب', 'سفر', 'فهم', 'حفظ', 'علم', 'تعلم', 'مساعده', 'صبر',
  'لعب', 'ركض', 'مشي', 'دخول', 'خروج', 'وقوف', 'ابتسام', 'ضحك', 'بكاء', 'استماع',
  'اصلاح', 'انتصار', 'اعتذار', 'تعاون', 'فوز', 'سعي', 'قضاء', 'بناء', 'رسم', 'شرح',
  'سوال', 'سؤال', 'جواب', 'دعاء', 'عوده', 'رجوع', 'وصول', 'قول', 'بدايه', 'حضور',
  'ضرب', 'اخلاص', 'حفاظ', 'اكرام', 'طاعه', 'عطاء', 'ترتيب', 'تطور', 'تفوق', 'غضب',
  'فرح', 'حزن', 'سرور',
]);

export const DIPTOTE_SET: Record<string, string> = {
  احمد: 'علم على وزن الفعل (أفعل)',
  ابراهيم: 'علم أعجمي',
  اسماعيل: 'علم أعجمي',
  اسحاق: 'علم أعجمي',
  يعقوب: 'علم أعجمي',
  يوسف: 'علم أعجمي',
  مريم: 'علم مؤنث معنوي',
  فاطمه: 'علم مؤنث لفظي ومعنوي',
  خديجه: 'علم مؤنث لفظي ومعنوي',
  عايشه: 'علم مؤنث لفظي ومعنوي',
  زينب: 'علم مؤنث معنوي',
  سلمي: 'اسم مؤنث مختوم بألف التأنيث المقصورة',
  ليلي: 'اسم مؤنث مختوم بألف التأنيث المقصورة',
  مكه: 'علم لمؤنث (مدينة)',
  دمشق: 'علم مؤنث معنوي',
  بغداد: 'علم مؤنث معنوي',
  مصر: 'علم مؤنث معنوي ثلاثي ساكن الوسط',
  عمر: 'علم على وزن فُعَل',
  عثمان: 'علم مختوم بألف ونون زائدتين',
  رمضان: 'علم مختوم بألف ونون زائدتين',
  شعبان: 'علم مختوم بألف ونون زائدتين',
  مساجد: 'صيغة منتهى الجموع (مفاعل)',
  مدارس: 'صيغة منتهى الجموع (مفاعل)',
  مصادر: 'صيغة منتهى الجموع (مفاعل)',
  شوارع: 'صيغة منتهى الجموع (مفاعل)',
  منازل: 'صيغة منتهى الجموع (مفاعل)',
  حدائق: 'صيغة منتهى الجموع (مفاعل)',
  حدايق: 'صيغة منتهى الجموع (مفاعل)',
  قصائد: 'صيغة منتهى الجموع (مفاعل)',
  قصايد: 'صيغة منتهى الجموع (مفاعل)',
  رسائل: 'صيغة منتهى الجموع (مفاعل)',
  رسايل: 'صيغة منتهى الجموع (مفاعل)',
  مصابيح: 'صيغة منتهى الجموع (مفاعيل)',
  مفاتيح: 'صيغة منتهى الجموع (مفاعيل)',
  قناديل: 'صيغة منتهى الجموع (مفاعيل)',
  تلاميذ: 'صيغة منتهى الجموع (مفاعيل)',
  علماء: 'اسم مختوم بألف التأنيث الممدودة (جمع)',
  شعراء: 'اسم مختوم بألف التأنيث الممدودة (جمع)',
  ادباء: 'اسم مختوم بألف التأنيث الممدودة (جمع)',
  صحراء: 'اسم مختوم بألف التأنيث الممدودة',
  بيداء: 'اسم مختوم بألف التأنيث الممدودة',
  بيضاء: 'صفة مختومة بألف التأنيث الممدودة',
  حمراء: 'صفة مختومة بألف التأنيث الممدودة',
  سوداء: 'صفة مختومة بألف التأنيث الممدودة',
  خضراء: 'صفة مختومة بألف التأنيث الممدودة',
  ابيض: 'صفة على وزن أفعل',
  احمر: 'صفة على وزن أفعل',
  اخضر: 'صفة على وزن أفعل',
  ازرق: 'صفة على وزن أفعل',
  اصفر: 'صفة على وزن أفعل',
  اسود: 'صفة على وزن أفعل',
  اكبر: 'صفة على وزن أفعل',
  اصغر: 'صفة على وزن أفعل',
  اجمل: 'صفة على وزن أفعل',
  افضل: 'صفة على وزن أفعل',
  اعظم: 'صفة على وزن أفعل',
  احسن: 'صفة على وزن أفعل',
  عطشان: 'صفة على وزن فَعْلان',
  جوعان: 'صفة على وزن فَعْلان',
  غضبان: 'صفة على وزن فَعْلان',
};

export const FIVE_NOUNS_MAP: Record<
  string,
  {
    baseSurface: string;
    caseHint: 'nominative' | 'accusative' | 'genitive';
    meaning: string;
    root?: string;
  }
> = {
  ابو: { baseSurface: 'أَبُو', caseHint: 'nominative', meaning: 'الوالد (من الأسماء الخمسة).', root: 'أ-ب-و' },
  ابا: { baseSurface: 'أَبَا', caseHint: 'accusative', meaning: 'الوالد (من الأسماء الخمسة).', root: 'أ-ب-و' },
  ابي: { baseSurface: 'أَبِي', caseHint: 'genitive', meaning: 'الوالد (من الأسماء الخمسة).', root: 'أ-ب-و' },
  اخو: { baseSurface: 'أَخُو', caseHint: 'nominative', meaning: 'الشقيق (من الأسماء الخمسة).', root: 'أ-خ-و' },
  اخا: { baseSurface: 'أَخَا', caseHint: 'accusative', meaning: 'الشقيق (من الأسماء الخمسة).', root: 'أ-خ-و' },
  اخي: { baseSurface: 'أَخِي', caseHint: 'genitive', meaning: 'الشقيق (من الأسماء الخمسة).', root: 'أ-خ-و' },
  حمو: { baseSurface: 'حَمُو', caseHint: 'nominative', meaning: 'أب الزوج أو الزوجة (من الأسماء الخمسة).', root: 'ح-م-و' },
  حما: { baseSurface: 'حَمَا', caseHint: 'accusative', meaning: 'أب الزوج أو الزوجة (من الأسماء الخمسة).', root: 'ح-م-و' },
  حمي: { baseSurface: 'حَمِي', caseHint: 'genitive', meaning: 'أب الزوج أو الزوجة (من الأسماء الخمسة).', root: 'ح-م-و' },
  فو: { baseSurface: 'فُو', caseHint: 'nominative', meaning: 'الفم (من الأسماء الخمسة).', root: 'ف-و-ه' },
  فا: { baseSurface: 'فَا', caseHint: 'accusative', meaning: 'الفم (من الأسماء الخمسة).', root: 'ف-و-ه' },
  ذو: { baseSurface: 'ذُو', caseHint: 'nominative', meaning: 'صاحب (من الأسماء الخمسة).', root: 'ذ-و' },
  ذا: { baseSurface: 'ذَا', caseHint: 'accusative', meaning: 'صاحب (من الأسماء الخمسة).', root: 'ذ-و' },
  ذي: { baseSurface: 'ذِي', caseHint: 'genitive', meaning: 'صاحب (من الأسماء الخمسة).', root: 'ذ-و' },
};

function n(
  surface: string,
  normalized: string,
  animacy: Animacy,
  gender: 'm' | 'f',
  meaning: string,
  opts?: {
    root?: string;
    pattern?: string;
    pluralOrForm?: string;
    isAdjective?: boolean;
    isDerivedParticiple?: boolean;
    isNonHumanPlural?: boolean;
    isVerbalNoun?: boolean;
    diptote?: boolean;
    diptoteReason?: string;
    nounSubtype?: 'maqsur' | 'manqus';
  }
): OpenLexiconEntry {
  return {
    surface,
    normalized,
    wordClass: 'noun',
    animacy,
    gender,
    meaning,
    ...opts,
  };
}

function p(
  surface: string,
  normalized: string,
  gender: 'm' | 'f',
  meaning: string,
  opts?: {
    root?: string;
    pattern?: string;
    diptote?: boolean;
    diptoteReason?: string;
    animacy?: Animacy;
    nounSubtype?: 'maqsur' | 'manqus';
  }
): OpenLexiconEntry {
  return {
    surface,
    normalized,
    wordClass: 'proper_noun',
    animacy: opts?.animacy || 'human',
    gender,
    meaning,
    root: opts?.root,
    pattern: opts?.pattern,
    diptote: opts?.diptote,
    diptoteReason: opts?.diptoteReason,
    nounSubtype: opts?.nounSubtype,
  };
}

export const DUAL_USE_ENTRIES: OpenLexiconEntry[] = [
  {
    surface: 'دَرْسٌ',
    normalized: 'درس',
    wordClass: 'noun',
    animacy: 'abstract',
    gender: 'm',
    root: 'د-ر-س',
    pattern: 'فَعْل',
    meaning: 'ما يُتعلّم ويُقرأ في حصة أو كتاب.',
    pluralOrForm: 'الجمع: دُرُوس',
    verbEntry: {
      surface: 'دَرَسَ',
      transitive: true,
      transitivity: 'transitive',
      presentForm: 'يَدْرُسُ',
      meaning: 'قرأ وتعلّم وحصّل العلم.',
      pattern: 'فَعَلَ',
    },
  },
  {
    surface: 'عِلْمٌ',
    normalized: 'علم',
    wordClass: 'noun',
    animacy: 'abstract',
    gender: 'm',
    root: 'ع-ل-م',
    pattern: 'فِعْل',
    isVerbalNoun: true,
    meaning: 'إدراك الشيء بحقيقته والمعرفة الراسخة.',
    pluralOrForm: 'الجمع: عُلُوم',
    verbEntry: {
      surface: 'عَلِمَ',
      transitive: true,
      transitivity: 'transitive',
      presentForm: 'يَعْلَمُ',
      meaning: 'عرف وتيقّن.',
      pattern: 'فَعِلَ',
    },
  },
];

export const NOUNS_LEXICON: OpenLexiconEntry[] = [
  // ── PROPER NOUNS & DIPTOTES ────────────────────────────────
  p('أَحْمَدُ', 'احمد', 'm', 'اسم علم لمذكر.', { root: 'ح-م-د', pattern: 'أَفْعَل', diptote: true, diptoteReason: 'علم على وزن الفعل (أفعل)' }),
  p('مُحَمَّدٌ', 'محمد', 'm', 'اسم علم لمذكر.', { root: 'ح-م-د', pattern: 'مُفَعَّل' }),
  p('زَيْدٌ', 'زيد', 'm', 'اسم علم لمذكر.', { root: 'ز-ي-د', pattern: 'فَعْل' }),
  p('عَلِيٌّ', 'علي', 'm', 'اسم علم لمذكر.', { root: 'ع-ل-و', pattern: 'فَعِيل' }),
  p('خَالِدٌ', 'خالد', 'm', 'اسم علم لمذكر.', { root: 'خ-ل-د', pattern: 'فَاعِل' }),
  p('سَعِيدٌ', 'سعيد', 'm', 'اسم علم لمذكر أو صفة.', { root: 'س-ع-د', pattern: 'فَعِيل' }),
  p('عُمَرُ', 'عمر', 'm', 'اسم علم لمذكر.', { root: 'ع-م-ر', pattern: 'فُعَل', diptote: true, diptoteReason: 'علم على وزن فُعَل' }),
  p('عُثْمَانُ', 'عثمان', 'm', 'اسم علم لمذكر.', { diptote: true, diptoteReason: 'علم مختوم بألف ونون زائدتين' }),
  p('إِبْرَاهِيمُ', 'ابراهيم', 'm', 'اسم علم أعجمي لمذكر.', { diptote: true, diptoteReason: 'علم أعجمي' }),
  p('يُوسُفُ', 'يوسف', 'm', 'اسم علم أعجمي لمذكر.', { diptote: true, diptoteReason: 'علم أعجمي' }),
  p('إِسْمَاعِيلُ', 'اسماعيل', 'm', 'اسم علم أعجمي لمذكر.', { diptote: true, diptoteReason: 'علم أعجمي' }),
  p('إِسْحَاقُ', 'اسحاق', 'm', 'اسم علم أعجمي لمذكر.', { diptote: true, diptoteReason: 'علم أعجمي' }),
  p('يَعْقُوبُ', 'يعقوب', 'm', 'اسم علم أعجمي لمذكر.', { diptote: true, diptoteReason: 'علم أعجمي' }),
  p('فَاطِمَةُ', 'فاطمه', 'f', 'اسم علم لمؤنث.', { root: 'ف-ط-م', pattern: 'فَاعِلَة', diptote: true, diptoteReason: 'علم مؤنث لفظي ومعنوي' }),
  p('مَرْيَمُ', 'مريم', 'f', 'اسم علم لمؤنث.', { diptote: true, diptoteReason: 'علم مؤنث معنوي' }),
  p('زَيْنَبُ', 'زينب', 'f', 'اسم علم لمؤنث.', { diptote: true, diptoteReason: 'علم مؤنث معنوي' }),
  p('خَدِيجَةُ', 'خديجه', 'f', 'اسم علم لمؤنث.', { diptote: true, diptoteReason: 'علم مؤنث لفظي ومعنوي' }),
  p('عَائِشَةُ', 'عايشه', 'f', 'اسم علم لمؤنث.', { diptote: true, diptoteReason: 'علم مؤنث لفظي ومعنوي' }),
  p('سَلْمَى', 'سلمي', 'f', 'اسم علم لمؤنث.', { diptote: true, diptoteReason: 'علم مختوم بألف التأنيث المقصورة', nounSubtype: 'maqsur' }),
  p('لَيْلَى', 'ليلي', 'f', 'اسم علم لمؤنث.', { diptote: true, diptoteReason: 'علم مختوم بألف التأنيث المقصورة', nounSubtype: 'maqsur' }),
  p('مَكَّةُ', 'مكه', 'f', 'البلد الحرام.', { animacy: 'place', diptote: true, diptoteReason: 'علم لمؤنث (مدينة)' }),
  p('بَغْدَادُ', 'بغداد', 'f', 'عاصمة العراق.', { animacy: 'place', diptote: true, diptoteReason: 'علم مؤنث معنوي' }),
  p('دِمَشْقُ', 'دمشق', 'f', 'عاصمة سوريا.', { animacy: 'place', diptote: true, diptoteReason: 'علم مؤنث معنوي' }),
  p('مِصْرُ', 'مصر', 'f', 'دولة عربية عريقة.', { animacy: 'place', diptote: true, diptoteReason: 'علم مؤنث معنوي ثلاثي ساكن الوسط' }),
  p('رَمَضَانُ', 'رمضان', 'm', 'شهر الصيام المبارك.', { animacy: 'time', diptote: true, diptoteReason: 'علم مختوم بألف ونون زائدتين' }),
  p('اللَّه', 'الله', 'm', 'لفظ الجلالة، علم على الذات الإلهية.', { root: 'أ-ل-ه', animacy: 'human' }),

  // ── HUMANS & PROFESSIONS ───────────────────────────────────
  n('وَلَد', 'ولد', 'human', 'm', 'الطفل أو الابن الذكر.', { root: 'و-ل-د', pattern: 'فَعَل', pluralOrForm: 'الجمع: أَوْلاد' }),
  n('بِنْت', 'بنت', 'human', 'f', 'الابنة أو الفتاة.', { root: 'ب-ن-ي', pattern: 'فِعْل', pluralOrForm: 'الجمع: بَنات' }),
  n('رَجُل', 'رجل', 'human', 'm', 'الذكر البالغ.', { root: 'ر-ج-ل', pattern: 'فَعُل', pluralOrForm: 'الجمع: رِجال' }),
  n('امْرَأَة', 'امراه', 'human', 'f', 'الأنثى البالغة.', { root: 'م-ر-أ', pattern: 'اِفْعَلَة', pluralOrForm: 'الجمع: نِساء' }),
  n('طِفْل', 'طفل', 'human', 'm', 'الصغير من الأولاد.', { root: 'ط-ف-ل', pattern: 'فِعْل', pluralOrForm: 'الجمع: أَطْفال' }),
  n('طِفْلَة', 'طفله', 'human', 'f', 'الصغيرة من البنات.', { root: 'ط-ف-ل', pattern: 'فِعْلَة' }),
  n('فَتًى', 'فتي', 'human', 'm', 'الشاب اليافع.', { root: 'ف-ت-و', pattern: 'فَعَل', pluralOrForm: 'الجمع: فِتْيان', nounSubtype: 'maqsur' }),
  n('أَب', 'اب', 'human', 'm', 'الوالد.', { root: 'أ-ب-و', pluralOrForm: 'الجمع: آباء' }),
  n('أُمّ', 'ام', 'human', 'f', 'الوالدة.', { root: 'أ-م-م', pluralOrForm: 'الجمع: أُمَّهات' }),
  n('أَخ', 'اخ', 'human', 'm', 'الشقيق الذكر.', { root: 'أ-خ-و', pluralOrForm: 'الجمع: إِخْوة' }),
  n('أُخْت', 'اخت', 'human', 'f', 'الشقيقة الأنثى.', { root: 'أ-خ-و', pluralOrForm: 'الجمع: أَخَوات' }),
  n('طَالِب', 'طالب', 'human', 'm', 'متعلّم يطلب العلم.', { root: 'ط-ل-ب', pattern: 'فَاعِل', pluralOrForm: 'الجمع: طُلّاب' }),
  n('طُلَّاب', 'طلاب', 'human', 'm', 'جمع طالب (المتعلّمون).', { root: 'ط-ل-ب', pattern: 'فُعَّال' }),
  n('طَالِبَة', 'طالبه', 'human', 'f', 'متعلّمة تطلب العلم.', { root: 'ط-ل-ب', pattern: 'فَاعِلَة', pluralOrForm: 'الجمع: طَالِبات' }),
  n('تِلْمِيذ', 'تلميذ', 'human', 'm', 'المتعلّم في المدرسة.', { pluralOrForm: 'الجمع: تَلامِيذ' }),
  n('تَلَامِيذ', 'تلاميذ', 'human', 'm', 'جمع تلميذ.', { pattern: 'فَعَالِيل', diptote: true, diptoteReason: 'صيغة منتهى الجموع (مفاعيل)' }),
  n('تِلْمِيذَة', 'تلميذه', 'human', 'f', 'المتعلّمة في المدرسة.', { pluralOrForm: 'الجمع: تِلْمِيذات' }),
  n('مُعَلِّم', 'معلم', 'human', 'm', 'مَن يُعلّم الناس العلم والتربية.', { root: 'ع-ل-م', pattern: 'مُفَعِّل', pluralOrForm: 'الجمع: مُعَلِّمون' }),
  n('مُعَلِّمَة', 'معلمه', 'human', 'f', 'مَن تُعلّم العلم والتربية.', { root: 'ع-ل-م', pattern: 'مُفَعِّلَة', pluralOrForm: 'الجمع: مُعَلِّمات' }),
  n('أُسْتَاذ', 'استاذ', 'human', 'm', 'معلّم ومربٍّ متمرّس.', { pluralOrForm: 'الجمع: أَساتِذة' }),
  n('صَدِيق', 'صديق', 'human', 'm', 'الصاحب الوفي الصادق.', { root: 'ص-د-ق', pattern: 'فَعِيل', pluralOrForm: 'الجمع: أَصْدِقاء' }),
  n('صَدِيقَة', 'صديقه', 'human', 'f', 'الصاحبة الوفية.', { root: 'ص-د-ق', pattern: 'فَعِيلَة' }),
  n('طَبِيب', 'طبيب', 'human', 'm', 'مَن يعالج المرضى.', { root: 'ط-ب-ب', pattern: 'فَعِيل', pluralOrForm: 'الجمع: أَطِبّاء' }),
  n('طَبِيبَة', 'طبيبه', 'human', 'f', 'مَن تعالج المرضى.', { root: 'ط-ب-ب', pattern: 'فَعِيلَة' }),
  n('مُهَنْدِس', 'مهندس', 'human', 'm', 'مختصّ في التصميم والبناء.', { pluralOrForm: 'الجمع: مُهَنْدِسون' }),
  n('مُهَنْدِسَة', 'مهندسه', 'human', 'f', 'مختصّة في التصميم والبناء.', { pluralOrForm: 'الجمع: مُهَنْدِسات' }),
  n('مُزَارِع', 'مزارع', 'human', 'm', 'مَن يفلح الأرض ويزرعها.', { root: 'ز-ر-ع', pattern: 'مُفَاعِل', pluralOrForm: 'الجمع: مُزَارِعون' }),
  n('فَلَّاح', 'فلاح', 'human', 'm', 'الزارع الذي يعتني بالحقل.', { root: 'ف-ل-ح', pattern: 'فَعَّال' }),
  n('لَاعِب', 'لاعب', 'human', 'm', 'مَن يمارس الرياضة واللعب.', { root: 'ل-ع-ب', pattern: 'فَاعِل', pluralOrForm: 'الجمع: لَاعِبون' }),
  n('مُدِير', 'مدير', 'human', 'm', 'المسؤول عن إدارة مؤسسة أو مدرسة.', { root: 'د-و-ر', pattern: 'مُفْعِل', pluralOrForm: 'الجمع: مُدِيرون / مُدَرَاء' }),
  n('مُدِيرَة', 'مديره', 'human', 'f', 'المسؤولة عن إدارة مؤسسة.', { root: 'د-و-ر', pattern: 'مُفْعِلَة' }),
  n('عَامِل', 'عامل', 'human', 'm', 'مَن يؤدّي عملاً وحرفةً.', { root: 'ع-م-ل', pattern: 'فَاعِل', pluralOrForm: 'الجمع: عُمّال' }),
  n('قَاضٍ', 'قاضي', 'human', 'm', 'مَن يحكم بين الناس بالعدل.', { root: 'ق-ض-ي', pattern: 'فَاعِل', nounSubtype: 'manqus' }),
  n('سَاعٍ', 'ساعي', 'human', 'm', 'مَن يسعى في أمر أو رسالة.', { root: 'س-ع-ي', pattern: 'فَاعِل', nounSubtype: 'manqus' }),
  n('دَاعٍ', 'داعي', 'human', 'm', 'مَن يدعو إلى الخير.', { root: 'د-ع-و', pattern: 'فَاعِل', nounSubtype: 'manqus' }),
  n('شَاعِر', 'شاعر', 'human', 'm', 'ناظم الشعر.', { root: 'ش-ع-ر', pattern: 'فَاعِل', pluralOrForm: 'الجمع: شُعَراء' }),
  n('شُعَرَاء', 'شعراء', 'human', 'm', 'جمع شاعر.', { root: 'ش-ع-ر', pattern: 'فُعَلَاء', diptote: true, diptoteReason: 'اسم مختوم بألف التأنيث الممدودة (جمع)' }),
  n('عَالِم', 'عالم', 'human', 'm', 'صاحب العلم والمعرفة.', { root: 'ع-ل-م', pattern: 'فَاعِل', pluralOrForm: 'الجمع: عُلَماء' }),
  n('عُلَمَاء', 'علماء', 'human', 'm', 'جمع عالِم.', { root: 'ع-ل-م', pattern: 'فُعَلَاء', diptote: true, diptoteReason: 'اسم مختوم بألف التأنيث الممدودة (جمع)' }),
  n('كَاتِب', 'كاتب', 'human', 'm', 'مؤلف الكتب والمقالات.', { root: 'ك-ت-ب', pattern: 'فَاعِل' }),
  n('تَاجِر', 'تاجر', 'human', 'm', 'مَن يشتغل بالبيع والشراء.', { root: 'ت-ج-ر', pattern: 'فَاعِل' }),
  n('سَائِق', 'سائق', 'human', 'm', 'قائد المركبة.', { root: 'س-و-ق', pattern: 'فَاعِل' }),
  n('طَبَّاخ', 'طباخ', 'human', 'm', 'مَن يُعدّ الطعام.', { root: 'ط-ب-خ', pattern: 'فَعَّال' }),
  n('جُنْدِي', 'جندي', 'human', 'm', 'أحد أفراد الجيش.', { root: 'ج-ن-د' }),
  n('شُرْطِي', 'شرطي', 'human', 'm', 'حافظ الأمن والنظام.', { root: 'ش-ر-ط' }),
  n('إِنْسَان', 'انسان', 'human', 'm', 'الكائن البشري.', { root: 'أ-ن-س' }),
  n('نَاس', 'ناس', 'human', 'm', 'جماعة البشر.', { root: 'أ-ن-س' }),
  n('مُسَافِر', 'مسافر', 'human', 'm', 'الذي ينتقل في سفر.', { root: 'س-ف-ر', pattern: 'مُفَاعِل', isDerivedParticiple: true }),
  n('ضَيْف', 'ضيف', 'human', 'm', 'القادم للزيارة والإكرام.', { root: 'ض-ي-ف', pluralOrForm: 'الجمع: ضُيُوف' }),
  n('جَار', 'جار', 'human', 'm', 'المقيم بجوار المسكن.', { root: 'ج-و-ر', pluralOrForm: 'الجمع: جِيرَان' }),
  n('مُوَاطِن', 'مواطن', 'human', 'm', 'المقيم في وطنه.', { root: 'و-ط-ن', pattern: 'مُفَاعِل' }),
  n('مَرْضَى', 'مرضي', 'human', 'm', 'جمع مريض.', { root: 'م-ر-ض', nounSubtype: 'maqsur' }),

  // ── ANIMALS ────────────────────────────────────────────────
  n('قِطّ', 'قط', 'animal', 'm', 'حيوان أليف.', { pluralOrForm: 'الجمع: قِطَط' }),
  n('كَلْب', 'كلب', 'animal', 'm', 'حيوان أليف وفيّ.', { pluralOrForm: 'الجمع: كِلاب' }),
  n('حِصَان', 'حصان', 'animal', 'm', 'الفرس السريع.', { pluralOrForm: 'الجمع: أَحْصِنة' }),
  n('خَيْل', 'خيل', 'animal', 'f', 'جماعة الفرس (اسم جمع يُعامل معاملة المؤنث).', { root: 'خ-ي-ل' }),
  n('أَسَد', 'اسد', 'animal', 'm', 'ملك الغابة.', { pluralOrForm: 'الجمع: أُسُود' }),
  n('جَمَل', 'جمل', 'animal', 'm', 'سفينة الصحراء.', { pluralOrForm: 'الجمع: جِمال' }),
  n('بَقَرَة', 'بقره', 'animal', 'f', 'حيوان داجن حلوب.'),
  n('طَائِر', 'طائر', 'animal', 'm', 'كل ذي جناحين يطير.', { root: 'ط-ي-ر', pattern: 'فَاعِل', pluralOrForm: 'الجمع: طُيُور' }),
  n('عُصْفُور', 'عصفور', 'animal', 'm', 'طائر صغير مغرّد.', { pluralOrForm: 'الجمع: عَصافِير' }),
  n('سَمَك', 'سمك', 'animal', 'm', 'كائن يعيش في الماء.'),
  n('حُوت', 'حوت', 'animal', 'm', 'حيوان بحري ضخم.'),
  n('نَحْلَة', 'نحله', 'animal', 'f', 'حشرة منتجة للعسل.'),
  n('غَزَال', 'غزال', 'animal', 'm', 'حيوان بري رشيق.'),

  // ── FOOD & DRINKS ──────────────────────────────────────────
  n('تُفَّاح', 'تفاح', 'inanimate', 'm', 'فاكهة التفاح المعروفة.', { root: 'ت-ف-ح', pattern: 'فُعَّال' }),
  n('تُفَّاحَة', 'تفاحه', 'inanimate', 'f', 'ثمرة واحدة من التفاح.', { root: 'ت-ف-ح', pattern: 'فُعَّالَة' }),
  n('بُرْتُقَال', 'برتقال', 'inanimate', 'm', 'فاكهة حمضية غنية بالفيتامين.'),
  n('مَوْز', 'موز', 'inanimate', 'm', 'فاكهة صفراء حلوة المذاق.'),
  n('تُوت', 'توت', 'inanimate', 'm', 'ثمر صغير حلو المذاق.'),
  n('خُبْز', 'خبز', 'inanimate', 'm', 'الطعام المخبوز من الدقيق.', { root: 'خ-ب-ز', pattern: 'فُعْل' }),
  n('حَلِيب', 'حليب', 'inanimate', 'm', 'اللبن الطازج المغذّي.', { root: 'ح-ل-ب', pattern: 'فَعِيل' }),
  n('طَعَام', 'طعام', 'inanimate', 'm', 'ما يُؤكل ويتغذّى به.', { root: 'ط-ع-م', pattern: 'فَعَال' }),
  n('فُطُور', 'فطور', 'inanimate', 'm', 'وجبة الصباح.', { root: 'ف-ط-ر', pattern: 'فُعُول' }),
  n('غَدَاء', 'غداء', 'inanimate', 'm', 'وجبة وسط النهار.'),
  n('عَشَاء', 'عشاء', 'inanimate', 'm', 'وجبة المساء.'),
  n('قَهْوَة', 'قهوه', 'inanimate', 'f', 'مشروب داكن يُعدّ من البن.'),
  n('شَاي', 'شاي', 'inanimate', 'm', 'مشروب ساخن من أوراق الشاي.'),
  n('مَاء', 'ماء', 'inanimate', 'm', 'السائل الشفاف أساس الحياة.', { root: 'م-و-ه', pattern: 'فَعَل' }),
  n('عَصِير', 'عصير', 'inanimate', 'm', 'ما يُعصر من الفواكه.', { root: 'ع-ص-ر', pattern: 'فَعِيل' }),
  n('عَسَل', 'عسل', 'inanimate', 'm', 'سائل حلو تنتجه النحل.'),
  n('زَيْت', 'زيت', 'inanimate', 'm', 'سائل دهني نباتي كزيت الزيتون.'),
  n('أَرُزّ', 'ارز', 'inanimate', 'm', 'حبوب غذائية معروفة.'),
  n('لَحْم', 'لحم', 'inanimate', 'm', 'مادة الغذاء البروتينية.'),
  n('جُبْن', 'جبن', 'inanimate', 'm', 'طعام يُصنع من الحليب.'),
  n('تَمْر', 'تمر', 'inanimate', 'm', 'ثمر النخيل.'),
  n('عِنَب', 'عنب', 'inanimate', 'm', 'ثمر الكرم.'),
  n('زَيْتُون', 'زيتون', 'inanimate', 'm', 'ثمر شجرة الزيتون المباركة.'),

  // ── OBJECTS, SCHOOL & TRANSPORT ────────────────────────────
  n('كِتَاب', 'كتاب', 'inanimate', 'm', 'صحائف مجموعة بين دفتين.', { root: 'ك-ت-ب', pattern: 'فِعَال', pluralOrForm: 'الجمع: كُتُب' }),
  n('كُتُب', 'كتب', 'inanimate', 'f', 'جمع كتاب (تُعامل معاملة المفرد المؤنث).', { root: 'ك-ت-ب', pattern: 'فُعُل', isNonHumanPlural: true }),
  n('قَلَم', 'قلم', 'inanimate', 'm', 'أداة الكتابة.', { root: 'ق-ل-م', pattern: 'فَعَل', pluralOrForm: 'الجمع: أَقْلام' }),
  n('أَقْلَام', 'اقلام', 'inanimate', 'f', 'جمع قلم.', { root: 'ق-ل-م', pattern: 'أَفْعَال', isNonHumanPlural: true }),
  n('دَفْتَر', 'دفتر', 'inanimate', 'm', 'كراسة أوراق للكتابة.', { pluralOrForm: 'الجمع: دَفاتِر' }),
  n('وَرَقَة', 'ورقه', 'inanimate', 'f', 'صحيفة رقيقة للكتابة أو من الشجر.', { root: 'و-ر-ق' }),
  n('سَبُّورَة', 'سبوره', 'inanimate', 'f', 'لوح الكتابة والشرح في الصف.'),
  n('قِصَّة', 'قصه', 'inanimate', 'f', 'حكاية أدبية تُروى.', { root: 'ق-ص-ص', pattern: 'فِعْلَة', pluralOrForm: 'الجمع: قِصَص' }),
  n('قَصِيدَة', 'قصيده', 'inanimate', 'f', 'مجموعة أبيات شعرية مترابطة.', { root: 'ق-ص-د', pluralOrForm: 'الجمع: قَصائِد' }),
  n('قَصَائِد', 'قصائد', 'inanimate', 'f', 'جمع قصيدة.', { root: 'ق-ص-د', pattern: 'فَعَائِل', isNonHumanPlural: true, diptote: true, diptoteReason: 'صيغة منتهى الجموع (مفاعل)' }),
  n('رِسَالَة', 'رساله', 'inanimate', 'f', 'خطاب مكتوب يُرسل لآخر.', { root: 'ر-س-ل', pattern: 'فِعَالَة', pluralOrForm: 'الجمع: رَسائِل' }),
  n('رَسَائِل', 'رسائل', 'inanimate', 'f', 'جمع رسالة.', { root: 'ر-س-ل', pattern: 'فَعَائِل', isNonHumanPlural: true, diptote: true, diptoteReason: 'صيغة منتهى الجموع (مفاعل)' }),
  n('وَاجِب', 'واجب', 'abstract', 'm', 'فرض أو مهمة مطلوبة.', { root: 'و-ج-ب', pattern: 'فَاعِل' }),
  n('امْتِحَان', 'امتحان', 'abstract', 'm', 'اختبار لقياس مستوى الطالب.', { root: 'م-ح-ن', pattern: 'اِفْتِعَال' }),
  n('لَوْحَة', 'لوحه', 'inanimate', 'f', 'سطح للرسم أو العرض.', { root: 'ل-و-ح' }),
  n('صُورَة', 'صوره', 'inanimate', 'f', 'شكل مرئي أو فوتوغرافي.', { root: 'ص-و-ر', pluralOrForm: 'الجمع: صُوَر' }),
  n('هَاتِف', 'هاتف', 'inanimate', 'm', 'جهاز الاتصال.', { root: 'ه-ت-ف', pattern: 'فَاعِل' }),
  n('حَاسُوب', 'حاسوب', 'inanimate', 'm', 'جهاز الحاسب الآلي.', { root: 'ح-س-ب', pattern: 'فَاعُول' }),
  n('كُرَة', 'كره', 'inanimate', 'f', 'أداة مستديرة للعب الرياضي.'),
  n('سَيَّارَة', 'سياره', 'inanimate', 'f', 'مركبة آلية للنقل.', { root: 'س-ي-ر', pattern: 'فَعَّالَة', pluralOrForm: 'الجمع: سَيّارات' }),
  n('قِطَار', 'قطار', 'inanimate', 'm', 'وسيلة نقل تسير على السكك.', { root: 'ق-ط-ر', pattern: 'فِعَال' }),
  n('طَائِرَة', 'طائره', 'inanimate', 'f', 'مركبة تطير في الجو.', { root: 'ط-ي-ر', pattern: 'فَاعِلَة' }),
  n('سَفِينَة', 'سفينه', 'inanimate', 'f', 'مركب يسير في البحر.', { root: 'س-ف-ن', pluralOrForm: 'الجمع: سُفُن' }),
  n('بَاب', 'باب', 'inanimate', 'm', 'مدخل البيت أو الغرفة.', { root: 'ب-و-ب', pattern: 'فَعَل', pluralOrForm: 'الجمع: أَبْواب' }),
  n('نَافِذَة', 'نافذه', 'inanimate', 'f', 'فتحة في الجدار للنور والهواء.', { root: 'ن-ف-ذ', pattern: 'فَاعِلَة', pluralOrForm: 'الجمع: نَوافِذ' }),
  n('شَجَرَة', 'شجره', 'inanimate', 'f', 'نبات قائم على ساق.', { root: 'ش-ج-ر', pattern: 'فَعَلَة', pluralOrForm: 'الجمع: أَشْجار' }),
  n('أَشْجَار', 'اشجار', 'inanimate', 'f', 'جمع شجرة.', { root: 'ش-ج-ر', pattern: 'أَفْعَال', isNonHumanPlural: true }),
  n('نَبَات', 'نبات', 'inanimate', 'm', 'ما ينبت في الأرض من شجر وزرع.', { root: 'ن-ب-ت', pattern: 'فَعَال' }),
  n('وَرْدَة', 'ورده', 'inanimate', 'f', 'زهرة طيبة الرائحة.', { root: 'و-ر-د', pattern: 'فَعْلَة', pluralOrForm: 'الجمع: وُرُود' }),
  n('حَقِيبَة', 'حقيبه', 'inanimate', 'f', 'أداة لحمل الكتب أو الأمتعة.', { pluralOrForm: 'الجمع: حَقائِب' }),
  n('مِفْتَاح', 'مفتاح', 'inanimate', 'm', 'أداة فتح الأقفال.', { root: 'ف-ت-ح', pattern: 'مِفْعَال', pluralOrForm: 'الجمع: مَفاتِيح' }),
  n('مِصْبَاح', 'مصباح', 'inanimate', 'm', 'أداة الإضاءة.', { root: 'ص-ب-ح', pattern: 'مِفْعَال', pluralOrForm: 'الجمع: مَصابِيح' }),
  n('مَصَابِيح', 'مصابيح', 'inanimate', 'f', 'جمع مصباح.', { root: 'ص-ب-ح', pattern: 'مَفَاعِيل', isNonHumanPlural: true, diptote: true, diptoteReason: 'صيغة منتهى الجموع (مفاعيل)' }),
  n('سَاعَة', 'ساعه', 'inanimate', 'f', 'أداة قياس الوقت أو ستون دقيقة.'),
  n('طَاوِلَة', 'طاوله', 'inanimate', 'f', 'مائدة مسطّحة للعمل أو الطعام.'),
  n('كُرْسِي', 'كرسي', 'inanimate', 'm', 'مقعد للجلوس.'),
  n('ثَوْب', 'ثوب', 'inanimate', 'm', 'اللباس والرداء.'),
  n('قَمِيص', 'قميص', 'inanimate', 'm', 'ثوب يغطي أعلى البدن.'),
  n('مَعْجَم', 'معجم', 'inanimate', 'm', 'كتاب يجمع مفردات اللغة.', { root: 'ع-ج-م' }),
  n('نَار', 'نار', 'inanimate', 'f', 'اللهب المتقد.', { root: 'ن-و-ر', pluralOrForm: 'الجمع: نِيران' }),
  n('يَد', 'يد', 'inanimate', 'f', 'العضو من الكتف إلى الأصابع.', { root: 'ي-د-ي', pluralOrForm: 'الجمع: أَيْدٍ' }),
  n('عَيْن', 'عين', 'inanimate', 'f', 'عضو البصر أو نبع الماء.', { root: 'ع-ي-ن', pluralOrForm: 'الجمع: عُيُون / أَعْيُن' }),
  n('صَوْت', 'صوت', 'abstract', 'm', 'ما يُسمع بالأذن.', { root: 'ص-و-ت', pluralOrForm: 'الجمع: أَصْوات' }),

  // ── PLACES & NATURE ────────────────────────────────────────
  n('مَدْرَسَة', 'مدرسه', 'place', 'f', 'مكان التعلّم والدراسة.', { root: 'د-ر-س', pattern: 'مَفْعَلَة', pluralOrForm: 'الجمع: مَدَارِس' }),
  n('مَدَارِس', 'مدارس', 'place', 'f', 'جمع مدرسة.', { root: 'د-ر-س', pattern: 'مَفَاعِل', isNonHumanPlural: true, diptote: true, diptoteReason: 'صيغة منتهى الجموع (مفاعل)' }),
  n('مَكْتَبَة', 'مكتبه', 'place', 'f', 'مكان حفظ الكتب والمطالعة.', { root: 'ك-ت-ب', pattern: 'مَفْعَلَة', pluralOrForm: 'الجمع: مَكْتَبات' }),
  n('بَيْت', 'بيت', 'place', 'm', 'مسكن الإنسان وداره.', { root: 'ب-ي-ت', pattern: 'فَعْل', pluralOrForm: 'الجمع: بُيُوت' }),
  n('دَار', 'دار', 'place', 'f', 'البيت والمنزل.', { root: 'د-و-ر', pluralOrForm: 'الجمع: دِيَار / دُور' }),
  n('مَنْزِل', 'منزل', 'place', 'm', 'المسكن والدار.', { root: 'ن-ز-ل', pattern: 'مَفْعِل', pluralOrForm: 'الجمع: مَنازِل' }),
  n('حَدِيقَة', 'حديقه', 'place', 'f', 'بستان ذو أشجار وأزهار.', { root: 'ح-د-ق', pattern: 'فَعِيلَة', pluralOrForm: 'الجمع: حَدائق' }),
  n('حَدَائِق', 'حدائق', 'place', 'f', 'جمع حديقة.', { root: 'ح-د-ق', pattern: 'فَعَائِل', isNonHumanPlural: true, diptote: true, diptoteReason: 'صيغة منتهى الجموع (مفاعل)' }),
  n('مَسْجِد', 'مسجد', 'place', 'm', 'مكان العبادة والصلاة.', { root: 'س-ج-د', pattern: 'مَفْعِل', pluralOrForm: 'الجمع: مَساجِد' }),
  n('مَسَاجِد', 'مساجد', 'place', 'f', 'جمع مسجد.', { root: 'س-ج-د', pattern: 'مَفَاعِل', isNonHumanPlural: true, diptote: true, diptoteReason: 'صيغة منتهى الجموع (مفاعل)' }),
  n('مَدِينَة', 'مدينه', 'place', 'f', 'تجمع عمراني كبير.', { root: 'م-د-ن', pattern: 'فَعِيلَة', pluralOrForm: 'الجمع: مُدُن' }),
  n('غُرْفَة', 'غرفه', 'place', 'f', 'حُجرة في المنزل أو البناء.', { root: 'غ-ر-ف', pattern: 'فُعْلَة', pluralOrForm: 'الجمع: غُرَف' }),
  n('فَصْل', 'فصل', 'place', 'm', 'قاعة الدراسة أو أحد فصول السنة.', { root: 'ف-ص-ل', pattern: 'فَعْل', pluralOrForm: 'الجمع: فُصُول' }),
  n('صَفّ', 'صف', 'place', 'm', 'الفصل الدراسي أو السطر المنتظم.', { root: 'ص-ف-ف', pluralOrForm: 'الجمع: صُفُوف' }),
  n('قَاعَة', 'قاعه', 'place', 'f', 'حجرة واسعة للاجتماعات أو المحاضرات.'),
  n('سُوق', 'سوق', 'place', 'm', 'مكان البيع والشراء.', { root: 'س-و-ق', pattern: 'فُعْل', pluralOrForm: 'الجمع: أَسْواق' }),
  n('مَلْعَب', 'ملعب', 'place', 'm', 'مكان اللعب وممارسة الرياضة.', { root: 'ل-ع-ب', pattern: 'مَفْعَل' }),
  n('مَطَار', 'مطار', 'place', 'm', 'محطة إقلاع وهبوط الطائرات.', { root: 'ط-ي-ر', pattern: 'مَفْعَل' }),
  n('مُسْتَشْفَى', 'مستشفي', 'place', 'm', 'مكان علاج المرضى.', { root: 'ش-ف-ي', pattern: 'مُسْتَفْعَل', nounSubtype: 'maqsur' }),
  n('نَهْر', 'نهر', 'place', 'm', 'مجرى مائي عذب كبير.', { root: 'ن-ه-ر', pattern: 'فَعْل', pluralOrForm: 'الجمع: أَنْهار' }),
  n('أَنْهَار', 'انهار', 'place', 'f', 'جمع نهر.', { root: 'ن-ه-ر', pattern: 'أَفْعَال', isNonHumanPlural: true }),
  n('بَحْر', 'بحر', 'place', 'm', 'مسطح مائي مالح واسع.', { root: 'ب-ح-ر', pattern: 'فَعْل', pluralOrForm: 'الجمع: بِحار' }),
  n('جَبَل', 'جبل', 'place', 'm', 'مرتفع صخري عظيم من الأرض.', { root: 'ج-ب-ل', pattern: 'فَعَل', pluralOrForm: 'الجمع: جِبال' }),
  n('أَرْض', 'ارض', 'place', 'f', 'الكوكب الذي نسكنه.', { root: 'أ-ر-ض', pattern: 'فَعْل', pluralOrForm: 'الجمع: أَراضٍ' }),
  n('سَمَاء', 'سماء', 'inanimate', 'f', 'كل ما علا فوق الأرض.', { root: 'س-م-و', pattern: 'فَعَال', pluralOrForm: 'الجمع: سَماوات' }),
  n('شَمْس', 'شمس', 'inanimate', 'f', 'الكوكب المضيء نهاراً.', { root: 'ش-م-س', pattern: 'فَعْل' }),
  n('قَمَر', 'قمر', 'inanimate', 'm', 'الجرم المضيء ليلاً.', { root: 'ق-م-ر', pattern: 'فَعَل' }),
  n('نَجْم', 'نجم', 'inanimate', 'm', 'جرم مضيء في السماء.', { root: 'ن-ج-م', pattern: 'فَعْل', pluralOrForm: 'الجمع: نُجُوم' }),
  n('نُجُوم', 'نجوم', 'inanimate', 'f', 'جمع نجم.', { root: 'ن-ج-م', pattern: 'فُعُول', isNonHumanPlural: true }),
  n('طَرِيق', 'طريق', 'place', 'm', 'سبيل يُسلك للمرور.', { root: 'ط-ر-ق', pattern: 'فَعِيل' }),
  n('شَارِع', 'شارع', 'place', 'm', 'طريق واسع في المدينة.', { root: 'ش-ر-ع', pattern: 'فَاعِل' }),
  n('قَرْيَة', 'قريه', 'place', 'f', 'تجمع سكاني صغير.', { pluralOrForm: 'الجمع: قُرًى' }),
  n('جَامِعَة', 'جامعه', 'place', 'f', 'مؤسسة التعليم العالي.', { root: 'ج-م-ع', pattern: 'فَاعِلَة' }),
  n('بُسْتَان', 'بستان', 'place', 'm', 'أرض مغروسة بالشجر والثمر.'),
  n('صَحْرَاء', 'صحراء', 'place', 'f', 'أرض واسعة قليلة الماء.', { diptote: true, diptoteReason: 'اسم مختوم بألف التأنيث الممدودة' }),
  n('بَيْدَاء', 'بيداء', 'place', 'f', 'الصحراء الواسعة.', { diptote: true, diptoteReason: 'اسم مختوم بألف التأنيث الممدودة' }),
  n('وَطَن', 'وطن', 'place', 'm', 'البلد الذي ينتمي إليه الإنسان.'),

  // ── TIME, ABSTRACT & VERBAL NOUNS (المصادر) ────────────────
  n('وَقْت', 'وقت', 'time', 'm', 'مقدار من الزمان.', { pluralOrForm: 'الجمع: أَوْقات' }),
  n('صَبَاح', 'صباح', 'time', 'm', 'أول النهار.', { root: 'ص-ب-ح', pattern: 'فَعَال' }),
  n('مَسَاء', 'مساء', 'time', 'm', 'آخر النهار وبداية الليل.', { root: 'م-س-و', pattern: 'فَعَال' }),
  n('يَوْم', 'يوم', 'time', 'm', 'مدة أربع وعشرين ساعة.', { pluralOrForm: 'الجمع: أَيّام' }),
  n('أَيَّام', 'ايام', 'time', 'f', 'جمع يوم.', { isNonHumanPlural: true }),
  n('لَيْل', 'ليل', 'time', 'm', 'الزمن من الغروب حتى الفجر.', { pluralOrForm: 'الجمع: لَيالٍ' }),
  n('نَهَار', 'نهار', 'time', 'm', 'الزمن من طلوع الفجر إلى الغروب.', { root: 'ن-ه-ر' }),
  n('غَد', 'غد', 'time', 'm', 'اليوم التالي لهذا اليوم.'),
  n('سَبْت', 'سبت', 'time', 'm', 'أحد أيام الأسبوع.'),
  n('أُسْبُوع', 'اسبوع', 'time', 'm', 'سبعة أيام متتابعة.'),
  n('شَهْر', 'شهر', 'time', 'm', 'نحو ثلاثين يوماً.'),
  n('سَنَة', 'سنه', 'time', 'f', 'اثنا عشر شهراً.'),
  n('نُور', 'نور', 'abstract', 'm', 'الضياء والهداية.', { root: 'ن-و-ر', pattern: 'فُعْل' }),
  n('جَوّ', 'جو', 'abstract', 'm', 'حالة الطقس والهواء.', { pluralOrForm: 'الجمع: أَجْواء' }),
  n('طَقْس', 'طقس', 'abstract', 'm', 'حالة الجو في مكان ووقت.'),
  n('هَوَاء', 'هواء', 'inanimate', 'm', 'الغاز المحيط بالأرض.'),
  n('مَطَر', 'مطر', 'inanimate', 'm', 'الماء النازل من السحاب.', { root: 'م-ط-ر', pattern: 'فَعَل' }),
  n('حِكْمَة', 'حكمه', 'abstract', 'f', 'الإصابة في القول والفعل.'),
  n('صِدْق', 'صدق', 'abstract', 'm', 'مطابقة القول للحقيقة.', { root: 'ص-د-ق', isVerbalNoun: true }),
  n('أَمَانَة', 'امانه', 'abstract', 'f', 'حفظ الحقوق والوفاء بها.'),
  n('عَدْل', 'عدل', 'abstract', 'm', 'إعطاء كل ذي حق حقه.'),
  n('صَبْر', 'صبر', 'abstract', 'm', 'حبس النفس والتحمّل.', { root: 'ص-ب-ر', isVerbalNoun: true }),
  n('سَلَام', 'سلام', 'abstract', 'm', 'الأمان والطمأنينة.'),
  n('مَوْت', 'موت', 'abstract', 'm', 'مفارقة الحياة.', { root: 'م-و-ت', isVerbalNoun: true }),
  n('صَمْت', 'صمت', 'abstract', 'm', 'السكوت وترك الكلام.', { root: 'ص-م-ت', isVerbalNoun: true }),
  n('نَعْت', 'نعت', 'abstract', 'm', 'الصفة في النحو العربي.', { root: 'ن-ع-ت' }),
  n('نَحْو', 'نحو', 'abstract', 'm', 'علم قواعد اللغة العربية والإعراب.', { root: 'ن-ح-و' }),
  n('نَفْس', 'نفس', 'abstract', 'f', 'الذات والروح.', { root: 'ن-ف-س', pluralOrForm: 'الجمع: نُفُوس / أَنْفُس' }),
  n('تَارِيخ', 'تاريخ', 'abstract', 'm', 'علم أحداث الماضي.'),
  n('تِجَارَة', 'تجاره', 'abstract', 'f', 'البيع والشراء لكسب الرزق.'),
  n('صِحَّة', 'صحه', 'abstract', 'f', 'السلامة من المرض.'),
  n('سَعَادَة', 'سعاده', 'abstract', 'f', 'الفرح وراحة النفس.'),
  n('لُغَة', 'لغه', 'abstract', 'f', 'أداة التواصل والتعبير.'),

  // Key Verbal Nouns (المصادر للمفعول المطلق والمفعول لأجله)
  n('قِرَاءَة', 'قراءه', 'abstract', 'f', 'مصدر قرأ: التلاوة والمطالعة.', { root: 'ق-ر-أ', pattern: 'فِعَالَة', isVerbalNoun: true }),
  n('كِتَابَة', 'كتابه', 'abstract', 'f', 'مصدر كتب: خطّ الكلمات.', { root: 'ك-ت-ب', pattern: 'فِعَالَة', isVerbalNoun: true }),
  n('نَجَاح', 'نجاح', 'abstract', 'm', 'بلوغ الغاية وإحراز المطلوب.', { root: 'ن-ج-ح', pattern: 'فَعَال', isVerbalNoun: true }),
  n('سَيْر', 'سير', 'abstract', 'm', 'مصدر سار: المشي والمضي.', { root: 'س-ي-ر', pattern: 'فَعْل', isVerbalNoun: true }),
  n('اجْتِهَاد', 'اجتهاد', 'abstract', 'm', 'مصدر اجتهد: بذل الوسع والجد.', { root: 'ج-ه-د', pattern: 'اِفْتِعَال', isVerbalNoun: true }),
  n('احْتِرَام', 'احترام', 'abstract', 'm', 'مصدر احترم: التوقير والتقدير.', { root: 'ح-ر-م', pattern: 'اِفْتِعَال', isVerbalNoun: true }),
  n('رَغْبَة', 'رغبه', 'abstract', 'f', 'مصدر رغب: الميل والإرادة.', { root: 'ر-غ-ب', pattern: 'فَعْلَة', isVerbalNoun: true }),
  n('حُبّ', 'حب', 'abstract', 'm', 'المودة والميل القلبي.', { root: 'ح-ب-ب', pattern: 'فُعْل', isVerbalNoun: true }),
  n('خَوْف', 'خوف', 'abstract', 'm', 'مصدر خاف: الفزع والوجل.', { root: 'خ-و-ف', pattern: 'فَعْل', isVerbalNoun: true }),
  n('طَلَب', 'طلب', 'abstract', 'm', 'مصدر طلب: السعي لتحصيل الشيء.', { root: 'ط-ل-ب', pattern: 'فَعَل', isVerbalNoun: true }),
  n('أَمَل', 'امل', 'abstract', 'm', 'الرجاء والتطلّع للخير.', { root: 'أ-م-ل', pattern: 'فَعَل', isVerbalNoun: true }),
  n('شُكْر', 'شكر', 'abstract', 'm', 'الثناء على الإحسان.', { root: 'ش-ك-ر', pattern: 'فُعْل', isVerbalNoun: true }),
  n('طَمَع', 'طمع', 'abstract', 'm', 'شدة الرغبة في الشيء.', { root: 'ط-م-ع', pattern: 'فَعَل', isVerbalNoun: true }),
  n('إِيمَان', 'ايمان', 'abstract', 'm', 'التصديق واليقين.', { root: 'أ-م-ن', pattern: 'إِفْعَال', isVerbalNoun: true }),
  n('حِرْص', 'حرص', 'abstract', 'm', 'الاهتمام الشديد بالشيء.', { root: 'ح-ر-ص', pattern: 'فِعْل', isVerbalNoun: true }),
  n('شَوْق', 'شوق', 'abstract', 'm', 'نزوع النفس إلى محبوبها.', { root: 'ش-و-ق', pattern: 'فَعْل', isVerbalNoun: true }),
  n('دِفَاع', 'دفاع', 'abstract', 'm', 'الحماية والمنافحة عن الحق.', { root: 'د-ف-ع', pattern: 'فِعَال', isVerbalNoun: true }),
  n('عَمَل', 'عمل', 'abstract', 'm', 'مصدر عمل: الفعل والإنجاز.', { root: 'ع-م-ل', pattern: 'فَعَل', isVerbalNoun: true }),
  n('دِرَاسَة', 'دراسه', 'abstract', 'f', 'مصدر درس: تحصيل العلم.', { root: 'د-ر-س', pattern: 'فِعَالَة', isVerbalNoun: true }),
  n('جُلُوس', 'جلوس', 'abstract', 'm', 'مصدر جلس: القعود.', { root: 'ج-ل-س', pattern: 'فُعُول', isVerbalNoun: true }),
  n('نَوْم', 'نوم', 'abstract', 'm', 'مصدر نام: الرقاد.', { root: 'ن-و-م', pattern: 'فَعْل', isVerbalNoun: true }),
  n('أَكْل', 'اكل', 'abstract', 'm', 'مصدر أكل: تناول الطعام.', { root: 'أ-ك-ل', pattern: 'فَعْل', isVerbalNoun: true }),
  n('شُرْب', 'شرب', 'abstract', 'm', 'مصدر شرب: تجرّع السائل.', { root: 'ش-ر-ب', pattern: 'فُعْل', isVerbalNoun: true }),
  n('إِخْلَاص', 'اخلاص', 'abstract', 'm', 'صفاء النية والوفاء.', { root: 'خ-ل-ص', pattern: 'إِفْعَال', isVerbalNoun: true }),
  n('حِفَاظ', 'حفاظ', 'abstract', 'm', 'الصيانة والمداومة.', { root: 'ح-ف-ظ', pattern: 'فِعَال', isVerbalNoun: true }),
  n('طَاعَة', 'طاعه', 'abstract', 'f', 'الامتثال للأمر.', { root: 'ط-و-ع', pattern: 'فَعَلَة', isVerbalNoun: true }),

  // ── ADJECTIVES & DERIVED PARTICIPLES ───────────────────────
  n('مُفِيد', 'مفيد', 'abstract', 'm', 'نافع يحقق فائدة.', { root: 'ف-ي-د', pattern: 'مُفْعِل', isAdjective: true, isDerivedParticiple: true }),
  n('مُفِيدَة', 'مفيده', 'abstract', 'f', 'نافعة تحقق فائدة.', { root: 'ف-ي-د', pattern: 'مُفْعِلَة', isAdjective: true, isDerivedParticiple: true }),
  n('جَمِيل', 'جميل', 'abstract', 'm', 'حسن المنظر أو الخلق.', { root: 'ج-م-ل', pattern: 'فَعِيل', isAdjective: true, isDerivedParticiple: true }),
  n('جَمِيلَة', 'جميله', 'abstract', 'f', 'حسنة المنظر أو الخلق.', { root: 'ج-م-ل', pattern: 'فَعِيلَة', isAdjective: true, isDerivedParticiple: true }),
  n('كَبِير', 'كبير', 'abstract', 'm', 'عظيم القدر أو الحجم.', { root: 'ك-ب-ر', pattern: 'فَعِيل', isAdjective: true, isDerivedParticiple: true }),
  n('كَبِيرَة', 'كبيره', 'abstract', 'f', 'عظيمة القدر أو الحجم.', { root: 'ك-ب-ر', pattern: 'فَعِيلَة', isAdjective: true, isDerivedParticiple: true }),
  n('صَغِير', 'صغير', 'abstract', 'm', 'قليل الحجم أو السن.', { root: 'ص-غ-ر', pattern: 'فَعِيل', isAdjective: true, isDerivedParticiple: true }),
  n('صَغِيرَة', 'صغيره', 'abstract', 'f', 'قليلة الحجم أو السن.', { root: 'ص-غ-ر', pattern: 'فَعِيلَة', isAdjective: true, isDerivedParticiple: true }),
  n('جَدِيد', 'جديد', 'abstract', 'm', 'حديث لم يبْلَ.', { root: 'ج-د-د', pattern: 'فَعِيل', isAdjective: true, isDerivedParticiple: true }),
  n('جَدِيدَة', 'جديده', 'abstract', 'f', 'حديثة لم تبْلَ.', { root: 'ج-د-د', pattern: 'فَعِيلَة', isAdjective: true, isDerivedParticiple: true }),
  n('قَدِيم', 'قديم', 'abstract', 'm', 'متقدّم في الزمن.', { root: 'ق-د-م', pattern: 'فَعِيل', isAdjective: true, isDerivedParticiple: true }),
  n('نَافِع', 'نافع', 'abstract', 'm', 'يعود بالخير والفائدة.', { root: 'ن-ف-ع', pattern: 'فَاعِل', isAdjective: true }),
  n('مُجْتَهِد', 'مجتهد', 'abstract', 'm', 'باذل وسعه في الطلب.', { root: 'ج-ه-د', pattern: 'مُفْتَعِل', isAdjective: true, isDerivedParticiple: true }),
  n('مُجْتَهِدَة', 'مجتهده', 'abstract', 'f', 'باذلة وسعها في الطلب.', { root: 'ج-ه-د', pattern: 'مُفْتَعِلَة', isAdjective: true, isDerivedParticiple: true }),
  n('سَرِيع', 'سريع', 'abstract', 'm', 'ذو سرعة وخفّة.', { root: 'س-ر-ع', pattern: 'فَعِيل', isAdjective: true }),
  n('سَرِيعَة', 'سريعه', 'abstract', 'f', 'ذات سرعة وخفّة.', { root: 'س-ر-ع', pattern: 'فَعِيلَة', isAdjective: true }),
  n('بَطِيء', 'بطيء', 'abstract', 'm', 'متأنٍّ غير مسرع.', { root: 'ب-ط-أ', pattern: 'فَعِيل', isAdjective: true }),
  n('سَاطِع', 'ساطع', 'abstract', 'm', 'مشرق قوي الضياء.', { root: 'س-ط-ع', pattern: 'فَاعِل', isAdjective: true }),
  n('مُشْرِق', 'مشرق', 'abstract', 'm', 'مضيء منير.', { root: 'ش-ر-ق', pattern: 'مُفْعِل', isAdjective: true }),
  n('وَاسِع', 'واسع', 'abstract', 'm', 'رحب فسيح الأرجاء.', { root: 'و-س-ع', pattern: 'فَاعِل', isAdjective: true }),
  n('وَاسِعَة', 'واسعه', 'abstract', 'f', 'رحبة فسيحة الأرجاء.', { root: 'و-س-ع', pattern: 'فَاعِلَة', isAdjective: true }),
  n('نَظِيف', 'نظيف', 'abstract', 'm', 'خالٍ من الأوساخ.', { root: 'ن-ظ-ف', pattern: 'فَعِيل', isAdjective: true }),
  n('عَذْب', 'عذب', 'abstract', 'm', 'طيب المذاق صافٍ.', { root: 'ع-ذ-ب', pattern: 'فَعْل', isAdjective: true }),
  n('بَارِد', 'بارد', 'abstract', 'm', 'منخفض الحرارة.', { root: 'ب-ر-د', pattern: 'فَاعِل', isAdjective: true }),
  n('حَارّ', 'حار', 'abstract', 'm', 'مرتفع الحرارة.', { root: 'ح-ر-ر', pattern: 'فَاعِل', isAdjective: true }),
  n('لَذِيذ', 'لذيذ', 'abstract', 'm', 'طيب الطعم شهيّ.', { root: 'ل-ذ-ذ', pattern: 'فَعِيل', isAdjective: true }),
  n('صَادِق', 'صادق', 'abstract', 'm', 'قائل للحق.', { root: 'ص-د-ق', pattern: 'فَاعِل', isAdjective: true, isDerivedParticiple: true }),
  n('كَرِيم', 'كريم', 'abstract', 'm', 'سخيّ جواد.', { root: 'ك-ر-م', pattern: 'فَعِيل', isAdjective: true }),
  n('أَمِين', 'امين', 'abstract', 'm', 'حافظ للعهد والأمانة.', { root: 'أ-م-ن', pattern: 'فَعِيل', isAdjective: true }),
  n('شُجَاع', 'شجاع', 'abstract', 'm', 'مقدام قوي القلب.', { root: 'ش-ج-ع', isAdjective: true }),
  n('ذَكِي', 'ذكي', 'abstract', 'm', 'سريع الفهم والفطنة.', { root: 'ذ-ك-و', isAdjective: true }),
  n('سَهْل', 'سهل', 'abstract', 'm', 'يسير غير عسير.', { root: 'س-ه-ل', isAdjective: true }),
  n('صَعْب', 'صعب', 'abstract', 'm', 'عسير يحتاج جهداً.', { root: 'ص-ع-ب', isAdjective: true }),
  n('مُهِمّ', 'مهم', 'abstract', 'm', 'ذو قيمة وأهمية.', { root: 'ه-م-م', isAdjective: true }),
  n('مُمْتِع', 'ممتع', 'abstract', 'm', 'يبعث السرور والمتعة.', { root: 'م-ت-ع', isAdjective: true }),
  n('طَوِيل', 'طويل', 'abstract', 'm', 'ممتدّ الطول.', { root: 'ط-و-ل', isAdjective: true }),
  n('قَصِير', 'قصير', 'abstract', 'm', 'قليل الطول.', { root: 'ق-ص-ر', isAdjective: true }),
  n('قَوِي', 'قوي', 'abstract', 'm', 'شديد البأس والقدرة.', { root: 'ق-و-ي', isAdjective: true }),
  n('مُسْتَقِيم', 'مستقيم', 'abstract', 'm', 'معتدل لا اعوجاج فيه.', { root: 'ق-و-م', isAdjective: true }),
  n('رَائِع', 'رائع', 'abstract', 'm', 'معجب في حسنه.', { root: 'ر-و-ع', isAdjective: true }),
  n('بَاهِر', 'باهر', 'abstract', 'm', 'شديد الحسن والروعة.', { root: 'ب-ه-ر', pattern: 'فَاعِل', isAdjective: true, isDerivedParticiple: true }),
  n('عَظِيم', 'عظيم', 'abstract', 'm', 'كبير القدر والشأن.', { root: 'ع-ظ-م', isAdjective: true }),
  n('قَرِيب', 'قريب', 'abstract', 'm', 'غير بعيد.', { root: 'ق-ر-ب', isAdjective: true }),
  n('بَعِيد', 'بعيد', 'abstract', 'm', 'غير قريب.', { root: 'ب-ع-د', isAdjective: true }),
  n('هَادِئ', 'هادئ', 'abstract', 'm', 'ساكن لا ضجيج فيه.', { root: 'ه-د-أ', isAdjective: true, isDerivedParticiple: true }),
  n('صَافٍ', 'صافي', 'abstract', 'm', 'نقي لا كدر فيه.', { root: 'ص-ف-و', isAdjective: true, nounSubtype: 'manqus' }),
  n('مَرِيض', 'مريض', 'abstract', 'm', 'مصاب بعلّة أو داء.', { root: 'م-ر-ض', isAdjective: true }),
  n('مَسْرُور', 'مسرور', 'abstract', 'm', 'فرح مطمئن القلب.', { root: 'س-ر-ر', pattern: 'مَفْعُول', isAdjective: true, isDerivedParticiple: true }),
  n('حَزِين', 'حزين', 'abstract', 'm', 'مصاب بالغم والأسى.', { root: 'ح-ز-ن', pattern: 'فَعِيل', isAdjective: true, isDerivedParticiple: true }),
  n('سَعِيد', 'سعيد', 'abstract', 'm', 'ذو فرح وهناء.', { root: 'س-ع-د', pattern: 'فَعِيل', isAdjective: true, isDerivedParticiple: true }),
  n('مَاهِر', 'ماهر', 'abstract', 'm', 'حاذق متقن لعمله.', { root: 'م-ه-ر', pattern: 'فَاعِل', isAdjective: true }),
  n('مُخْلِص', 'مخلص', 'abstract', 'm', 'وفيّ صادق النية.', { root: 'خ-ل-ص', pattern: 'مُفْعِل', isAdjective: true }),
  n('غَالٍ', 'غالي', 'abstract', 'm', 'ثمين مرتفع القيمة.', { root: 'غ-ل-و', pattern: 'فَاعِل', isAdjective: true, nounSubtype: 'manqus' }),
  n('عَالٍ', 'عالي', 'abstract', 'm', 'مرتفع الشأن أو المكان.', { root: 'ع-ل-و', pattern: 'فَاعِل', isAdjective: true, nounSubtype: 'manqus' }),
  n('مَاضٍ', 'ماضي', 'abstract', 'm', 'منقضٍ في الزمن السابق.', { root: 'م-ض-ي', pattern: 'فَاعِل', isAdjective: true, nounSubtype: 'manqus' }),
  n('مُبْتَسِم', 'مبتسم', 'abstract', 'm', 'منفرج الأسارير ضاحك برفق.', { root: 'ب-س-م', pattern: 'مُفْتَعِل', isAdjective: true, isDerivedParticiple: true }),
  n('مُبْتَسِمَة', 'مبتسمه', 'abstract', 'f', 'منفرجة الأسارير.', { root: 'ب-س-م', pattern: 'مُفْتَعِلَة', isAdjective: true, isDerivedParticiple: true }),
  n('مُسْرِع', 'مسرع', 'abstract', 'm', 'ماضٍ بسرعة.', { root: 'س-ر-ع', pattern: 'مُفْعِل', isAdjective: true, isDerivedParticiple: true }),
  n('خَائِف', 'خايف', 'abstract', 'm', 'متحسّب مشفق.', { root: 'خ-و-ف', pattern: 'فَاعِل', isAdjective: true, isDerivedParticiple: true }),
  n('مُتْعَب', 'متعب', 'abstract', 'm', 'مجهد قليل النشاط.', { root: 'ت-ع-ب', pattern: 'مُفْعَل', isAdjective: true, isDerivedParticiple: true }),
  n('مَفْتُوح', 'مفتوح', 'abstract', 'm', 'غير مغلق.', { root: 'ف-ت-ح', pattern: 'مَفْعُول', isAdjective: true, isDerivedParticiple: true }),
  n('مُغْلَق', 'مغلق', 'abstract', 'm', 'موصد مسدود.', { root: 'غ-ل-ق', pattern: 'مُفْعَل', isAdjective: true, isDerivedParticiple: true }),
  n('نَاجِح', 'ناجح', 'abstract', 'm', 'فائز بالغ مقصده.', { root: 'ن-ج-ح', pattern: 'فَاعِل', isAdjective: true, isDerivedParticiple: true }),
  n('نَاجِحَة', 'ناجحه', 'abstract', 'f', 'فائزة بالغة مقصدها.', { root: 'ن-ج-ح', pattern: 'فَاعِلَة', isAdjective: true, isDerivedParticiple: true }),
  n('مُسْتَعِدّ', 'مستعد', 'abstract', 'm', 'متأهّب جاهز للأمر.', { root: 'ع-د-د', pattern: 'مُسْتَفْعِل', isAdjective: true, isDerivedParticiple: true }),
  n('وَاقِف', 'واقف', 'abstract', 'm', 'قائم على قدميه.', { root: 'و-ق-ف', pattern: 'فَاعِل', isAdjective: true, isDerivedParticiple: true }),
  n('جَالِس', 'جالس', 'abstract', 'm', 'قاعد مستقِر.', { root: 'ج-ل-س', pattern: 'فَاعِل', isAdjective: true, isDerivedParticiple: true }),
  n('رَاكِض', 'راكض', 'abstract', 'm', 'مجرٍ مسرع.', { root: 'ر-ك-ض', pattern: 'فَاعِل', isAdjective: true, isDerivedParticiple: true }),
  n('ضَاحِك', 'ضاحك', 'abstract', 'm', 'مبتسم مسرور.', { root: 'ض-ح-ك', pattern: 'فَاعِل', isAdjective: true, isDerivedParticiple: true }),
  n('بَاكٍ', 'باكي', 'abstract', 'm', 'دامع العين.', { root: 'ب-ك-ي', pattern: 'فَاعِل', isAdjective: true, isDerivedParticiple: true, nounSubtype: 'manqus' }),
  n('غَاضِب', 'غاضب', 'abstract', 'm', 'ساخط منفعل.', { root: 'غ-ض-ب', pattern: 'فَاعِل', isAdjective: true, isDerivedParticiple: true }),
  n('نَشِيط', 'نشيط', 'abstract', 'm', 'حيوي مقبل على العمل.', { root: 'ن-ش-ط', pattern: 'فَعِيل', isAdjective: true, isDerivedParticiple: true }),
  n('فَرِح', 'فرح', 'abstract', 'm', 'مسرور مبتهج.', { root: 'ف-ر-ح', pattern: 'فَعِل', isAdjective: true, isDerivedParticiple: true }),
  n('عَطْشَان', 'عطشان', 'abstract', 'm', 'ظامئ يحتاج الماء.', { root: 'ع-ط-ش', pattern: 'فَعْلَان', isAdjective: true, diptote: true, diptoteReason: 'صفة على وزن فَعْلان' }),
  n('أَبْيَض', 'ابيض', 'abstract', 'm', 'لون أبيض.', { root: 'ب-ي-ض', pattern: 'أَفْعَل', isAdjective: true, diptote: true, diptoteReason: 'صفة على وزن أفعل' }),
  n('أَحْمَر', 'احمر', 'abstract', 'm', 'لون أحمر.', { root: 'ح-م-ر', pattern: 'أَفْعَل', isAdjective: true, diptote: true, diptoteReason: 'صفة على وزن أفعل' }),
  n('أَخْضَر', 'اخضر', 'abstract', 'm', 'لون أخضر.', { root: 'خ-ض-ر', pattern: 'أَفْعَل', isAdjective: true, diptote: true, diptoteReason: 'صفة على وزن أفعل' }),
  n('أَكْبَر', 'اكبر', 'abstract', 'm', 'أعظم حجماً أو قدراً.', { root: 'ك-ب-ر', pattern: 'أَفْعَل', isAdjective: true, diptote: true, diptoteReason: 'صفة على وزن أفعل' }),
  n('أَفْضَل', 'افضل', 'abstract', 'm', 'أكثر فضلاً وخيرية.', { root: 'ف-ض-ل', pattern: 'أَفْعَل', isAdjective: true, diptote: true, diptoteReason: 'صفة على وزن أفعل' }),
  n('أَجْمَل', 'اجمل', 'abstract', 'm', 'أكثر حسناً وبهاءً.', { root: 'ج-م-ل', pattern: 'أَفْعَل', isAdjective: true, diptote: true, diptoteReason: 'صفة على وزن أفعل' }),
  n('أَصْغَر', 'اصغر', 'abstract', 'm', 'أقل حجماً أو سناً.', { root: 'ص-غ-ر', pattern: 'أَفْعَل', isAdjective: true, diptote: true, diptoteReason: 'صفة على وزن أفعل' }),
];
