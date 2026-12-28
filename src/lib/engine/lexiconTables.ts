/**
 * Pure, zero-dependency closed-class grammar tables and starter open-class
 * school-Arabic mini-lexicon for ARRAB's local offline Phase 1 engine.
 */

export type ClosedClassCategory =
  | 'preposition'
  | 'conjunction'
  | 'inna_sister'
  | 'kana_sister'
  | 'subjunctive'
  | 'jussive'
  | 'negation'
  | 'pronoun'
  | 'demonstrative'
  | 'relative'
  | 'interrogative'
  | 'adverb';

export interface ClosedClassEntry {
  surface: string;
  normalized: string;
  category: ClosedClassCategory;
  shortTag: string;
  examSummary: string;
  reasoning: string;
  meaning: string;
  role: 'verb_particle' | 'indeclinable';
  wordClass: 'particle' | 'noun' | 'verb';
  fixedBuildSign?: string;
}

export interface OpenLexiconEntry {
  surface: string;
  normalized: string;
  wordClass: 'verb' | 'noun' | 'proper_noun';
  /** Hint for adjectives / attributes like مفيد, جميل, جديد */
  isAdjective?: boolean;
  /** Hint for verbs that commonly take a direct object (مفعول به) */
  transitive?: boolean;
  /** Hint for masculine/feminine agreement */
  gender?: 'm' | 'f';
  /** Present tense vocalized form for verbs (e.g., يَكْتُبُ) */
  presentForm?: string;
  /** Dual-use word that can be a verb when bare or noun when definite/after preposition */
  verbEntry?: {
    surface: string;
    transitive: boolean;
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

export const CLOSED_CLASS_ENTRIES: ClosedClassEntry[] = [
  // Prepositions (حروف الجر)
  {
    surface: 'مِنْ',
    normalized: 'من',
    category: 'preposition',
    shortTag: 'حرف جر',
    examSummary: 'حرف جر مبني على السكون لا محل له من الإعراب (وقد يُفتح لالتقاء الساكنين).',
    reasoning: 'من حروف الجر التي تجرّ الاسم الواقع بعدها.',
    meaning: 'ابتداء الغاية أو التبعيض.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'السكون',
  },
  {
    surface: 'إِلَى',
    normalized: 'الي',
    category: 'preposition',
    shortTag: 'حرف جر',
    examSummary: 'حرف جر مبني على السكون لا محل له من الإعراب.',
    reasoning: 'يجرّ الاسم الذي يليه ويدل على انتهاء الغاية المكانية أو الزمانية.',
    meaning: 'انتهاء الغاية.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'السكون',
  },
  {
    surface: 'عَنْ',
    normalized: 'عن',
    category: 'preposition',
    shortTag: 'حرف جر',
    examSummary: 'حرف جر مبني على السكون لا محل له من الإعراب.',
    reasoning: 'حرف جر أصلي يجرّ الاسم الظاهر أو الضمير المتصل به.',
    meaning: 'المجاوزة والابتعاد.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'السكون',
  },
  {
    surface: 'عَلَى',
    normalized: 'علي',
    category: 'preposition',
    shortTag: 'حرف جر',
    examSummary: 'حرف جر مبني على السكون لا محل له من الإعراب.',
    reasoning: 'حرف جر يجرّ الاسم الواقع بعده ويدل على الاستعلاء.',
    meaning: 'الاستعلاء والعلو.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'السكون',
  },
  {
    surface: 'فِي',
    normalized: 'في',
    category: 'preposition',
    shortTag: 'حرف جر',
    examSummary: 'حرف جر مبني على السكون لا محل له من الإعراب.',
    reasoning: 'حرف جر يفيد الظرفية المكانية أو الزمانية ويجرّ الاسم بعده.',
    meaning: 'الظرفية والاحتواء.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'السكون',
  },
  {
    surface: 'حَتَّى',
    normalized: 'حتي',
    category: 'preposition',
    shortTag: 'حرف جر',
    examSummary: 'حرف جر مبني على السكون لا محل له من الإعراب (إذا تلاه اسم ظاهر).',
    reasoning: 'يفيد انتهاء الغاية ويجرّ الاسم الواقع بعده في سياق الأسماء.',
    meaning: 'انتهاء الغاية.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'السكون',
  },

  // Conjunctions (حروف العطف)
  {
    surface: 'وَ',
    normalized: 'و',
    category: 'conjunction',
    shortTag: 'حرف عطف',
    examSummary: 'حرف عطف مبني على الفتح لا محل له من الإعراب.',
    reasoning: 'يفيد مطلق الجمع والاشتراك في الحكم دون اشتراط الترتيب.',
    meaning: 'الربط والمشاركة.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'الفتح',
  },
  {
    surface: 'فَ',
    normalized: 'ف',
    category: 'conjunction',
    shortTag: 'حرف عطف',
    examSummary: 'حرف عطف مبني على الفتح لا محل له من الإعراب.',
    reasoning: 'يفيد الترتيب والتعقيب المباشر.',
    meaning: 'الترتيب والتعقيب.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'الفتح',
  },
  {
    surface: 'ثُمَّ',
    normalized: 'ثم',
    category: 'conjunction',
    shortTag: 'حرف عطف',
    examSummary: 'حرف عطف مبني على الفتح لا محل له من الإعراب.',
    reasoning: 'يفيد الترتيب والتراخي بين المعطوف والمعطوف عليه.',
    meaning: 'الترتيب مع التراخي.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'الفتح',
  },
  {
    surface: 'أَوْ',
    normalized: 'او',
    category: 'conjunction',
    shortTag: 'حرف عطف',
    examSummary: 'حرف عطف مبني على السكون لا محل له من الإعراب.',
    reasoning: 'يفيد التخيير أو الشك بحسب السياق.',
    meaning: 'التخيير أو الإباحة.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'السكون',
  },
  {
    surface: 'بَلْ',
    normalized: 'بل',
    category: 'conjunction',
    shortTag: 'حرف عطف',
    examSummary: 'حرف عطف وإضراب مبني على السكون لا محل له من الإعراب.',
    reasoning: 'يفيد الإضراب ونقل الحكم لما بعده.',
    meaning: 'الإضراب والاستدراك.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'السكون',
  },
  {
    surface: 'لَكِنْ',
    normalized: 'لكن',
    category: 'conjunction',
    shortTag: 'حرف عطف',
    examSummary: 'حرف عطف واستدراك مبني على السكون لا محل له من الإعراب.',
    reasoning: 'يستدرك المعنى بعد نفي أو نهي ويكون مخفّفاً (بخلاف لكنَّ المشددة).',
    meaning: 'الاستدراك.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'السكون',
  },

  // Inna & sisters (إنّ وأخواتها)
  {
    surface: 'إِنَّ',
    normalized: 'ان',
    category: 'inna_sister',
    shortTag: 'حرف ناسخ',
    examSummary: 'حرف توكيد ونصب مبني على الفتح لا محل له من الإعراب.',
    reasoning: 'يدخل على الجملة الاسمية فينصب المبتدأ ويُسمى اسمها ويرفع الخبر.',
    meaning: 'التوكيد والتحقيق.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'الفتح',
  },
  {
    surface: 'أَنَّ',
    normalized: 'ان',
    category: 'inna_sister',
    shortTag: 'حرف ناسخ',
    examSummary: 'حرف توكيد ونصب ومصدرية مبني على الفتح (أو حرف مصدري ونصب إذا سُبق بمضارع).',
    reasoning: 'يُعرف الفرق بين أنْ المخفّفة الناصبة للمضارع وأنّ المشدّدة الناسخة بحسب ما بعدها.',
    meaning: 'التوكيد والمصدرية.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'الفتح',
  },
  {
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
  },
  {
    surface: 'لَيْتَ',
    normalized: 'ليت',
    category: 'inna_sister',
    shortTag: 'حرف ناسخ',
    examSummary: 'حرف تمنٍّ ونصب مبني على الفتح لا محل له من الإعراب.',
    reasoning: 'من أخوات إنّ: ينصب الاسم ويرفع الخبر ويفيد التمني.',
    meaning: 'التمني.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'الفتح',
  },
  {
    surface: 'لَعَلَّ',
    normalized: 'لعل',
    category: 'inna_sister',
    shortTag: 'حرف ناسخ',
    examSummary: 'حرف ترجٍّ ونصب مبني على الفتح لا محل له من الإعراب.',
    reasoning: 'من أخوات إنّ: ينصب الاسم ويرفع الخبر ويفيد الترجي.',
    meaning: 'الترجي.',
    role: 'verb_particle',
    wordClass: 'particle',
    fixedBuildSign: 'الفتح',
  },

  // Kana & sisters (كان وأخواتها)
  {
    surface: 'كَانَ',
    normalized: 'كان',
    category: 'kana_sister',
    shortTag: 'فعل ناسخ',
    examSummary: 'فعل ماضٍ ناقص ناسخ مبني على الفتح.',
    reasoning: 'يدخل على الجملة الاسمية فيرفع المبتدأ اسماً له وينصب الخبر خبراً له.',
    meaning: 'الاتصاف بالخبر في الزمن الماضي.',
    role: 'verb_particle',
    wordClass: 'verb',
  },
  {
    surface: 'أَصْبَحَ',
    normalized: 'اصبح',
    category: 'kana_sister',
    shortTag: 'فعل ناسخ',
    examSummary: 'فعل ماضٍ ناقص ناسخ مبني على الفتح.',
    reasoning: 'من أخوات كان: يرفع الاسم وينصب الخبر.',
    meaning: 'الدخول في الصباح أو التحوّل.',
    role: 'verb_particle',
    wordClass: 'verb',
  },
  {
    surface: 'أَضْحَى',
    normalized: 'اضحي',
    category: 'kana_sister',
    shortTag: 'فعل ناسخ',
    examSummary: 'فعل ماضٍ ناقص ناسخ مبني على الفتح المقدّر للتعذّر.',
    reasoning: 'من أخوات كان: يرفع الاسم وينصب الخبر.',
    meaning: 'الدخول في الضحى أو الصيرورة.',
    role: 'verb_particle',
    wordClass: 'verb',
  },
  {
    surface: 'ظَلَّ',
    normalized: 'ظل',
    category: 'kana_sister',
    shortTag: 'فعل ناسخ',
    examSummary: 'فعل ماضٍ ناقص ناسخ مبني على الفتح.',
    reasoning: 'من أخوات كان: يرفع الاسم وينصب الخبر ويفيد الاستمرار.',
    meaning: 'البقاء والاستمرار نهاراً.',
    role: 'verb_particle',
    wordClass: 'verb',
  },
  {
    surface: 'أَمْسَى',
    normalized: 'امسي',
    category: 'kana_sister',
    shortTag: 'فعل ناسخ',
    examSummary: 'فعل ماضٍ ناقص ناسخ مبني على الفتح المقدّر للتعذّر.',
    reasoning: 'من أخوات كان: يرفع الاسم وينصب الخبر.',
    meaning: 'الدخول في المساء أو الصيرورة.',
    role: 'verb_particle',
    wordClass: 'verb',
  },
  {
    surface: 'بَاتَ',
    normalized: 'بات',
    category: 'kana_sister',
    shortTag: 'فعل ناسخ',
    examSummary: 'فعل ماضٍ ناقص ناسخ مبني على الفتح.',
    reasoning: 'من أخوات كان: يرفع الاسم وينصب الخبر.',
    meaning: 'المبيت أو البقاء ليلاً.',
    role: 'verb_particle',
    wordClass: 'verb',
  },
  {
    surface: 'صَارَ',
    normalized: 'صار',
    category: 'kana_sister',
    shortTag: 'فعل ناسخ',
    examSummary: 'فعل ماضٍ ناقص ناسخ مبني على الفتح.',
    reasoning: 'من أخوات كان: يرفع الاسم وينصب الخبر ويفيد التحوّل.',
    meaning: 'التحوّل والصيرورة.',
    role: 'verb_particle',
    wordClass: 'verb',
  },
  {
    surface: 'لَيْسَ',
    normalized: 'ليس',
    category: 'kana_sister',
    shortTag: 'فعل ناسخ',
    examSummary: 'فعل ماضٍ جامد ناقص ناسخ مبني على الفتح.',
    reasoning: 'من أخوات كان: يفيد النفي ويرفع الاسم وينصب الخبر.',
    meaning: 'النفي.',
    role: 'verb_particle',
    wordClass: 'verb',
  },

  // Subjunctive (أدوات نصب المضارع)
  {
    surface: 'لَنْ',
    normalized: 'لن',
    category: 'subjunctive',
    shortTag: 'حرف نصب',
    examSummary: 'حرف نفي ونصب واستقبال مبني على السكون لا محل له من الإعراب.',
    reasoning: 'ينصب الفعل المضارع الواقع بعده.',
    meaning: 'نفي الفعل في المستقبل.',
    role: 'verb_particle',
    wordClass: 'particle',
  },
  {
    surface: 'كَيْ',
    normalized: 'كي',
    category: 'subjunctive',
    shortTag: 'حرف نصب',
    examSummary: 'حرف مصدري ونصب وتعليل مبني على السكون لا محل له من الإعراب.',
    reasoning: 'ينصب الفعل المضارع الواقع بعده ويدل على السبب.',
    meaning: 'التعليل والغاية.',
    role: 'verb_particle',
    wordClass: 'particle',
  },

  // Jussive (أدوات جزم المضارع)
  {
    surface: 'لَمْ',
    normalized: 'لم',
    category: 'jussive',
    shortTag: 'حرف جزم',
    examSummary: 'حرف نفي وجزم وقلب مبني على السكون لا محل له من الإعراب.',
    reasoning: 'يجزم الفعل المضارع الواقع بعده ويقلب دلالته إلى الماضي.',
    meaning: 'نفي حدوث الفعل في الماضي.',
    role: 'verb_particle',
    wordClass: 'particle',
  },
  {
    surface: 'لَمَّا',
    normalized: 'لما',
    category: 'jussive',
    shortTag: 'حرف جزم',
    examSummary: 'حرف نفي وجزم وقلب مبني على السكون لا محل له من الإعراب (إذا تلاه مضارع).',
    reasoning: 'يجزم الفعل المضارع ويفيد امتداد النفي حتى زمن التكلم.',
    meaning: 'نفي ممتد حتى الآن.',
    role: 'verb_particle',
    wordClass: 'particle',
  },

  // Negation (حروف النفي)
  {
    surface: 'لَا',
    normalized: 'لا',
    category: 'negation',
    shortTag: 'حرف نفي / نهي',
    examSummary: 'حرف نفي (أو نهي جازم للمضارع) مبني على السكون لا محل له من الإعراب.',
    reasoning: 'تتحدد وظيفة «لا» بحسب السياق: ناهية جازمة أو نافية غير عاملة.',
    meaning: 'النفي أو النهي.',
    role: 'verb_particle',
    wordClass: 'particle',
  },
  {
    surface: 'مَا',
    normalized: 'ما',
    category: 'negation',
    shortTag: 'حرف نفي / اسم',
    examSummary: 'حرف نفي مبني على السكون لا محل له من الإعراب (وقد يأتي موصولاً أو استفهامياً).',
    reasoning: 'يدخل على الفعل الماضي لنفيه غالباً.',
    meaning: 'النفي.',
    role: 'indeclinable',
    wordClass: 'particle',
  },

  // Detached pronouns (الضمائر المنفصلة)
  ...([
    ['أَنَا', 'انا', 'المتكلم المفرد'],
    ['نَحْنُ', 'نحن', 'المتكلم الجمع أو المعظّم نفسه'],
    ['أَنْتَ', 'انت', 'المخاطب المفرد المذكر'],
    ['أَنْتِ', 'انت', 'المخاطبة المفردة المؤنثة'],
    ['أَنْتُمَا', 'انتما', 'المخاطب المثنى'],
    ['أَنْتُمْ', 'انتم', 'المخاطبون الذكور'],
    ['أَنْتُنَّ', 'انتن', 'المخاطبات الإناث'],
    ['هُوَ', 'هو', 'الغائب المفرد المذكر'],
    ['هِيَ', 'هي', 'الغائبة المفردة المؤنثة'],
    ['هُمَا', 'هما', 'الغائبين المثنى'],
    ['هُمْ', 'هم', 'الغائبين الذكور'],
    ['هُنَّ', 'هن', 'الغائبات الإناث'],
  ] as const).map(([surface, normalized, meaning]): ClosedClassEntry => ({
    surface,
    normalized,
    category: 'pronoun',
    shortTag: 'ضمير منفصل',
    examSummary: 'ضمير منفصل مبني في محل رفع مبتدأ غالباً.',
    reasoning: 'الضمائر المنفصلة للرفع مبنية دائماً، وتُعرب مبتدأً غالباً في صدر الجملة الاسمية.',
    meaning,
    role: 'indeclinable',
    wordClass: 'noun',
  })),

  // Demonstratives (أسماء الإشارة)
  ...([
    ['هَٰذَا', 'هذا', 'السكون', 'اسم إشارة للمفرد المذكر القريب'],
    ['هَٰذِهِ', 'هذه', 'الكسر', 'اسم إشارة للمفردة المؤنثة القريبة'],
    ['هَٰؤُلَاءِ', 'هؤلاء', 'الكسر', 'اسم إشارة للجمع القريب'],
    ['ذَٰلِكَ', 'ذلك', 'الفتح', 'اسم إشارة للمفرد المذكر البعيد'],
    ['تِلْكَ', 'تلك', 'الفتح', 'اسم إشارة للمفردة المؤنثة البعيدة'],
    ['أُولَٰئِكَ', 'اولئك', 'الفتح', 'اسم إشارة للجمع البعيد'],
  ] as const).map(([surface, normalized, sign, meaning]): ClosedClassEntry => ({
    surface,
    normalized,
    category: 'demonstrative',
    shortTag: 'اسم إشارة',
    examSummary: `اسم إشارة مبني على ${sign}.`,
    reasoning: 'أسماء الإشارة مبنية (ما عدا هذان وهاتان)، ويتحدد محلها حسب موقعها في الجملة.',
    meaning,
    role: 'indeclinable',
    wordClass: 'noun',
    fixedBuildSign: sign,
  })),

  // Relative pronouns (الأسماء الموصولة)
  ...([
    ['الَّذِي', 'الذي', 'السكون', 'اسم موصول للمفرد المذكر'],
    ['الَّتِي', 'التي', 'السكون', 'اسم موصول للمفردة المؤنثة'],
    ['الَّذِينَ', 'الذين', 'الفتح', 'اسم موصول لجمع الذكور'],
    ['اللَّوَاتِي', 'اللواتي', 'السكون', 'اسم موصول لجمع الإناث'],
  ] as const).map(([surface, normalized, sign, meaning]): ClosedClassEntry => ({
    surface,
    normalized,
    category: 'relative',
    shortTag: 'اسم موصول',
    examSummary: `اسم موصول مبني على ${sign}.`,
    reasoning: 'تحتاج الأسماء الموصولة إلى جملة صلة توضّح معناها لا محل لها من الإعراب.',
    meaning,
    role: 'indeclinable',
    wordClass: 'noun',
    fixedBuildSign: sign,
  })),

  // Interrogatives & Common Adverbs (أدوات الاستفهام والظروف)
  {
    surface: 'هَلْ',
    normalized: 'هل',
    category: 'interrogative',
    shortTag: 'حرف استفهام',
    examSummary: 'حرف استفهام مبني على السكون لا محل له من الإعراب.',
    reasoning: 'يُسأل به عن مضمون الجملة ليجاب بنعم أو لا.',
    meaning: 'الاستفهام عن التصديق.',
    role: 'verb_particle',
    wordClass: 'particle',
  },
  {
    surface: 'أَيْنَ',
    normalized: 'اين',
    category: 'interrogative',
    shortTag: 'اسم استفهام',
    examSummary: 'اسم استفهام مبني على الفتح في محل نصب على الظرفية المكانية (أو خبر مقدم).',
    reasoning: 'يُسأل به عن المكان.',
    meaning: 'في أي مكان؟',
    role: 'indeclinable',
    wordClass: 'noun',
  },
  {
    surface: 'مَتَى',
    normalized: 'متي',
    category: 'interrogative',
    shortTag: 'اسم استفهام',
    examSummary: 'اسم استفهام مبني على السكون في محل نصب على الظرفية الزمانية.',
    reasoning: 'يُسأل به عن الزمان.',
    meaning: 'في أي وقت؟',
    role: 'indeclinable',
    wordClass: 'noun',
  },
  {
    surface: 'كَيْفَ',
    normalized: 'كيف',
    category: 'interrogative',
    shortTag: 'اسم استفهام',
    examSummary: 'اسم استفهام مبني على الفتح في محل نصب حال أو خبر مقدم.',
    reasoning: 'يُسأل به عن الحال.',
    meaning: 'على أي حال؟',
    role: 'indeclinable',
    wordClass: 'noun',
  },
  ...([
    ['فَوْقَ', 'فوق', 'ظرف مكان', 'أعلى الشيء'],
    ['تَحْتَ', 'تحت', 'ظرف مكان', 'أسفل الشيء'],
    ['أَمَامَ', 'امام', 'ظرف مكان', 'مقابل الشيء'],
    ['خَلْفَ', 'خلف', 'ظرف مكان', 'وراء الشيء'],
    ['بَيْنَ', 'بين', 'ظرف مكان', 'في وسط الشيئين'],
    ['عِنْدَ', 'عند', 'ظرف مكان', 'قرب أو لدى'],
    ['مَعَ', 'مع', 'ظرف مكان/زمان', 'المصاحبة'],
    ['صَبَاحًا', 'صباحا', 'ظرف زمان', 'في وقت الصباح'],
    ['مَسَاءً', 'مساء', 'ظرف زمان', 'في وقت المساء'],
    ['أَمْسِ', 'امس', 'ظرف زمان مبني', 'اليوم الذي قبل يومك'],
    ['غَدًا', 'غدا', 'ظرف زمان', 'اليوم الذي يلي يومك'],
    ['الْيَوْمَ', 'اليوم', 'ظرف زمان', 'في هذا اليوم'],
  ] as const).map(([surface, normalized, tag, meaning]): ClosedClassEntry => ({
    surface,
    normalized,
    category: 'adverb',
    shortTag: tag,
    examSummary:
      normalized === 'امس'
        ? 'ظرف زمان مبني على الكسر في محل نصب.'
        : 'مفعول فيه (ظرف) منصوب وعلامة نصبه الفتحة الظاهرة.',
    reasoning: 'يدل على مكان أو زمان وقوع الفعل.',
    meaning,
    role: normalized === 'امس' ? 'indeclinable' : 'indeclinable',
    wordClass: 'noun',
  })),
];

export const CLOSED_CLASS_MAP: Record<string, ClosedClassEntry> = {};
for (const item of CLOSED_CLASS_ENTRIES) {
  // Keep primary entry (e.g., ان maps to إنّ first rather than overwriting with أن)
  if (!CLOSED_CLASS_MAP[item.normalized]) {
    CLOSED_CLASS_MAP[item.normalized] = item;
  }
}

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
  مكه: 'علم لمؤنث (مدينة)',
  دمشق: 'علم مؤنث معنوي',
  بغداد: 'علم مؤنث معنوي',
  عمر: 'علم على وزن فُعَل',
  عثمان: 'علم مختوم بألف ونون زائدتين',
  مساجد: 'صيغة منتهى الجموع (مفاعل)',
  مدارس: 'صيغة منتهى الجموع (مفاعل)',
  مصادر: 'صيغة منتهى الجموع (مفاعل)',
  شوارع: 'صيغة منتهى الجموع (مفاعل)',
  منازل: 'صيغة منتهى الجموع (مفاعل)',
  حدائق: 'صيغة منتهى الجموع (مفاعل)',
  مفاتيح: 'صيغة منتهى الجموع (مفاعيل)',
  قناديل: 'صيغة منتهى الجموع (مفاعيل)',
  صحراء: 'اسم مختوم بألف التأنيث الممدودة',
  بيضاء: 'صفة مختومة بألف التأنيث الممدودة',
  حمراء: 'صفة مختومة بألف التأنيث الممدودة',
  سوداء: 'صفة مختومة بألف التأنيث الممدودة',
  خضراء: 'صفة مختومة بألف التأنيث الممدودة',
  اكبر: 'صفة على وزن أفعل',
  اصغر: 'صفة على وزن أفعل',
  اجمل: 'صفة على وزن أفعل',
  افضل: 'صفة على وزن أفعل',
  اعظم: 'صفة على وزن أفعل',
};

/**
 * Starter open-class school-Arabic mini-lexicon (~95 entries).
 * Strictly pure data, offline, covering required curriculum verbs & nouns.
 */
export const OPEN_LEXICON_ENTRIES: OpenLexiconEntry[] = [
  // Common verbs
  { surface: 'ذَهَبَ', normalized: 'ذهب', wordClass: 'verb', transitive: false, presentForm: 'يَذْهَبُ', root: 'ذ-ه-ب', pattern: 'فَعَلَ', meaning: 'مضى وانطلق إلى جهة.' },
  { surface: 'كَتَبَ', normalized: 'كتب', wordClass: 'verb', transitive: true, presentForm: 'يَكْتُبُ', root: 'ك-ت-ب', pattern: 'فَعَلَ', meaning: 'خطّ الحروف والكلمات.' },
  { surface: 'قَرَأَ', normalized: 'قرا', wordClass: 'verb', transitive: true, presentForm: 'يَقْرَأُ', root: 'ق-ر-أ', pattern: 'فَعَلَ', meaning: 'تلا ونطق المكتوب وتدبّره.' },
  { surface: 'أَكَلَ', normalized: 'اكل', wordClass: 'verb', transitive: true, presentForm: 'يَأْكُلُ', root: 'أ-ك-ل', pattern: 'فَعَلَ', meaning: 'تناول الطعام.' },
  { surface: 'نَامَ', normalized: 'نام', wordClass: 'verb', transitive: false, presentForm: 'يَنَامُ', root: 'ن-و-م', pattern: 'فَعَلَ', meaning: 'رقد واستراح بالنوم.' },
  { surface: 'خَرَجَ', normalized: 'خرج', wordClass: 'verb', transitive: false, presentForm: 'يَخْرُجُ', root: 'خ-ر-ج', pattern: 'فَعَلَ', meaning: 'برز وغادر المكان.' },
  { surface: 'دَخَلَ', normalized: 'دخل', wordClass: 'verb', transitive: false, presentForm: 'يَدْخُلُ', root: 'د-خ-ل', pattern: 'فَعَلَ', meaning: 'ولج وصار داخل المكان.' },
  { surface: 'جَلَسَ', normalized: 'جلس', wordClass: 'verb', transitive: false, presentForm: 'يَجْلِسُ', root: 'ج-ل-س', pattern: 'فَعَلَ', meaning: 'قعد واستقر في مكانه.' },
  { surface: 'شَرِبَ', normalized: 'شرب', wordClass: 'verb', transitive: true, presentForm: 'يَشْرَبُ', root: 'ش-ر-ب', pattern: 'فَعِلَ', meaning: 'تجرّع الماء أو السائل.' },
  { surface: 'فَتَحَ', normalized: 'فتح', wordClass: 'verb', transitive: true, presentForm: 'يَفْتَحُ', root: 'ف-ت-ح', pattern: 'فَعَلَ', meaning: 'أزال الإغلاق عن الشيء.' },
  { surface: 'أَغْلَقَ', normalized: 'اغلق', wordClass: 'verb', transitive: true, presentForm: 'يُغْلِقُ', root: 'غ-ل-ق', pattern: 'أَفْعَلَ', meaning: 'أقفل الباب أو الشيء.' },
  { surface: 'سَمِعَ', normalized: 'سمع', wordClass: 'verb', transitive: true, presentForm: 'يَسْمَعُ', root: 'س-م-ع', pattern: 'فَعِلَ', meaning: 'أدرك الصوت بأذنه.' },
  { surface: 'فَهِمَ', normalized: 'فهم', wordClass: 'verb', transitive: true, presentForm: 'يَفْهَمُ', root: 'ف-ه-م', pattern: 'فَعِلَ', meaning: 'أدرك المعنى وتصوّره.' },
  { surface: 'شَرَحَ', normalized: 'شرح', wordClass: 'verb', transitive: true, presentForm: 'يَشْرَحُ', root: 'ش-ر-ح', pattern: 'فَعَلَ', meaning: 'وضّح وفسّر المعنى.' },
  { surface: 'حَفِظَ', normalized: 'حفظ', wordClass: 'verb', transitive: true, presentForm: 'يَحْفَظُ', root: 'ح-ف-ظ', pattern: 'فَعِلَ', meaning: 'استظهر وصان الشيء.' },
  { surface: 'رَجَعَ', normalized: 'رجع', wordClass: 'verb', transitive: false, presentForm: 'يَرْجِعُ', root: 'ر-ج-ع', pattern: 'فَعَلَ', meaning: 'عاد إلى مكانه أو حاله.' },
  { surface: 'عَادَ', normalized: 'عاد', wordClass: 'verb', transitive: false, presentForm: 'يَعُودُ', root: 'ع-و-د', pattern: 'فَعَلَ', meaning: 'رجع إلى ما كان عليه.' },
  { surface: 'لَعِبَ', normalized: 'لعب', wordClass: 'verb', transitive: false, presentForm: 'يَلْعَبُ', root: 'ل-ع-ب', pattern: 'فَعِلَ', meaning: 'لهى ومارس اللعب.' },
  { surface: 'سَافَرَ', normalized: 'سافر', wordClass: 'verb', transitive: false, presentForm: 'يُسَافِرُ', root: 'س-ف-ر', pattern: 'فَاعَلَ', meaning: 'انتقل من بلد إلى آخر.' },
  { surface: 'وَقَفَ', normalized: 'وقف', wordClass: 'verb', transitive: false, presentForm: 'يَقِفُ', root: 'و-ق-ف', pattern: 'فَعَلَ', meaning: 'انتصب قائماً أو توقّف.' },
  { surface: 'وَصَلَ', normalized: 'وصل', wordClass: 'verb', transitive: false, presentForm: 'يَصِلُ', root: 'و-ص-ل', pattern: 'فَعَلَ', meaning: 'بلغ المكان أو الهدف.' },
  { surface: 'رَأَى', normalized: 'راي', wordClass: 'verb', transitive: true, presentForm: 'يَرَى', root: 'ر-أ-ي', pattern: 'فَعَلَ', meaning: 'أبصر بعينه أو أدرك.' },
  { surface: 'قَالَ', normalized: 'قال', wordClass: 'verb', transitive: true, presentForm: 'يَقُولُ', root: 'ق-و-ل', pattern: 'فَعَلَ', meaning: 'تكلّم ونطق باللفظ.' },
  { surface: 'نَجَحَ', normalized: 'نجح', wordClass: 'verb', transitive: false, presentForm: 'يَنْجَحُ', root: 'ن-ج-ح', pattern: 'فَعَلَ', meaning: 'فاز وأحرز مطلوبه.' },
  { surface: 'فَازَ', normalized: 'فاز', wordClass: 'verb', transitive: false, presentForm: 'يَفُوزُ', root: 'ف-و-ز', pattern: 'فَعَلَ', meaning: 'ظفر بالنجاح والغاية.' },
  { surface: 'سَاعَدَ', normalized: 'ساعد', wordClass: 'verb', transitive: true, presentForm: 'يُسَاعِدُ', root: 'س-ع-د', pattern: 'فَاعَلَ', meaning: 'أعان وعاون غيره.' },
  { surface: 'زَارَ', normalized: 'زار', wordClass: 'verb', transitive: true, presentForm: 'يَزُورُ', root: 'ز-و-ر', pattern: 'فَعَلَ', meaning: 'قصد مكاناً أو شخصاً للقاء.' },
  { surface: 'عَمِلَ', normalized: 'عمل', wordClass: 'verb', transitive: true, presentForm: 'يَعْمَلُ', root: 'ع-م-ل', pattern: 'فَعِلَ', meaning: 'فعل وصنع واجتهد.' },
  { surface: 'أَحَبَّ', normalized: 'احب', wordClass: 'verb', transitive: true, presentForm: 'يُحِبُّ', root: 'ح-ب-ب', pattern: 'أَفْعَلَ', meaning: 'مال بقلبه وودّ.' },
  { surface: 'بَدَأَ', normalized: 'بدا', wordClass: 'verb', transitive: true, presentForm: 'يَبْدَأُ', root: 'ب-د-أ', pattern: 'فَعَلَ', meaning: 'افتتح وشرع في الأمر.' },
  { surface: 'أَنْهَى', normalized: 'انهي', wordClass: 'verb', transitive: true, presentForm: 'يُنْهِي', root: 'ن-ه-ي', pattern: 'أَفْعَلَ', meaning: 'أتمّ وأكمل العمل.' },
  { surface: 'حَضَرَ', normalized: 'حضر', wordClass: 'verb', transitive: true, presentForm: 'يَحْضُرُ', root: 'ح-ض-ر', pattern: 'فَعَلَ', meaning: 'جاء وشهد المكان.' },
  { surface: 'ضَرَبَ', normalized: 'ضرب', wordClass: 'verb', transitive: true, presentForm: 'يَضْرِبُ', root: 'ض-ر-ب', pattern: 'فَعَلَ', meaning: 'أوقع فعلاً أو ضرب مثلاً.' },
  { surface: 'سَقَطَ', normalized: 'سقط', wordClass: 'verb', transitive: false, presentForm: 'يَسْقُطُ', root: 'س-ق-ط', pattern: 'فَعَلَ', meaning: 'وقع وهوى من علو.' },
  { surface: 'رَسَمَ', normalized: 'رسم', wordClass: 'verb', transitive: true, presentForm: 'يَرْسُمُ', root: 'ر-س-م', pattern: 'فَعَلَ', meaning: 'صوّر الخطوط والأشكال.' },
  { surface: 'طَلَبَ', normalized: 'طلب', wordClass: 'verb', transitive: true, presentForm: 'يَطْلُبُ', root: 'ط-ل-ب', pattern: 'فَعَلَ', meaning: 'سعى لتحصيل الشيء.' },
  { surface: 'شَاهَدَ', normalized: 'شاهد', wordClass: 'verb', transitive: true, presentForm: 'يُشَاهِدُ', root: 'ش-ه-د', pattern: 'فَاعَلَ', meaning: 'عاين ونظر إليه.' },
  { surface: 'سَأَلَ', normalized: 'سال', wordClass: 'verb', transitive: true, presentForm: 'يَسْأَلُ', root: 'س-أ-ل', pattern: 'فَعَلَ', meaning: 'استفهم أو طلب.' },
  { surface: 'أَجَابَ', normalized: 'اجاب', wordClass: 'verb', transitive: true, presentForm: 'يُجِيبُ', root: 'ج-و-ب', pattern: 'أَفْعَلَ', meaning: 'ردّ على السؤال.' },
  { surface: 'بَنَى', normalized: 'بني', wordClass: 'verb', transitive: true, presentForm: 'يَبْنِي', root: 'ب-ن-ي', pattern: 'فَعَلَ', meaning: 'شيّد وأقام البناء.' },
  { surface: 'صَلَّى', normalized: 'صلي', wordClass: 'verb', transitive: false, presentForm: 'يُصَلِّي', root: 'ص-ل-و', pattern: 'فَعَّلَ', meaning: 'أدّى الصلاة ودعا.' },
  { surface: 'صَنَعَ', normalized: 'صنع', wordClass: 'verb', transitive: true, presentForm: 'يَصْنَعُ', root: 'ص-ن-ع', pattern: 'فَعَلَ', meaning: 'عمل وأنتج الشيء.' },
  { surface: 'حَمَلَ', normalized: 'حمل', wordClass: 'verb', transitive: true, presentForm: 'يَحْمِلُ', root: 'ح-م-ل', pattern: 'فَعَلَ', meaning: 'رفع ونقل الشيء.' },
  { surface: 'نَظَرَ', normalized: 'نظر', wordClass: 'verb', transitive: false, presentForm: 'يَنْظُرُ', root: 'ن-ظ-ر', pattern: 'فَعَلَ', meaning: 'أبصر وتأمّل.' },
  { surface: 'أَعْطَى', normalized: 'اعطي', wordClass: 'verb', transitive: true, presentForm: 'يُعْطِي', root: 'ع-ط-و', pattern: 'أَفْعَلَ', meaning: 'منح وناول.' },

  // Dual-use verb / noun (درس & علم)
  {
    surface: 'دَرْسٌ',
    normalized: 'درس',
    wordClass: 'noun',
    gender: 'm',
    root: 'د-ر-س',
    pattern: 'فَعْل',
    meaning: 'ما يُتعلّم ويُقرأ في حصة أو كتاب.',
    pluralOrForm: 'الجمع: دُرُوس',
    verbEntry: {
      surface: 'دَرَسَ',
      transitive: true,
      presentForm: 'يَدْرُسُ',
      meaning: 'قرأ وتعلّم وحصّل العلم.',
      pattern: 'فَعَلَ',
    },
  },
  {
    surface: 'عِلْمٌ',
    normalized: 'علم',
    wordClass: 'noun',
    gender: 'm',
    root: 'ع-ل-م',
    pattern: 'فِعْل',
    meaning: 'إدراك الشيء بحقيقته والمعرفة الراسخة.',
    pluralOrForm: 'الجمع: عُلُوم',
    verbEntry: {
      surface: 'عَلِمَ',
      transitive: true,
      presentForm: 'يَعْلَمُ',
      meaning: 'عرف وتيقّن.',
      pattern: 'فَعِلَ',
    },
  },

  // Proper nouns (including diptotes)
  { surface: 'أَحْمَدُ', normalized: 'احمد', wordClass: 'proper_noun', gender: 'm', root: 'ح-م-د', pattern: 'أَفْعَل', meaning: 'اسم علم لمذكر.', diptote: true, diptoteReason: 'علم على وزن الفعل (أفعل)' },
  { surface: 'مُحَمَّدٌ', normalized: 'محمد', wordClass: 'proper_noun', gender: 'm', root: 'ح-م-د', pattern: 'مُفَعَّل', meaning: 'اسم علم لمذكر.' },
  { surface: 'عَلِيٌّ', normalized: 'علي', wordClass: 'proper_noun', gender: 'm', root: 'ع-ل-و', pattern: 'فَعِيل', meaning: 'اسم علم لمذكر.' },
  { surface: 'خَالِدٌ', normalized: 'خالد', wordClass: 'proper_noun', gender: 'm', root: 'خ-ل-د', pattern: 'فَاعِل', meaning: 'اسم علم لمذكر.' },
  { surface: 'عُمَرُ', normalized: 'عمر', wordClass: 'proper_noun', gender: 'm', root: 'ع-م-ر', pattern: 'فُعَل', meaning: 'اسم علم لمذكر.', diptote: true, diptoteReason: 'علم على وزن فُعَل' },
  { surface: 'إِبْرَاهِيمُ', normalized: 'ابراهيم', wordClass: 'proper_noun', gender: 'm', meaning: 'اسم علم أعجمي لمذكر.', diptote: true, diptoteReason: 'علم أعجمي' },
  { surface: 'فَاطِمَةُ', normalized: 'فاطمه', wordClass: 'proper_noun', gender: 'f', root: 'ف-ط-م', pattern: 'فَاعِلَة', meaning: 'اسم علم لمؤنث.', diptote: true, diptoteReason: 'علم مؤنث لفظي ومعنوي' },
  { surface: 'مَرْيَمُ', normalized: 'مريم', wordClass: 'proper_noun', gender: 'f', meaning: 'اسم علم لمؤنث.', diptote: true, diptoteReason: 'علم مؤنث معنوي' },
  { surface: 'زَيْنَبُ', normalized: 'زينب', wordClass: 'proper_noun', gender: 'f', meaning: 'اسم علم لمؤنث.', diptote: true, diptoteReason: 'علم مؤنث معنوي' },
  { surface: 'مَكَّةُ', normalized: 'مكه', wordClass: 'proper_noun', gender: 'f', meaning: 'البلد الحرام.', diptote: true, diptoteReason: 'علم لمؤنث (مدينة)' },

  // Common school nouns
  { surface: 'مَدْرَسَة', normalized: 'مدرسه', wordClass: 'noun', gender: 'f', root: 'د-ر-س', pattern: 'مَفْعَلَة', meaning: 'مكان التعلّم والدراسة.', pluralOrForm: 'الجمع: مَدَارِس' },
  { surface: 'طَالِب', normalized: 'طالب', wordClass: 'noun', gender: 'm', root: 'ط-ل-ب', pattern: 'فَاعِل', meaning: 'متعلّم يطلب العلم.', pluralOrForm: 'الجمع: طُلّاب' },
  { surface: 'طَالِبَة', normalized: 'طالبه', wordClass: 'noun', gender: 'f', root: 'ط-ل-ب', pattern: 'فَاعِلَة', meaning: 'متعلّمة تطلب العلم.', pluralOrForm: 'الجمع: طَالِبات' },
  { surface: 'مُعَلِّم', normalized: 'معلم', wordClass: 'noun', gender: 'm', root: 'ع-ل-م', pattern: 'مُفَعِّل', meaning: 'مَن يُعلّم الناس العلم والتربية.', pluralOrForm: 'الجمع: مُعَلِّمون' },
  { surface: 'مُعَلِّمَة', normalized: 'معلمه', wordClass: 'noun', gender: 'f', root: 'ع-ل-م', pattern: 'مُفَعِّلَة', meaning: 'مَن تُعلّم العلم والتربية.', pluralOrForm: 'الجمع: مُعَلِّمات' },
  { surface: 'أُسْتَاذ', normalized: 'استاذ', wordClass: 'noun', gender: 'm', meaning: 'معلّم ومربٍّ متمرّس.', pluralOrForm: 'الجمع: أَساتِذة' },
  { surface: 'كِتَاب', normalized: 'كتاب', wordClass: 'noun', gender: 'm', root: 'ك-ت-ب', pattern: 'فِعَال', meaning: 'صحائف مجموعة بين دفتين.', pluralOrForm: 'الجمع: كُتُب' },
  { surface: 'قَلَم', normalized: 'قلم', wordClass: 'noun', gender: 'm', root: 'ق-ل-م', pattern: 'فَعَل', meaning: 'أداة الكتابة.', pluralOrForm: 'الجمع: أَقْلام' },
  { surface: 'بَيْت', normalized: 'بيت', wordClass: 'noun', gender: 'm', root: 'ب-ي-ت', pattern: 'فَعْل', meaning: 'مسكن الإنسان وداره.', pluralOrForm: 'الجمع: بُيُوت' },
  { surface: 'مَنْزِل', normalized: 'منزل', wordClass: 'noun', gender: 'm', root: 'ن-ز-ل', pattern: 'مَفْعِل', meaning: 'المسكن والدار.', pluralOrForm: 'الجمع: مَنازِل' },
  { surface: 'حَدِيقَة', normalized: 'حديقه', wordClass: 'noun', gender: 'f', root: 'ح-د-ق', pattern: 'فَعِيلَة', meaning: 'بستان ذو أشجار وأزهار.', pluralOrForm: 'الجمع: حَدائق' },
  { surface: 'مَسْجِد', normalized: 'مسجد', wordClass: 'noun', gender: 'm', root: 'س-ج-د', pattern: 'مَفْعِل', meaning: 'مكان العبادة والصلاة.', pluralOrForm: 'الجمع: مَساجِد' },
  { surface: 'نُور', normalized: 'نور', wordClass: 'noun', gender: 'm', root: 'ن-و-ر', pattern: 'فُعْل', meaning: 'الضياء والهداية.' },
  { surface: 'شَمْس', normalized: 'شمس', wordClass: 'noun', gender: 'f', root: 'ش-م-س', pattern: 'فَعْل', meaning: 'الكوكب المضيء نهاراً.', pluralOrForm: 'الجمع: شُموس' },
  { surface: 'قَمَر', normalized: 'قمر', wordClass: 'noun', gender: 'm', root: 'ق-م-ر', pattern: 'فَعَل', meaning: 'الجرم المضيء ليلاً.', pluralOrForm: 'الجمع: أَقْمار' },
  { surface: 'سَمَاء', normalized: 'سماء', wordClass: 'noun', gender: 'f', root: 'س-م-و', pattern: 'فَعَال', meaning: 'كل ما علا فوق الأرض.', pluralOrForm: 'الجمع: سَماوات' },
  { surface: 'أَرْض', normalized: 'ارض', wordClass: 'noun', gender: 'f', root: 'أ-ر-ض', pattern: 'فَعْل', meaning: 'الكوكب الذي نسكنه.', pluralOrForm: 'الجمع: أَراضٍ' },
  { surface: 'مَاء', normalized: 'ماء', wordClass: 'noun', gender: 'm', root: 'م-و-ه', pattern: 'فَعَل', meaning: 'السائل الشفاف أساس الحياة.', pluralOrForm: 'الجمع: مِياه' },
  { surface: 'مَدِينَة', normalized: 'مدينه', wordClass: 'noun', gender: 'f', root: 'م-د-ن', pattern: 'فَعِيلَة', meaning: 'تجمع عمراني كبير.', pluralOrForm: 'الجمع: مُدُن' },
  { surface: 'بَاب', normalized: 'باب', wordClass: 'noun', gender: 'm', root: 'ب-و-ب', pattern: 'فَعَل', meaning: 'مدخل البيت أو الغرفة.', pluralOrForm: 'الجمع: أَبْواب' },
  { surface: 'نَافِذَة', normalized: 'نافذه', wordClass: 'noun', gender: 'f', root: 'ن-ف-ذ', pattern: 'فَاعِلَة', meaning: 'فتحة في الجدار للنور والهواء.', pluralOrForm: 'الجمع: نَوافِذ' },
  { surface: 'مَكْتَبَة', normalized: 'مكتبه', wordClass: 'noun', gender: 'f', root: 'ك-ت-ب', pattern: 'مَفْعَلَة', meaning: 'مكان حفظ الكتب والمطالعة.', pluralOrForm: 'الجمع: مَكْتَبات' },
  { surface: 'غُرْفَة', normalized: 'غرفه', wordClass: 'noun', gender: 'f', root: 'غ-ر-ف', pattern: 'فُعْلَة', meaning: 'حُجرة في المنزل أو البناء.', pluralOrForm: 'الجمع: غُرَف' },
  { surface: 'فَصْل', normalized: 'فصل', wordClass: 'noun', gender: 'm', root: 'ف-ص-ل', pattern: 'فَعْل', meaning: 'قاعة الدراسة أو أحد فصول السنة.', pluralOrForm: 'الجمع: فُصُول' },
  { surface: 'صَدِيق', normalized: 'صديق', wordClass: 'noun', gender: 'm', root: 'ص-د-ق', pattern: 'فَعِيل', meaning: 'الصاحب الوفي الصادق.', pluralOrForm: 'الجمع: أَصْدِقاء' },
  { surface: 'وَلَد', normalized: 'ولد', wordClass: 'noun', gender: 'm', root: 'و-ل-د', pattern: 'فَعَل', meaning: 'الطفل أو الابن.', pluralOrForm: 'الجمع: أَوْلاد' },
  { surface: 'بِنْت', normalized: 'بنت', wordClass: 'noun', gender: 'f', root: 'ب-ن-ي', pattern: 'فِعْل', meaning: 'الابنة أو الفتاة.', pluralOrForm: 'الجمع: بَنات' },
  { surface: 'رَجُل', normalized: 'رجل', wordClass: 'noun', gender: 'm', root: 'ر-ج-ل', pattern: 'فَعُل', meaning: 'الذكر البالغ.', pluralOrForm: 'الجمع: رِجال' },
  { surface: 'امْرَأَة', normalized: 'امراه', wordClass: 'noun', gender: 'f', root: 'م-ر-أ', pattern: 'اِفْعَلَة', meaning: 'الأنثى البالغة.', pluralOrForm: 'الجمع: نِساء' },
  { surface: 'طَعَام', normalized: 'طعام', wordClass: 'noun', gender: 'm', root: 'ط-ع-م', pattern: 'فَعَال', meaning: 'ما يُؤكل ويتغذّى به.', pluralOrForm: 'الجمع: أَطْعِمة' },
  { surface: 'خُبْز', normalized: 'خبز', wordClass: 'noun', gender: 'm', root: 'خ-ب-ز', pattern: 'فُعْل', meaning: 'الطعام المخبوز من الدقيق.' },
  { surface: 'تُفَّاحَة', normalized: 'تفاحه', wordClass: 'noun', gender: 'f', root: 'ت-ف-ح', pattern: 'فُعَّالَة', meaning: 'ثمرة التفاح المعروفة.', pluralOrForm: 'الجمع: تُفَّاح' },
  { surface: 'مُفِيد', normalized: 'مفيد', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'ف-ي-د', pattern: 'مُفْعِل', meaning: 'نافع يحقق فائدة.' },
  { surface: 'مُفِيدَة', normalized: 'مفيده', wordClass: 'noun', isAdjective: true, gender: 'f', root: 'ف-ي-د', pattern: 'مُفْعِلَة', meaning: 'نافعة تحقق فائدة.' },
  { surface: 'جَمِيل', normalized: 'جميل', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'ج-م-ل', pattern: 'فَعِيل', meaning: 'حسن المنظر أو الخلق.' },
  { surface: 'جَمِيلَة', normalized: 'جميله', wordClass: 'noun', isAdjective: true, gender: 'f', root: 'ج-م-ل', pattern: 'فَعِيلَة', meaning: 'حسنة المنظر أو الخلق.' },
  { surface: 'كَبِير', normalized: 'كبير', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'ك-ب-ر', pattern: 'فَعِيل', meaning: 'عظيم القدر أو الحجم.' },
  { surface: 'صَغِير', normalized: 'صغير', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'ص-غ-ر', pattern: 'فَعِيل', meaning: 'قليل الحجم أو السن.' },
  { surface: 'جَدِيد', normalized: 'جديد', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'ج-د-د', pattern: 'فَعِيل', meaning: 'حديث لم يبْلَ.' },
  { surface: 'قَدِيم', normalized: 'قديم', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'ق-د-م', pattern: 'فَعِيل', meaning: 'متقدّم في الزمن.' },
  { surface: 'نَافِع', normalized: 'نافع', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'ن-ف-ع', pattern: 'فَاعِل', meaning: 'يعود بالخير والفائدة.' },
  { surface: 'مُجْتَهِد', normalized: 'مجتهد', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'ج-ه-د', pattern: 'مُفْتَعِل', meaning: 'بَاذِلٌ وُسْعَهُ فِي الطَّلَبِ.' },
  { surface: 'سَرِيع', normalized: 'سريع', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'س-ر-ع', pattern: 'فَعِيل', meaning: 'ذو سرعة وخفّة.' },
  { surface: 'بَطِيء', normalized: 'بطيء', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'ب-ط-أ', pattern: 'فَعِيل', meaning: 'متأنٍّ غير مسرع.' },
  { surface: 'سَاطِع', normalized: 'ساطع', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'س-ط-ع', pattern: 'فَاعِل', meaning: 'مشرق قوي الضياء.' },
  { surface: 'مُشْرِق', normalized: 'مشرق', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'ش-ر-ق', pattern: 'مُفْعِل', meaning: 'مضيء منير.' },
  { surface: 'وَاسِع', normalized: 'واسع', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'و-س-ع', pattern: 'فَاعِل', meaning: 'رحب فسيح الأرجاء.' },
  { surface: 'نَظِيف', normalized: 'نظيف', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'ن-ظ-ف', pattern: 'فَعِيل', meaning: 'خالٍ من الأوساخ.' },
  { surface: 'عَذْب', normalized: 'عذب', wordClass: 'noun', isAdjective: true, gender: 'm', root: 'ع-ذ-ب', pattern: 'فَعْل', meaning: 'طيب المذاق صافٍ.' },
  { surface: 'مَسَاجِد', normalized: 'مساجد', wordClass: 'noun', gender: 'f', root: 'س-ج-د', pattern: 'مَفَاعِل', meaning: 'جمع مسجد.', diptote: true, diptoteReason: 'صيغة منتهى الجموع (مفاعل)' },
  { surface: 'مَدَارِس', normalized: 'مدارس', wordClass: 'noun', gender: 'f', root: 'د-ر-س', pattern: 'مَفَاعِل', meaning: 'جمع مدرسة.', diptote: true, diptoteReason: 'صيغة منتهى الجموع (مفاعل)' },
  { surface: 'رِسَالَة', normalized: 'رساله', wordClass: 'noun', gender: 'f', root: 'ر-س-ل', pattern: 'فِعَالَة', meaning: 'خطاب مكتوب يُرسل لآخر.', pluralOrForm: 'الجمع: رَسائِل' },
  { surface: 'قِصَّة', normalized: 'قصه', wordClass: 'noun', gender: 'f', root: 'ق-ص-ص', pattern: 'فِعْلَة', meaning: 'حكاية أدبية تُروى.', pluralOrForm: 'الجمع: قِصَص' },
  { surface: 'وَرْدَة', normalized: 'ورده', wordClass: 'noun', gender: 'f', root: 'و-ر-د', pattern: 'فَعْلَة', meaning: 'زهرة طيبة الرائحة.', pluralOrForm: 'الجمع: وُرُود' },
  { surface: 'شَجَرَة', normalized: 'شجره', wordClass: 'noun', gender: 'f', root: 'ش-ج-ر', pattern: 'فَعَلَة', meaning: 'نبات قائم على ساق.', pluralOrForm: 'الجمع: أَشْجار' },
  { surface: 'سَيَّارَة', normalized: 'سياره', wordClass: 'noun', gender: 'f', root: 'س-ي-ر', pattern: 'فَعَّالَة', meaning: 'مركبة آلية للنقل.', pluralOrForm: 'الجمع: سَيّارات' },
  { surface: 'طَرِيق', normalized: 'طريق', wordClass: 'noun', gender: 'm', root: 'ط-ر-ق', pattern: 'فَعِيل', meaning: 'سبيل يُسلك للمرور.', pluralOrForm: 'الجمع: طُرُق' },
  { surface: 'صَبَاح', normalized: 'صباح', wordClass: 'noun', gender: 'm', root: 'ص-ب-ح', pattern: 'فَعَال', meaning: 'أول النهار.' },
  { surface: 'مَسَاء', normalized: 'مساء', wordClass: 'noun', gender: 'm', root: 'م-س-و', pattern: 'فَعَال', meaning: 'آخر النهار وبداية الليل.' },
  { surface: 'اللَّه', normalized: 'الله', wordClass: 'proper_noun', gender: 'm', root: 'أ-ل-ه', meaning: 'لفظ الجلالة، علم على الذات الإلهية.' },
];

export const OPEN_LEXICON_MAP: Record<string, OpenLexiconEntry> = {};
for (const item of OPEN_LEXICON_ENTRIES) {
  OPEN_LEXICON_MAP[item.normalized] = item;
}
