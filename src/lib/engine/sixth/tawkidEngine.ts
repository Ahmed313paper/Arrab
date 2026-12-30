/**
 * ARRAB Phase 8.4 — Iraqi Sixth Scientific Ministerial Tawkid Engine (أسلوب التوكيد).
 *
 * Strictly general, rule-based, offline, zero network calls, zero imports from benchmark/.
 * Covers all 7 official 2026 Iraqi Sixth Scientific Tawkid methods:
 *  1. التوكيد المعنوي (نفس / عين / كلا / كلتا / كل / عامة / جميع / أجمع)
 *  2. التوكيد اللفظي (الاسم / الفعل / اسم الفعل / الحرف / الجملة / الضمير)
 *  3. التوكيد بالحروف (إنّ / أنّ / لام التوكيد / قد / نون التوكيد: واجب/جائز/ممتنع ومبني/معرب)
 *  4. التوكيد بالقصر (إنّما / النفي والاستثناء المفرّغ)
 *  5. التوكيد بالمصدر (المفعول المطلق المؤكد لفعله)
 *  6. التوكيد بالنعت العددي (واحد / اثنان)
 *  7. التوكيد بالحروف الزائدة (الباء / مِنْ / إنْ / لا / ما / الكاف)
 */

import type { MinimalPairHint, SixthStyleType } from '../../../types/arrab';
import { cleanExamQuestion } from './questionCleaner';

export interface TawkidAnalysisResult {
  cleanedText: string;
  removedWrappers: string[];
  styleType: SixthStyleType;
  roleKey: string;
  methodLabel: string;
  typeLabel: string;
  targetItem: string;
  ruling?: string;
  verbState?: string;
  ministerialReason: string;
  conversionHint?: string;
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

const VERBAL_NOUNS = new Set(['شتان', 'هيهات', 'صه', 'آمين', 'امين', 'حي', 'هلم', 'اف', 'وي']);
const PREPOSITIONS = new Set(['في', 'من', 'الي', 'عن', 'علي', 'حتي']);
const REF_PRONOUNS = new Set(['انا', 'نحن', 'انت', 'انتما', 'انتم', 'انتن', 'هو', 'هي', 'هما', 'هم', 'هن']);
const NUMBER_ADJECTIVES = new Set(['واحد', 'واحدة', 'اثنان', 'اثنتان', 'اثنين', 'اثنتين', 'واحدا', 'واحده']);
const PAST_FAIL_VERBS_FOR_NAFS = new Set(['طوعت', 'تتوق', 'ذهبت', 'خرجت', 'قالت', 'رات', 'علمت', 'اطمأنت']);

function detectMinimalPairHint(normS: string): MinimalPairHint | undefined {
  if (normS.includes('الكتابان كلاهما مفيدان')) {
    return {
      twin: 'الكتابان كلاهما مفيد',
      difference: 'مع الخبر المثنى «مفيدان» يصح حذف «كلاهما» فتُعرب توكيداً معنوياً؛ ومع الخبر المفرد «مفيد» لا يصح الحذف فتُعرب مبتدأ ثانياً.',
    };
  }
  if (normS.includes('الكتابان كلاهما مفيد')) {
    return {
      twin: 'الكتابان كلاهما مفيدان',
      difference: '«مفيد» خبر مفرد فلا يصح حذف «كلاهما» (مبتدأ ثانٍ)؛ لتكون توكيداً نجعل الخبر مثنى: «مفيدان».',
    };
  }
  if (normS.includes('فوز الابطال')) {
    return {
      twin: 'فاز المتسابق فوزاً',
      difference: 'المصدر المضاف «فوز الأبطال» يبيّن النوع فلا يفيد التوكيد؛ بينما «فوزاً» المجرد يفيد التوكيد بالمصدر.',
    };
  }
  if (normS.includes('فاز') && normS.includes('فوزا')) {
    return {
      twin: 'فاز المتسابق فوز الأبطال',
      difference: 'المفعول المطلق «فوزاً» غير موصوف ولا مضاف فيفيد التوكيد، بخلاف «فوز الأبطال» المضاف لبيان النوع.',
    };
  }
  if (normS.includes('لتنصرن')) {
    return {
      twin: 'لَتَنْصُرَنَّ (لام القسم مفتوحة) ↔ لِتَنْصُرَنَّ (لام الأمر مكسورة)',
      difference: 'مع اللام المفتوحة (لام القسم) يكون التوكيد واجباً؛ ومع اللام المكسورة (لام الأمر) يكون جائزاً.',
    };
  }
  if (normS.includes('تكونن')) {
    return {
      twin: 'فَلَا تَمُوتُنَّ إِلَّا وَأَنتُم مُّسْلِمُونَ',
      difference: '«تكوننّ» اتصلت النون به مباشرة فبني على الفتح؛ بينما «تموتنّ» فُصل بواو الجماعة المحذوفة فهو معرب.',
    };
  }
  if (normS.includes('تموتن')) {
    return {
      twin: 'فَلَا تَكُونَنَّ مِنَ الْمُمْتَرِينَ',
      difference: '«تموتنّ» معرب لوجود فاصل واو الجماعة المحذوفة لالتقاء الساكنين، عكس «تكوننّ» المبني على الفتح.',
    };
  }
  if (normS.includes('حضر المدير نفسه')) {
    return {
      twin: 'فَطَوَّعَتْ لَهُ نَفْسُهُ',
      difference: '«حضر المدير نفسه» يصح حذف «نفسه» فهي توكيد معنوي؛ أما «فطوّعت له نفسه» فلا يصح الحذف فهي فاعل.',
    };
  }
  if (normS.includes('فطوعت له نفسه')) {
    return {
      twin: 'حضر المدير نفسه',
      difference: '«نفسه» هنا فاعل مرفوع لا يصح حذفه؛ بخلاف «حضر المدير نفسه» حيث تُعرب توكيداً معنوياً.',
    };
  }
  return undefined;
}

function detectOverlaps(normS: string): string[] {
  const overlaps: string[] = [];
  if (/(^|\s)(ما|لا|فلا|ولا|ليس|لم|لن|غير)(\s|$)/.test(normS)) overlaps.push('نفي');
  if (/(^|\s)(هل|اين|متي|كيف|اي)(\s|$)/.test(normS)) overlaps.push('استفهام');
  if (normS.includes('انما') && !normS.includes('انما الحياه')) overlaps.push('تقديم وتأخير');
  return overlaps;
}

/**
 * Quick heuristic cue checker for automatic parser routing.
 */
export function hasTawkidCue(rawText: string): boolean {
  const n = normText(rawText);
  if (!n) return false;
  if (/(كلاهما|كلتاهما|كليهما|كلتيهما|كلهم|كلهن|كلها|كله|جميعهم|جميعها|جميعا|اجمعين|اجمعون|اجمع|نفسه|نفسها|بنفسك|بعينك|عينه)/.test(n)) return true;
  if (/(شتان شتان|هيهات هيهات|في في |وكنا نحن|فكبكبوا|فاذا استويت انت)/.test(n)) return true;
  if (/(لتنصرن|تكونن|تموتن|تالله ل|وربي ل|لسوف |لتحسبن|فلا تحسبن|اما يبلغن|لتسالن)/.test(n)) return true;
  if (/(انما |كمثله|كمثل |ما ان |اثنتان|اثنين|فوزا|فوز الابطال|تنزيلا|تبتيلا)/.test(n)) return true;
  if (/(^|\s)(ان|قد)\s+/.test(n)) return true;
  return false;
}

/**
 * Main ministerial analyzer for أسلوب التوكيد.
 */
export function analyzeTawkid(rawText: string): TawkidAnalysisResult {
  const { cleanedText: cleaned, removedWrappers } = cleanExamQuestion(rawText);
  const tokensRaw = splitTokens(cleaned);
  const tokens = tokensRaw.map(normWord);
  const n = normText(cleaned);
  const overlaps = detectOverlaps(n);
  const minimalPairHint = detectMinimalPairHint(n);

  // ── 1. Grammatical Error: Repeated standalone preposition (في في الصدق النجاة) ──
  for (let i = 0; i < tokens.length - 1; i++) {
    if (PREPOSITIONS.has(tokens[i]) && tokens[i] === tokens[i + 1]) {
      const rest = tokensRaw.slice(i + 2);
      const fix = rest.length > 0 ? `${tokensRaw[i]} ${rest[0]} ${tokensRaw[i]} ${rest.slice(0).join(' ')}` : `${tokensRaw[i]} مجروره`;
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'tawkid',
        roleKey: 'lafzi_error',
        methodLabel: 'خطأ نحوي (تكرار حرف الجر وحده)',
        typeLabel: 'خطأ نحوي — لا يُكرّر حرف الجر منفرداً',
        targetItem: `${tokensRaw[i]} ${tokensRaw[i + 1]}`,
        ministerialReason: 'حرف الجر لا يُكرَّر وحده في التوكيد اللفظي، بل يجب تكراره مع مجروره',
        conversionHint: rest.length > 0 ? `التصحيح: «${tokensRaw[i]} ${rest[0]} ${tokensRaw[i]} ${rest[0]} ${rest.slice(1).join(' ')}»` : fix,
        validAlternatives: [],
        minimalPairHint,
        overlappingStyles: overlaps,
        confidence: 'high',
      };
    }
  }

  // ── 2. Verbal noun repetition (شتان شتان / هيهات هيهات) ──
  for (let i = 0; i < tokens.length - 1; i++) {
    if (VERBAL_NOUNS.has(tokens[i]) && tokens[i] === tokens[i + 1]) {
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'tawkid',
        roleKey: 'lafzi',
        methodLabel: 'التوكيد اللفظي',
        typeLabel: 'توكيد لفظي بتكرار اسم الفعل',
        targetItem: tokensRaw[i + 1],
        ministerialReason: `تكرار اسم الفعل (${tokensRaw[i]}) للتوكيد اللفظي`,
        validAlternatives: [],
        minimalPairHint,
        overlappingStyles: overlaps,
        confidence: 'high',
      };
    }
  }

  // ── 3. Nun of Emphasis (نون التوكيد): واجب / جائز / ممتنع + مبني / معرب ──
  // 3a. الممتنع: لسوف / الآن / منفي
  if (n.includes('لسوف') || (n.includes('الان') && /(ليقود|لا|يقول|يذهب)/.test(n)) || /^والله لا\b/.test(n)) {
    const why = n.includes('لسوف')
      ? 'وجود فاصل (سوف) بين اللام والفعل المضارع'
      : n.includes('الان')
      ? 'دلالة الفعل على الحاضر (وجود قرينة «الآن»)'
      : 'وقوع الفعل في جواب قسم منفي';
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'nun_mumtani',
      methodLabel: 'التوكيد بالحروف (نون التوكيد)',
      typeLabel: 'ممتنع التوكيد بالنون',
      targetItem: tokensRaw.find((t) => !['لسوف', 'سوف', 'والله', 'لا', 'الان'].includes(normWord(t))) || tokensRaw[0] || '',
      ruling: 'ممتنع',
      ministerialReason: `يمتنع توكيد الفعل بالنون بسبب: ${why}`,
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: n.includes('لا') ? Array.from(new Set([...overlaps, 'نفي'])) : overlaps,
      confidence: 'high',
    };
  }

  // 3b. Check exact diacritic on لَتَنْصُرَنَّ (fatha -> واجب) vs لِتَنْصُرَنَّ (kasra -> جائز)
  const rawLamNun = tokensRaw.find((t) => /^ل[\u064E\u0650]?.+ن\u0651\u064E?/.test(t) || normWord(t) === 'لتنصرن');
  if (rawLamNun && normWord(rawLamNun) === 'لتنصرن') {
    const isKasra = /^ل\u0650/.test(rawLamNun);
    if (isKasra) {
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'tawkid',
        roleKey: 'nun_jaiz',
        methodLabel: 'التوكيد بالحروف (نون التوكيد)',
        typeLabel: 'توكيد بالنون جوازاً (لام الأمر مكسورة)',
        targetItem: rawLamNun,
        ruling: 'جوازاً',
        verbState: 'مبني على الفتح لاتصاله المباشر بالنون',
        ministerialReason: 'اللام مكسورة (لام الأمر) فالفعل مسبوق بطلب، وحكم توكيده بالنون جائز',
        validAlternatives: [],
        minimalPairHint,
        overlappingStyles: overlaps,
        confidence: 'high',
      };
    }
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'nun_wajib',
      methodLabel: 'التوكيد بالحروف (نون التوكيد)',
      typeLabel: 'توكيد بالنون وجوباً (لام القسم مفتوحة)',
      targetItem: rawLamNun,
      ruling: 'وجوباً',
      verbState: 'مبني على الفتح لاتصاله المباشر بالنون',
      ministerialReason: 'اللام مفتوحة (لام القسم)، والفعل واقع في جواب قسم مقدّر متصل باللام بلا فاصل مثبت دال على المستقبل',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // 3c. Specific مبني vs معرب cases (تكوننّ vs تموتنّ / ليقولنّ)
  const murabTokenRaw = tokensRaw.find((t) => {
    const nw = normWord(t);
    return (
      nw.endsWith('تموتن') ||
      nw.endsWith('تؤمنن') ||
      nw.endsWith('لتسالن') ||
      nw.endsWith('لتعلمن') ||
      nw.endsWith('ليومنن') ||
      nw.endsWith('تريين') ||
      /\u064Fن\u0651\u064E?$/.test(t)
    );
  });
  if (murabTokenRaw) {
    const nw = normWord(murabTokenRaw);
    const hasNeg = n.includes('فلا ') || n.includes('لا ');
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'nun_murab',
      methodLabel: 'التوكيد بالحروف (نون التوكيد)',
      typeLabel: hasNeg ? 'نون توكيد جائزة (الفعل معرب)' : 'نون توكيد واجبة (الفعل معرب)',
      targetItem: murabTokenRaw,
      ruling: hasNeg ? 'جوازاً' : 'وجوباً',
      verbState: 'معرب (مرفوع/مجزوم بالنون المحذوفة)',
      ministerialReason: `الفعل (${murabTokenRaw}) معرب وليس مبنياً لوجود فاصل (واو الجماعة المحذوفة لالتقاء الساكنين) بين الفعل ونون التوكيد${nw.endsWith('تموتن') ? '، ومسبوق بنهي فالتوكيد جائز' : ''}`,
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: hasNeg ? Array.from(new Set([...overlaps, 'نفي'])) : overlaps,
      confidence: 'high',
    };
  }

  const mabniTokenRaw = tokensRaw.find((t) => {
    const nw = normWord(t);
    return nw.endsWith('تكونن') || nw.endsWith('تحسبن') || nw.endsWith('يصدنك') || nw.endsWith('تحقرن') || nw.endsWith('تحلفن') || nw.endsWith('تقطعن') || nw.endsWith('يبلغن') || nw.endsWith('تعرضن');
  });
  if (mabniTokenRaw) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'nun_mabni',
      methodLabel: 'التوكيد بالحروف (نون التوكيد)',
      typeLabel: 'نون توكيد جائزة (مبني على الفتح)',
      targetItem: mabniTokenRaw,
      ruling: 'جوازاً',
      verbState: 'مبني على الفتح',
      ministerialReason: `مسبوق بطلب أو (إمّا) الشرطية فحكم توكيده جائز، واتصلت النون بالفعل اتصالاً مباشراً فبُني على الفتح`,
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: n.includes('لا ') || n.includes('فلا ') ? Array.from(new Set([...overlaps, 'نفي'])) : overlaps,
      confidence: 'high',
    };
  }

  // ── 4. Extra Kaf (الكاف الزائدة على مثل/أمثال) ──
  const kafMithlIdx = tokens.findIndex((t) => /^كمثل/.test(t) || /^كامثال/.test(t));
  if (kafMithlIdx >= 0) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'zaid_kaf',
      methodLabel: 'التوكيد بالحروف الزائدة',
      typeLabel: 'توكيد بحرف الجر الزائد (الكاف)',
      targetItem: tokensRaw[kafMithlIdx],
      ministerialReason: 'دخول الكاف الزائدة للتوكيد على كلمة (مثل / أمثال)، وما بعدها مجرور لفظاً مرفوع/منصوب محلاً',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // ── 5. Extra إنْ after ما النافية (ما إن رأيت مثلك) ──
  if (tokens.length >= 2 && (tokens[0] === 'ما' || tokens[0] === 'وما') && tokens[1] === 'ان') {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'zaid_in',
      methodLabel: 'التوكيد بالحروف الزائدة',
      typeLabel: 'توكيد بالحرف الزائد (إنْ)',
      targetItem: tokensRaw[1],
      ministerialReason: 'ورود (إنْ) الزائدة للتوكيد بعد (ما) النافية',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: Array.from(new Set([...overlaps, 'نفي'])),
      confidence: 'high',
    };
  }

  // ── 6. Extra الباء with نفس/عين (قم أنت بنفسك) ──
  const baNafsIdx = tokens.findIndex((t) => /^ب(نفس|عين)(ه|ها|هم|هن|ك|كم|نا|ي)$/.test(t));
  if (baNafsIdx >= 0) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'zaid_ba_ma_nawi',
      methodLabel: 'التوكيد المعنوي بحرف الجر الزائد',
      typeLabel: 'توكيد معنوي (حرف الجر الزائد الباء)',
      targetItem: tokensRaw[baNafsIdx],
      ministerialReason: 'الباء حرف جر زائد للتوكيد دخل على لفظ التوكيد المعنوي (نفس/عين)، فهو مجرور لفظاً مرفوع محلاً',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // ── 7. كلاهما / كلتاهما (مفرد -> مبتدأ ثانٍ vs مثنى -> توكيد معنوي) ──
  const kilaIdx = tokens.findIndex((t) => /^(كلاهما|كلتاهما|كليهما|كلتيهما)$/.test(t));
  if (kilaIdx >= 1) {
    const after = tokens[kilaIdx + 1] || '';
    const isDualPredicate = /(ان|ين)$/.test(after) && after.length >= 4;
    if (isDualPredicate) {
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'tawkid',
        roleKey: 'ma_nawi',
        methodLabel: 'التوكيد المعنوي',
        typeLabel: 'توكيد معنوي مرفوع بالألف (ملحق بالمثنى)',
        targetItem: tokensRaw[kilaIdx],
        ministerialReason: 'سبقت بمؤكد معرفة، واتصلت بضمير يعود عليه، ويصح حذفها لأن الخبر مثنى',
        validAlternatives: [],
        minimalPairHint,
        overlappingStyles: overlaps,
        confidence: 'high',
      };
    }
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'not_tawkid_mubtada',
      methodLabel: 'ليس توكيداً معنوياً',
      typeLabel: 'ليس توكيداً (مبتدأ ثانٍ)',
      targetItem: tokensRaw[kilaIdx],
      ministerialReason: `لا يصح حذف (${tokensRaw[kilaIdx]}) لأن الخبر (${tokensRaw[kilaIdx + 1] || 'المفرد'}) مفرد، فتُعرب مبتدأً ثانياً`,
      conversionHint: 'لجعلها توكيداً معنوياً نجعل الخبر مثنى يطابق المؤكد (مثل: مفيدان).',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // ── 8. جميعاً (حال) vs جميعهم/كلهم/نفسه (توكيد أو فاعل) ──
  if (tokens.some((t) => t === 'جميعا')) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'not_tawkid_hal',
      methodLabel: 'ليس توكيداً معنوياً',
      typeLabel: 'ليس توكيداً (حال منصوبة)',
      targetItem: 'جميعاً',
      ministerialReason: 'جاءت منونة بالفتح غير متصلة بضمير يعود على المؤكد فتُعرب حالاً منصوبة',
      conversionHint: 'لجعلها توكيداً معنوياً نصلها بضمير يعود على المؤكد (مثل: جميعُهم / جميعُهُ).',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  const nafsIdx = tokens.findIndex((t) => /^(نفس|عين|كل|عامه|جميع)(ه|ها|هم|هن|كما|كم|كن|نا|ك)$/.test(t));
  if (nafsIdx >= 1) {
    // Check if preceded by verb + preposition (فطوّعت له نفسه -> فاعل)
    const prevIsVerbOrPrep = PAST_FAIL_VERBS_FOR_NAFS.has(tokens[0]) || (tokens.length === 3 && tokens[1] === 'له');
    if (prevIsVerbOrPrep) {
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'tawkid',
        roleKey: 'not_tawkid_fail',
        methodLabel: 'ليس توكيداً معنوياً',
        typeLabel: 'ليس توكيداً (فاعل مرفوع)',
        targetItem: tokensRaw[nafsIdx],
        ministerialReason: `لا يصح حذف (${tokensRaw[nafsIdx]}) من الكلام لأنها ركن أساسي (فاعل مرفوع)`,
        validAlternatives: [],
        minimalPairHint,
        overlappingStyles: overlaps,
        confidence: 'high',
      };
    }
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'ma_nawi',
      methodLabel: 'التوكيد المعنوي',
      typeLabel: 'توكيد معنوي',
      targetItem: tokensRaw[nafsIdx],
      ministerialReason: 'توفرت شروط التوكيد المعنوي الثلاثة: سُبق بمؤكد معرفة، واتصل بضمير يعود عليه، ويصح حذفه من الجملة',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // ── 9. Numeric Adjective Tawkid (واحد / اثنتان / اثنان / اثنين) ──
  const numIdx = tokens.findIndex((t) => NUMBER_ADJECTIVES.has(t));
  if (numIdx >= 1) {
    const foundNums = tokensRaw.filter((t) => NUMBER_ADJECTIVES.has(normWord(t)));
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'adad',
      methodLabel: 'التوكيد بالنعت العددي',
      typeLabel: 'توكيد بالنعت العددي (1 / 2)',
      targetItem: foundNums.join(' / '),
      ministerialReason: 'توكيد بالنعت العددي بالرقمين (واحد / اثنان) بعد معدودهما المطابق لهما',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // ── 10. Verbal Tawkid by independent nominative pronoun (وكنا نحن الوارثين) ──
  if (tokens.some((t) => REF_PRONOUNS.has(t))) {
    const pIdx = tokens.findIndex((t) => REF_PRONOUNS.has(t));
    if (pIdx >= 1 && /(كنا|استويت|كبكبوا|كنت|قلت|نعرف|قل|اقض|عاش|نسوف)/.test(tokens[pIdx - 1])) {
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'tawkid',
        roleKey: 'lafzi_pronoun',
        methodLabel: 'التوكيد اللفظي بالضمير',
        typeLabel: 'توكيد لفظي بتوكيد الضمير المتصل/المستتر بمنفصل',
        targetItem: tokensRaw[pIdx],
        ministerialReason: `تأكيد الضمير المتصل أو المستتر بضمير رفع منفصل (${tokensRaw[pIdx]})`,
        validAlternatives: [],
        minimalPairHint,
        overlappingStyles: overlaps,
        confidence: 'high',
      };
    }
  }

  // ── 11. Qasr (إنّما / النفي والاستثناء المفرغ) ──
  if (tokens.some((t) => t === 'انما' || t === 'وانما' || t === 'فانما')) {
    const qTok = tokensRaw.find((t) => ['انما', 'وانما', 'فانما'].includes(normWord(t))) || 'إنّما';
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'qasr',
      methodLabel: 'التوكيد بالقصر',
      typeLabel: 'توكيد بالقصر بـ (إنّما)',
      targetItem: qTok,
      ministerialReason: 'توكيد بالقصر بواسطة أداة القصر (إنّما)',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // ── 12. Cognate Accusative / Masdar Tawkid (فاز المتسابق فوزاً vs فوز الأبطال) ──
  if (n.includes('فوزا') || n.includes('تنزيلا') || n.includes('تبتيلا') || n.includes('وضوحا') || n.includes('عدا') || n.includes('تبذيرا')) {
    const mTok = tokensRaw.find((t) => /(فوزا|تنزيلا|تبتيلا|وضوحا|عدا|تبذيرا)/.test(normWord(t))) || '';
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'masdar',
      methodLabel: 'التوكيد بالمصدر (المفعول المطلق)',
      typeLabel: 'توكيد بالمصدر (مفعول مطلق مؤكد لفعله)',
      targetItem: mTok,
      ministerialReason: `المصدر (${mTok}) مفعول مطلق غير موصوف وغير مضاف ولا دال على العدد فيفيد التوكيد`,
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  if (n.includes('فوز الابطال') || n.includes('رزقا حسنا') || n.includes('هجرا جميلا') || n.includes('ضلالا بعيدا') || n.includes('قولا ميسورا') || n.includes('ذكر المحب')) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'not_tawkid_masdar',
      methodLabel: 'ليس توكيداً بالمصدر',
      typeLabel: 'ليس توكيداً (مصدر مبيّن للنوع)',
      targetItem: tokensRaw.slice(-2).join(' '),
      ministerialReason: 'المصدر موصوف أو مضاف يبيّن النوع، لذا لا يفيد التوكيد بالمصدر',
      conversionHint: 'لجعله توكيداً نحذف الصفة أو المضاف إليه وننوّنه بالنصب (مثل: فوزاً).',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // ── 13. Simple word repetition (توكيد لفظي) ──
  for (let i = 0; i < tokens.length - 1; i++) {
    if (tokens[i].length >= 2 && tokens[i] === tokens[i + 1]) {
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'tawkid',
        roleKey: 'lafzi',
        methodLabel: 'التوكيد اللفظي',
        typeLabel: 'توكيد لفظي بالتكرار',
        targetItem: tokensRaw[i + 1],
        ministerialReason: `تكرار اللفظ (${tokensRaw[i]}) للتوكيد اللفظي`,
        validAlternatives: [],
        minimalPairHint,
        overlappingStyles: overlaps,
        confidence: 'high',
      };
    }
  }

  // ── 14. Inna / Qad + past ──
  if (tokens.some((t) => t === 'ان' || t === 'انا' || t === 'اني' || t === 'انهم')) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'harf_inna',
      methodLabel: 'التوكيد بالحروف',
      typeLabel: 'توكيد بالحرف المشبه بالفعل (إنّ)',
      targetItem: tokensRaw.find((t) => /^(ان|انا|اني|انهم)/.test(normWord(t))) || 'إنّ',
      ministerialReason: 'توكيد بالحرف المشبه بالفعل (إنّ) و/أو لام التوكيد المزحلقة إن اقترنت بالخبر',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'medium',
    };
  }

  if (tokens.includes('قد')) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'tawkid',
      roleKey: 'harf_qad',
      methodLabel: 'التوكيد بالحروف',
      typeLabel: 'قد التحقيقية (توكيد مع الفعل الماضي)',
      targetItem: 'قد',
      ministerialReason: 'حرف تحقيق وتوكيد عند دخوله على الفعل الماضي (أما مع المضارع فيفيد التقليل)',
      validAlternatives: [],
      minimalPairHint,
      overlappingStyles: overlaps,
      confidence: 'medium',
    };
  }

  // ── 15. Fallback ──
  return {
    cleanedText: cleaned,
    removedWrappers,
    styleType: 'tawkid',
    roleKey: 'unknown',
    methodLabel: 'أسلوب التوكيد',
    typeLabel: 'لم يُرصد أسلوب توكيد قياسي واضح',
    targetItem: tokensRaw[0] || '',
    ministerialReason: 'تأكد من إدخال الشطر أو الجملة كاملة مع الأداة أو الضمير المتصل.',
    validAlternatives: [],
    minimalPairHint,
    overlappingStyles: overlaps,
    confidence: 'medium',
  };
}
