import type { GrammarRole } from '../../types/arrab';
import { hasHemistichSeparator } from '../arabicNormalize';
import type { Animacy } from './lexiconTables';
import { analyzeMorphology, type MorphAnalysis } from './morphology';

export type EngineConfidence = 'high' | 'medium' | 'low';

export interface AnalyzedToken {
  morph: MorphAnalysis;
  role: GrammarRole;
  shortTag: string;
  examSummary: string;
  reasoning: string;
  elidedOrImplied?: string;
  isVerb: boolean;
  isRecognized: boolean;
  inferredByPattern: boolean;
  contextMeaning?: string;
  wordClassOverride?: 'noun' | 'verb' | 'particle' | 'proper_noun';
  extraNote?: string;
}

export interface SyntaxAnalysisResult {
  tokens: AnalyzedToken[];
  sentenceType: 'verbal' | 'nominal' | 'fragment';
  sentenceNote: string;
  confidence: EngineConfidence;
  ambiguities: string[];
  inferredWords: string[];
  unknownCount: number;
}

export function getNominativeSign(m: MorphAnalysis): { sign: string; shortNote: string } {
  if (m.nounSubtype === 'five_nouns') {
    return { sign: 'الواو لأنه من الأسماء الخمسة', shortNote: '' };
  }
  if (m.numberCategory === 'dual') {
    return { sign: 'الألف لأنه مثنى', shortNote: '' };
  }
  if (m.numberCategory === 'sound_masc_plural') {
    return { sign: 'الواو لأنه جمع مذكر سالم', shortNote: '' };
  }
  if (m.nounSubtype === 'maqsur') {
    return { sign: 'الضمة المقدّرة على الألف منع من ظهوره التعذّر (اسم مقصور)', shortNote: '' };
  }
  if (m.nounSubtype === 'manqus') {
    return { sign: 'الضمة المقدّرة على الياء للثقل (اسم منقوص)', shortNote: '' };
  }
  if (m.isDiptote && !m.hasDefiniteAl) {
    return { sign: 'الضمة الظاهرة', shortNote: ' (ممنوع من الصرف فلا يُنوَّن)' };
  }
  return { sign: 'الضمة الظاهرة', shortNote: '' };
}

export function getAccusativeSign(m: MorphAnalysis): { sign: string; shortNote: string } {
  if (m.nounSubtype === 'five_nouns') {
    return { sign: 'الألف لأنه من الأسماء الخمسة', shortNote: '' };
  }
  if (m.numberCategory === 'dual') {
    return { sign: 'الياء لأنه مثنى', shortNote: '' };
  }
  if (m.numberCategory === 'sound_masc_plural') {
    return { sign: 'الياء لأنه جمع مذكر سالم', shortNote: '' };
  }
  if (m.numberCategory === 'sound_fem_plural') {
    return { sign: 'الكسرة نيابةً عن الفتحة لأنه جمع مؤنث سالم', shortNote: '' };
  }
  if (m.nounSubtype === 'maqsur') {
    return { sign: 'الفتحة المقدّرة على الألف منع من ظهوره التعذّر (اسم مقصور)', shortNote: '' };
  }
  if (m.nounSubtype === 'manqus') {
    return { sign: 'الفتحة الظاهرة (تظهر الفتحة لخفّتها على الياء في الاسم المنقوص)', shortNote: '' };
  }
  if (m.isDiptote && !m.hasDefiniteAl) {
    return { sign: 'الفتحة الظاهرة', shortNote: ' (ممنوع من الصرف فلا يُنوَّن)' };
  }
  return { sign: 'الفتحة الظاهرة', shortNote: '' };
}

export function getGenitiveSign(
  m: MorphAnalysis,
  isMudaf = false
): { sign: string; shortNote: string } {
  if (m.nounSubtype === 'five_nouns') {
    return { sign: 'الياء لأنه من الأسماء الخمسة', shortNote: '' };
  }
  if (m.numberCategory === 'dual') {
    return { sign: 'الياء لأنه مثنى', shortNote: '' };
  }
  if (m.numberCategory === 'sound_masc_plural') {
    return { sign: 'الياء لأنه جمع مذكر سالم', shortNote: '' };
  }
  if (m.nounSubtype === 'maqsur') {
    return { sign: 'الكسرة المقدّرة على الألف منع من ظهوره التعذّر (اسم مقصور)', shortNote: '' };
  }
  if (m.nounSubtype === 'manqus') {
    return { sign: 'الكسرة المقدّرة على الياء للثقل (اسم منقوص)', shortNote: '' };
  }
  if (m.isDiptote && !m.hasDefiniteAl && !isMudaf) {
    return { sign: 'الفتحة نيابةً عن الكسرة لأنه ممنوع من الصرف', shortNote: '' };
  }
  return { sign: 'الكسرة الظاهرة', shortNote: '' };
}

function getAnimacy(m: MorphAnalysis): Animacy | undefined {
  return m.lexicon?.animacy || m.inferredAnimacy;
}

function isHumanOrAnimal(m: MorphAnalysis): boolean {
  const a = getAnimacy(m);
  return a === 'human' || a === 'animal';
}

function isInanimateLike(m: MorphAnalysis): boolean {
  const a = getAnimacy(m);
  return a === 'inanimate' || a === 'abstract' || a === 'place';
}

function isDefinite(m: MorphAnalysis): boolean {
  if (m.hasDefiniteAl) return true;
  if (m.lexicon?.wordClass === 'proper_noun') return true;
  if (m.closedClass?.category === 'pronoun') return true;
  if (m.closedClass?.category === 'demonstrative') return true;
  if (m.closedClass?.category === 'relative') return true;
  if (m.nounSubtype === 'five_nouns') return true;
  if (m.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj')) return true;
  return false;
}

function isBareNounLike(m: MorphAnalysis): boolean {
  if (m.closedClass) return false;
  if (m.hasPrepositionPrefix) return false;
  if (m.isInferredPresentVerb) return false;
  if (m.lexicon?.wordClass === 'verb') return false;
  if (m.inferredWordClass === 'verb') return false;
  return true;
}

function isVerbToken(m: MorphAnalysis, idx: number, prev?: MorphAnalysis): boolean {
  if (m.closedClass) return false;
  if (m.hasDefiniteAl || m.hasPrepositionPrefix) return false;
  if (m.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj' && m.lexicon?.wordClass === 'noun')) {
    return false;
  }
  if (m.isInferredPresentVerb || m.lexicon?.wordClass === 'verb' || m.inferredWordClass === 'verb') {
    return true;
  }
  if (m.lexicon?.verbEntry) {
    if (prev?.closedClass?.category === 'preposition') return false;
    if (prev?.closedClass?.category === 'demonstrative') return false;
    if (prev?.closedClass?.category === 'inna_sister') return false;
    if (prev?.closedClass?.category === 'kana_sister') return false;
    if (idx === 0) return true;
    if (
      prev?.closedClass &&
      ['conjunction', 'subjunctive', 'jussive', 'negation'].includes(prev.closedClass.category)
    ) {
      return true;
    }
  }
  return false;
}

function describeEncliticExtra(m: MorphAnalysis, kind: 'noun' | 'verb'): string {
  const pronoun = m.enclitics.find((e) => e.role === 'pronoun_possessive_or_obj');
  if (!pronoun) return '';
  if (kind === 'verb') {
    return `؛ والضمير المتصل «${pronoun.text}» مبني في محل نصب مفعول به`;
  }
  return `؛ والضمير المتصل «${pronoun.text}» مبني في محل جر مضاف إليه`;
}

function describeVerb(
  m: MorphAnalysis,
  prev: MorphAnalysis | undefined,
  nextMorph: MorphAnalysis | undefined
): {
  shortTag: string;
  examSummary: string;
  reasoning: string;
  elidedOrImplied?: string;
} {
  const hasObjPronoun = m.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj');
  const hasSubjPronoun = m.enclitics.some((e) => e.role === 'subject_pronoun');
  const hasFemTa = m.hasFeminineTa;
  const isSubj = prev?.closedClass?.category === 'subjunctive';
  const isJuss =
    prev?.closedClass?.category === 'jussive' ||
    (prev?.normalized === 'لا' && m.isInferredPresentVerb && m.weakVerbType === 'jussive_apocopated');

  if (m.isInferredPresentVerb) {
    let shortTag = 'فعل مضارع';
    let moodSummary = '';
    let reasoning = '';

    if (m.isFiveVerbs) {
      if (isSubj) {
        shortTag = 'فعل مضارع منصوب';
        moodSummary = 'فعل مضارع منصوب وعلامة نصبه حذف النون لأنه من الأفعال الخمسة، والضمير المتصل في محل رفع فاعل';
        reasoning = 'الأفعال الخمسة تُنصب بحذف النون إذا سبقتها أداة نصب.';
      } else if (isJuss) {
        shortTag = 'فعل مضارع مجزوم';
        moodSummary = 'فعل مضارع مجزوم وعلامة جزمه حذف النون لأنه من الأفعال الخمسة، والضمير المتصل في محل رفع فاعل';
        reasoning = 'الأفعال الخمسة تُجزم بحذف النون إذا سبقتها أداة جزم.';
      } else {
        moodSummary = 'فعل مضارع مرفوع وعلامة رفعه ثبوت النون لأنه من الأفعال الخمسة، والضمير المتصل في محل رفع فاعل';
        reasoning = 'تجرّد من الناصب والجازم فرفع بثبوت النون.';
      }
    } else if (isSubj) {
      shortTag = 'فعل مضارع منصوب';
      if (m.weakVerbType === 'present_alif') {
        moodSummary = 'فعل مضارع منصوب وعلامة نصبه الفتحة المقدّرة على الألف منع من ظهوره التعذّر';
        reasoning = `سُبق الفعل بأداة نصب «${prev?.rawSurface || ''}»، وهو معتل الآخر بالألف فتُقدّر الفتحة للتعذّر.`;
      } else {
        moodSummary = 'فعل مضارع منصوب وعلامة نصبه الفتحة الظاهرة';
        reasoning = `سُبق الفعل المضارع بأداة نصب «${prev?.rawSurface || ''}».`;
      }
    } else if (isJuss) {
      shortTag = 'فعل مضارع مجزوم';
      if (m.weakVerbType === 'jussive_apocopated' || m.weakVerbType === 'present_alif' || m.weakVerbType === 'present_waw_ya') {
        moodSummary = 'فعل مضارع مجزوم وعلامة جزمه حذف حرف العلة لأنه معتل الآخر';
        reasoning = `سُبق الفعل بأداة جزم «${prev?.rawSurface || ''}»، فحُذف حرف العلة الأخير علامةً للجزم.`;
      } else {
        moodSummary = 'فعل مضارع مجزوم وعلامة جزمه السكون الظاهر';
        reasoning = `سُبق الفعل المضارع بأداة جزم «${prev?.rawSurface || ''}».`;
      }
    } else {
      if (m.weakVerbType === 'present_alif') {
        moodSummary = 'فعل مضارع مرفوع وعلامة رفعه الضمة المقدّرة على الألف منع من ظهوره التعذّر';
        reasoning = 'تجرّد من الناصب والجازم، ومعتل الآخر بالألف فتُقدّر الضمة للتعذّر.';
      } else if (m.weakVerbType === 'present_waw_ya') {
        moodSummary = 'فعل مضارع مرفوع وعلامة رفعه الضمة المقدّرة للثقل';
        reasoning = 'تجرّد من الناصب والجازم، ومعتل الآخر بالواو أو الياء فتُقدّر الضمة للثقل.';
      } else {
        moodSummary = 'فعل مضارع مرفوع وعلامة رفعه الضمة الظاهرة';
        reasoning = 'تجرّد الفعل المضارع من الناصب والجازم.';
      }
    }

    const nextLooksLikeSubject = nextMorph && isBareNounLike(nextMorph);
    const implied =
      !hasSubjPronoun && !m.isFiveVerbs && !nextLooksLikeSubject
        ? 'والفاعل ضمير مستتر تقديره هو/هي بحسب السياق.'
        : undefined;

    return {
      shortTag,
      examSummary: `${moodSummary}${describeEncliticExtra(m, 'verb')}.`,
      reasoning,
      elidedOrImplied: implied,
    };
  }

  // Past verb
  let buildRule = 'فعل ماضٍ مبني على الفتح الظاهر';
  let reasoning = 'الفعل الماضي مبني دائماً، والأصل بناؤه على الفتح.';

  if (m.weakVerbType === 'past_alif_ta') {
    buildRule = 'فعل ماضٍ مبني على الفتح المقدّر على الألف المحذوفة منع من ظهوره التعذّر، والتاء للتأنيث الساكنة لا محل لها من الإعراب';
    reasoning = 'حُذفت الألف الأصلية لالتقاء الساكنين مع تاء التأنيث الساكنة، فبُني الفعل على الفتح المقدّر.';
  } else if (m.weakVerbType === 'past_alif') {
    buildRule = 'فعل ماضٍ مبني على الفتح المقدّر على الألف منع من ظهوره التعذّر';
    reasoning = 'فعل ماضٍ معتل الآخر بالألف (مقصورة أو ممدودة) فيتّعذر ظهور الفتحة على آخره.';
  } else if (hasSubjPronoun) {
    const subjEnc = m.enclitics.find((e) => e.role === 'subject_pronoun');
    if (subjEnc?.normalized === 'وا') {
      buildRule = 'فعل ماضٍ مبني على الضم لاتصاله بواو الجماعة، والواو ضمير متصل في محل رفع فاعل';
      reasoning = 'يُبنى الماضي على الضم إذا اتصلت به واو الجماعة.';
    } else {
      buildRule = `فعل ماضٍ مبني على السكون لاتصاله بتاء الفاعل (${subjEnc?.text || 'تُ'})، والتاء ضمير متصل في محل رفع فاعل`;
      reasoning = 'يُبنى الماضي على السكون عند اتصاله بضمير رفع متحرك (تاء الفاعل).';
    }
  } else if (hasFemTa) {
    buildRule = 'فعل ماضٍ مبني على الفتح الظاهر، والتاء للتأنيث الساكنة لا محل لها من الإعراب';
    reasoning = 'اتصلت بالفعل تاء التأنيث الساكنة للدلالة على أن الفاعل مؤنث.';
  }

  const nextLooksLikeSubject = nextMorph && isBareNounLike(nextMorph);
  const implied =
    !hasSubjPronoun && !nextLooksLikeSubject
      ? 'والفاعل ضمير مستتر تقديره هو/هي بحسب السياق.'
      : undefined;

  return {
    shortTag: 'فعل ماضٍ',
    examSummary: `${buildRule}${describeEncliticExtra(m, 'verb')}.`,
    reasoning,
    elidedOrImplied: implied,
  };
}

function splitInputWords(rawText: string): string[] {
  return rawText
    .replace(/[.,،؛:؟!«»"'()[\]{}<>]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

/**
 * Pure local Phase 2 syntax rule engine.
 * Adds animacy-aware V-S-O / V-O-S ordering, كان/إنّ sisters, subjunctive/jussive
 * weak verbs, Five Nouns/Verbs, sound feminine plural accusative, and calibrated confidence.
 */
export function analyzeSentenceSyntax(rawText: string): SyntaxAnalysisResult {
  const rawWords = splitInputWords(rawText);
  const morphs = rawWords.map((w) => analyzeMorphology(w));
  const ambiguities: string[] = [];
  const inferredWords: string[] = [];

  if (hasHemistichSeparator(rawText)) {
    ambiguities.push('يبدو النص بيتاً شعرياً؛ يُفضّل عدم تطبيق قواعد النثر التلقائية عليه.');
  }

  let unrecognizableCount = 0;
  for (const m of morphs) {
    const isRecognized = Boolean(
      m.closedClass || m.lexicon || m.isDiptote || m.inferredByPattern
    );
    if (!isRecognized) {
      unrecognizableCount += 1;
    } else if (m.inferredByPattern) {
      inferredWords.push(m.rawSurface);
    }
  }
  const unrecognizableRatio = morphs.length > 0 ? unrecognizableCount / morphs.length : 1;

  // Detect compound ما زال / لا يزال as a single kana_sister clause opener
  const isCompoundMaZala =
    morphs.length >= 2 &&
    (morphs[0].normalized === 'ما' && morphs[1].normalized === 'زال') ||
    (morphs[0].normalized === 'لا' && morphs[1].normalized === 'يزال');

  const firstMorph = morphs[0];
  const firstIsVerb = Boolean(firstMorph) && isVerbToken(firstMorph, 0);
  const firstIsSubjJussNeg =
    firstMorph?.closedClass !== undefined &&
    ['subjunctive', 'jussive', 'negation'].includes(firstMorph.closedClass.category) &&
    !isCompoundMaZala;
  const secondIsVerb =
    morphs.length >= 2 && isVerbToken(morphs[1], 1, morphs[0]);

  const sentenceType: SyntaxAnalysisResult['sentenceType'] =
    firstIsVerb || (firstIsSubjJussNeg && secondIsVerb)
      ? 'verbal'
      : morphs.length >= 2
      ? 'nominal'
      : 'fragment';

  const tokens: AnalyzedToken[] = [];
  let seenVerb = false;
  let seenSubject = false;
  let seenObject = false;
  let seenMubtada = false;
  let seenKhabar = false;
  let inInnaClause = false;
  let inKanaClause = false;
  let lastPrepLabel: string | null = null;
  let usedHeuristic = false;
  let currentVerbTransitive = false;
  let hasDemonstrativeSubject = false;
  let swappedSubjectObjectPending: {
    objIndex: number;
    subjIndex: number;
  } | null = null;
  let sameAnimacyNoteAdded = false;

  for (let i = 0; i < morphs.length; i++) {
    const m = morphs[i];
    const prev = i > 0 ? morphs[i - 1] : undefined;
    const next = i + 1 < morphs.length ? morphs[i + 1] : undefined;
    const prevAnalyzed = i > 0 ? tokens[i - 1] : undefined;
    const isRecognized = Boolean(
      m.closedClass || m.lexicon || m.isDiptote || m.inferredByPattern
    );

    // Pre-computed swapped V-O-S slot (animacy-flipped!)
    if (swappedSubjectObjectPending && i === swappedSubjectObjectPending.subjIndex) {
      seenSubject = true;
      const { sign, shortNote } = getNominativeSign(m);
      tokens.push({
        morph: m,
        role: 'nominative',
        shortTag: 'فاعل مؤخّر مرفوع',
        examSummary: `فاعل مؤخّر مرفوع وعلامة رفعه ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
        reasoning: 'تأخّر الفاعل بعد المفعول به، وتوضّح المعنى بقرينة العاقل وغير العاقل.',
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
        extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
      });
      swappedSubjectObjectPending = null;
      continue;
    }

    // 1. Compound ما زال / لا يزال handling
    if (isCompoundMaZala && i === 0) {
      tokens.push({
        morph: m,
        role: 'verb_particle',
        shortTag: 'حرف نفي',
        examSummary: `حرف نفي مبني على السكون لا محل له من الإعراب (جزء من الناسخ «${m.rawSurface} ${next?.rawSurface || ''}»).`,
        reasoning: 'يسبق الفعل الناسخ ليفيد الاستمرار.',
        isVerb: false,
        isRecognized: true,
        inferredByPattern: false,
        contextMeaning: 'النفي المكمّل لمعنى الاستمرار.',
        wordClassOverride: 'particle',
      });
      continue;
    }
    if (isCompoundMaZala && i === 1) {
      inKanaClause = true;
      tokens.push({
        morph: m,
        role: 'verb_particle',
        shortTag: 'فعل ناسخ',
        examSummary: m.closedClass?.examSummary || 'فعل ماضٍ ناقص ناسخ مبني على الفتح.',
        reasoning: 'من أخوات كان: يرفع الاسم وينصب الخبر ويفيد الاستمرار.',
        isVerb: true,
        isRecognized: true,
        inferredByPattern: false,
        contextMeaning: 'الاستمرار والدوام.',
        wordClassOverride: 'verb',
      });
      continue;
    }

    // 2. Standalone closed-class word
    if (m.closedClass && !m.hasPrepositionPrefix) {
      const cc = m.closedClass;
      if (cc.category === 'preposition') {
        lastPrepLabel = m.rawSurface;
      } else if (cc.category === 'inna_sister') {
        inInnaClause = true;
        seenMubtada = false;
        seenKhabar = false;
      } else if (cc.category === 'kana_sister') {
        inKanaClause = true;
        seenMubtada = false;
        seenKhabar = false;
      }

      if (cc.category === 'demonstrative' && sentenceType === 'nominal' && !seenMubtada) {
        seenMubtada = true;
        hasDemonstrativeSubject = true;
        tokens.push({
          morph: m,
          role: 'indeclinable',
          shortTag: 'اسم إشارة (مبتدأ)',
          examSummary: `اسم إشارة مبني على ${cc.fixedBuildSign || 'السكون'} في محل رفع مبتدأ.`,
          reasoning: 'وقع اسم الإشارة في صدر الجملة الاسمية فجاء في محل رفع مبتدأ.',
          isVerb: false,
          isRecognized: true,
          inferredByPattern: false,
          contextMeaning: cc.meaning,
          wordClassOverride: 'noun',
        });
        continue;
      }

      if (cc.category === 'pronoun' && !seenMubtada && sentenceType === 'nominal') {
        seenMubtada = true;
        tokens.push({
          morph: m,
          role: 'indeclinable',
          shortTag: 'ضمير منفصل (مبتدأ)',
          examSummary: 'ضمير منفصل مبني في محل رفع مبتدأ.',
          reasoning: 'الضمائر المنفصلة للرفع تقع في صدر الجملة الاسمية مبتدأً.',
          isVerb: false,
          isRecognized: true,
          inferredByPattern: false,
          contextMeaning: cc.meaning,
          wordClassOverride: 'noun',
        });
        continue;
      }

      tokens.push({
        morph: m,
        role: cc.role,
        shortTag: cc.shortTag,
        examSummary: cc.examSummary,
        reasoning: cc.reasoning,
        isVerb: cc.wordClass === 'verb',
        isRecognized: true,
        inferredByPattern: false,
        contextMeaning: cc.meaning,
        wordClassOverride: cc.wordClass,
      });
      continue;
    }

    // 3. Proclitic preposition (بالمدرسة، للمدرسة، كالشمس)
    if (m.hasPrepositionPrefix) {
      const prepChar = m.proclitics.find((p) => p.role === 'preposition')?.normalized || 'ب';
      const prepName = prepChar === 'ب' ? 'الباء' : prepChar === 'ل' ? 'اللام' : 'الكاف';
      const { sign, shortNote } = getGenitiveSign(m);
      const attachment = seenVerb
        ? `شبه الجملة (${m.rawSurface}) متعلق بالفعل قبله.`
        : 'شبه الجملة في محل رفع خبر أو متعلق بالخبر.';
      tokens.push({
        morph: m,
        role: 'genitive',
        shortTag: 'جار ومجرور',
        examSummary: `${prepName} حرف جر مبني لا محل له، و«${m.stem}» اسم مجرور وعلامة جره ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
        reasoning: `اتصلت الكلمة بحرف الجر «${prepName}» فأُعرب الاسم بعدها مجروراً.`,
        elidedOrImplied: attachment,
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
        extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
      });
      lastPrepLabel = null;
      continue;
    }

    // 4. Noun after standalone preposition -> اسم مجرور
    if (lastPrepLabel) {
      const prepText = lastPrepLabel;
      const isMudaf = Boolean(next && !isDefinite(m) && isDefinite(next) && isBareNounLike(next));
      const { sign, shortNote } = getGenitiveSign(m, isMudaf);
      const attachment = seenVerb
        ? `شبه الجملة «${prepText} ${m.rawSurface}» متعلق بالفعل.`
        : 'شبه الجملة متعلق بالخبر.';
      tokens.push({
        morph: m,
        role: 'genitive',
        shortTag: 'اسم مجرور',
        examSummary: `اسم مجرور بـ «${prepText}» وعلامة جره ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
        reasoning: `سُبق بحرف الجر «${prepText}».`,
        elidedOrImplied: attachment,
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
        extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
      });
      lastPrepLabel = null;
      continue;
    }

    // 5. Verbs (past / present / inferred pattern / weak jussive / Five Verbs)
    if (isVerbToken(m, i, prev)) {
      seenVerb = true;
      currentVerbTransitive = m.lexicon?.verbEntry
        ? m.lexicon.verbEntry.transitive
        : m.lexicon?.transitivity
        ? m.lexicon.transitivity !== 'intransitive'
        : m.lexicon?.transitive ?? (m.inferredTransitivity === 'transitive');

      const desc = describeVerb(m, prev, next);
      tokens.push({
        morph: m,
        role: 'verb_particle',
        shortTag: desc.shortTag,
        examSummary: desc.examSummary,
        reasoning: desc.reasoning,
        elidedOrImplied: desc.elidedOrImplied,
        isVerb: true,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.verbEntry?.meaning || m.lexicon?.meaning,
        wordClassOverride: 'verb',
        extraNote: m.inferredPatternLabel ? `الوزن المستنتج: ${m.inferredPatternLabel}` : undefined,
      });

      if (m.enclitics.some((e) => e.role === 'subject_pronoun') || m.isFiveVerbs) {
        seenSubject = true;
      }
      if (m.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj')) {
        seenObject = true;
      }
      continue;
    }

    // 6. Coordination (العطف)
    if (prev?.closedClass?.category === 'conjunction' && prevAnalyzed && tokens.length >= 2) {
      const target = tokens[tokens.length - 2];
      usedHeuristic = true;
      if (target && !target.isVerb && target.role !== 'verb_particle') {
        const caseLabel =
          target.role === 'nominative'
            ? 'معطوف مرفوع'
            : target.role === 'accusative'
            ? 'معطوف منصوب'
            : target.role === 'genitive'
            ? 'معطوف مجرور'
            : 'معطوف';
        const signInfo =
          target.role === 'nominative'
            ? getNominativeSign(m)
            : target.role === 'accusative'
            ? getAccusativeSign(m)
            : getGenitiveSign(m);
        tokens.push({
          morph: m,
          role: target.role,
          shortTag: caseLabel,
          examSummary: `${caseLabel} وعلامة إعرابه ${signInfo.sign}${signInfo.shortNote}.`,
          reasoning: `عُطف بحرف العطف «${prev.rawSurface}» على ما قبله فيأخذ حكمه الإعرابي.`,
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }
    }

    // 7. Verbal sentence noun slots with Animacy-Aware V-S-O vs V-O-S!
    if (sentenceType === 'verbal' && seenVerb) {
      if (!seenSubject) {
        // Look ahead: if transitive verb + Noun1 + Noun2 both bare noun-like
        if (currentVerbTransitive && next && isBareNounLike(next) && !seenObject) {
          const n1Inanimate = isInanimateLike(m);
          const n2Human = isHumanOrAnimal(next);
          const n1Human = isHumanOrAnimal(m);
          const n2Inanimate = isInanimateLike(next);

          // Animacy flip: V + inanimate + human -> O-S! (e.g., أكل التفاح الولد)
          if (n1Inanimate && n2Human) {
            seenObject = true;
            swappedSubjectObjectPending = { objIndex: i, subjIndex: i + 1 };
            const { sign, shortNote } = getAccusativeSign(m);
            tokens.push({
              morph: m,
              role: 'accusative',
              shortTag: 'مفعول به مقدّم منصوب',
              examSummary: `مفعول به مقدّم منصوب وعلامة نصبه ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
              reasoning: 'تقدّم المفعول به على الفاعل، وتوضّح الإعراب بدلالة المعنى (الفاعل عاقل والمفعول به غير عاقل).',
              isVerb: false,
              isRecognized,
              inferredByPattern: m.inferredByPattern,
              contextMeaning: m.lexicon?.meaning,
              extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
            });
            continue;
          }

          // Clear V-S-O animacy (e.g., اشترى الولد التفاح)
          if (n1Human && n2Inanimate) {
            // Fall through cleanly as normal فاعل (high confidence!)
          } else if (
            !m.enclitics.some((e) => e.normalized === 'ون') &&
            m.nounSubtype !== 'five_nouns' &&
            !sameAnimacyNoteAdded &&
            !(m.hasDefiniteAl && next.hasDefiniteAl && next.lexicon?.isAdjective) &&
            m.numberCategory !== 'dual' &&
            next.numberCategory !== 'dual' &&
            !(m.numberCategory === 'sound_fem_plural' && next.numberCategory === 'sound_fem_plural')
          ) {
            // Both nouns share animacy (or unknown) without explicit case marker
            sameAnimacyNoteAdded = true;
            ambiguities.push('قد يُحتمَل التقديم والتأخير بين الفاعل والمفعول به لغياب التشكيل.');
          }
        }

        // Handle explicit accusative clue on first noun (e.g. كتابين / أبا)
        if (
          !seenObject &&
          currentVerbTransitive &&
          (m.fiveNounCase === 'accusative' || (m.numberCategory === 'dual' && m.enclitics.some((e) => e.normalized === 'ين'))) &&
          next &&
          isBareNounLike(next)
        ) {
          seenObject = true;
          swappedSubjectObjectPending = { objIndex: i, subjIndex: i + 1 };
          const { sign, shortNote } = getAccusativeSign(m);
          tokens.push({
            morph: m,
            role: 'accusative',
            shortTag: 'مفعول به مقدّم منصوب',
            examSummary: `مفعول به مقدّم منصوب وعلامة نصبه ${sign}${shortNote}.`,
            reasoning: 'دلّت علامة النصب الصريحة في آخر الاسم على أنه مفعول به مقدّم.',
            isVerb: false,
            isRecognized,
            inferredByPattern: m.inferredByPattern,
            contextMeaning: m.lexicon?.meaning,
          });
          continue;
        }

        seenSubject = true;
        const { sign, shortNote } = getNominativeSign(m);
        tokens.push({
          morph: m,
          role: 'nominative',
          shortTag: 'فاعل مرفوع',
          examSummary: `فاعل مرفوع وعلامة رفعه ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
          reasoning:
            m.isDiptote && !m.hasDefiniteAl
              ? `أسند الفعل إليه فهو الفاعل، و«${m.rawSurface}» ممنوع من الصرف (${m.diptoteReason || 'سبب صرفي'}) فلا يُنوَّن.`
              : 'دلّ على مَن قام بالفعل فهو فاعل مرفوع.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
          extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
        });
        continue;
      }

      // Definite/Indefinite matching adjective (نعت)
      if (
        m.lexicon?.isAdjective &&
        prevAnalyzed &&
        prev &&
        isDefinite(prev) === isDefinite(m) &&
        (prevAnalyzed.role === 'accusative' || prevAnalyzed.role === 'nominative')
      ) {
        usedHeuristic = true;
        const role = prevAnalyzed.role;
        const signInfo = role === 'nominative' ? getNominativeSign(m) : getAccusativeSign(m);
        tokens.push({
          morph: m,
          role,
          shortTag: role === 'nominative' ? 'نعت مرفوع' : 'نعت منصوب',
          examSummary: `${role === 'nominative' ? 'نعت مرفوع' : 'نعت منصوب'} وعلامة ${role === 'nominative' ? 'رفعه' : 'نصبه'} ${signInfo.sign}${signInfo.shortNote}.`,
          reasoning: 'طابق الاسم قبله في التعريف أو التنكير فوصفه وتبعه في الإعراب.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }

      if (!seenObject && (currentVerbTransitive || m.looksAccusativeTanweenAlif || m.enclitics.some((e) => e.normalized === 'ين'))) {
        seenObject = true;
        const { sign, shortNote } = getAccusativeSign(m);
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: 'مفعول به منصوب',
          examSummary: `مفعول به منصوب وعلامة نصبه ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
          reasoning: 'وقع عليه فعل الفاعل بعد فعل متعدٍ.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
          extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
        });
        continue;
      }

      // Indefinite + Definite مضاف إليه
      if (prev && !isDefinite(prev) && isDefinite(m) && isBareNounLike(prev)) {
        usedHeuristic = true;
        const { sign, shortNote } = getGenitiveSign(m);
        tokens.push({
          morph: m,
          role: 'genitive',
          shortTag: 'مضاف إليه مجرور',
          examSummary: `مضاف إليه مجرور وعلامة جره ${sign}${shortNote}.`,
          reasoning: 'جاء اسماً معرفاً بعد اسم نكرة في موضع إضافة.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }

      usedHeuristic = true;
      const { sign, shortNote } = getAccusativeSign(m);
      tokens.push({
        morph: m,
        role: 'accusative',
        shortTag: 'مفعول به منصوب',
        examSummary: `مفعول به (أو متمم) منصوب وعلامة نصبه ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
        reasoning: 'موضع تقديري في الجملة الفعلية يُنصح بالتحقّق منه.',
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
      });
      continue;
    }

    // 8. Nominal sentence (إنّ / كان / مبتدأ - خبر)
    if (inInnaClause) {
      if (!seenMubtada) {
        seenMubtada = true;
        const { sign, shortNote } = getAccusativeSign(m);
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: 'اسم إنّ منصوب',
          examSummary: `اسم الحرف الناسخ منصوب وعلامة نصبه ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
          reasoning: 'دخلت عليه إنّ أو إحدى أخواتها فتنصب اسمها.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }
      if (!seenKhabar) {
        seenKhabar = true;
        const { sign, shortNote } = getNominativeSign(m);
        tokens.push({
          morph: m,
          role: 'nominative',
          shortTag: 'خبر إنّ مرفوع',
          examSummary: `خبر الحرف الناسخ مرفوع وعلامة رفعه ${sign}${shortNote}.`,
          reasoning: 'أتمّ معنى جملة الحرف الناسخ.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }
    }

    if (inKanaClause) {
      if (!seenMubtada) {
        seenMubtada = true;
        const { sign, shortNote } = getNominativeSign(m);
        tokens.push({
          morph: m,
          role: 'nominative',
          shortTag: 'اسم كان مرفوع',
          examSummary: `اسم الفعل الناسخ مرفوع وعلامة رفعه ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
          reasoning: 'دخل عليه فعل ناسخ من أخوات كان فيرفع اسمه.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }
      if (!seenKhabar) {
        seenKhabar = true;
        const { sign, shortNote } = getAccusativeSign(m);
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: 'خبر كان منصوب',
          examSummary: `خبر الفعل الناسخ منصوب وعلامة نصبه ${sign}${shortNote}.`,
          reasoning: 'أتمّ معنى جملة الفعل الناسخ فينصب خبره.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }
    }

    if (!seenMubtada) {
      seenMubtada = true;
      const { sign, shortNote } = getNominativeSign(m);
      tokens.push({
        morph: m,
        role: 'nominative',
        shortTag: 'مبتدأ مرفوع',
        examSummary: `مبتدأ مرفوع وعلامة رفعه ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
        reasoning: 'اسم افتُتحت به الجملة الاسمية ليُخبر عنه.',
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
        extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
      });
      continue;
    }

    if (!seenKhabar) {
      // Check indefinite + definite مضاف إليه before treating as khabar
      if (prev && !isDefinite(prev) && isDefinite(m) && isBareNounLike(prev) && next) {
        usedHeuristic = true;
        const { sign, shortNote } = getGenitiveSign(m);
        tokens.push({
          morph: m,
          role: 'genitive',
          shortTag: 'مضاف إليه مجرور',
          examSummary: `مضاف إليه مجرور وعلامة جره ${sign}${shortNote}.`,
          reasoning: 'جاء اسماً معرفاً بعد اسم نكرة في موضع إضافة.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }

      seenKhabar = true;
      const { sign, shortNote } = getNominativeSign(m);
      tokens.push({
        morph: m,
        role: 'nominative',
        shortTag: 'خبر مرفوع',
        examSummary: `خبر مرفوع وعلامة رفعه ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
        reasoning: hasDemonstrativeSubject
          ? 'جاء اسماً نكرة بعد اسم الإشارة فأتمّ المعنى بوصفه خبراً مرفوعاً.'
          : 'أتمّ معنى المبتدأ في الجملة الاسمية.',
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
        extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
      });
      continue;
    }

    // Matching adjective (نعت)
    if (m.lexicon?.isAdjective && prev && isDefinite(prev) === isDefinite(m) && prevAnalyzed) {
      const role =
        prevAnalyzed.role === 'nominative' ||
        prevAnalyzed.role === 'accusative' ||
        prevAnalyzed.role === 'genitive'
          ? prevAnalyzed.role
          : 'nominative';
      const signInfo =
        role === 'nominative'
          ? getNominativeSign(m)
          : role === 'accusative'
          ? getAccusativeSign(m)
          : getGenitiveSign(m);
      tokens.push({
        morph: m,
        role,
        shortTag:
          role === 'nominative' ? 'نعت مرفوع' : role === 'accusative' ? 'نعت منصوب' : 'نعت مجرور',
        examSummary: `${role === 'nominative' ? 'نعت مرفوع' : role === 'accusative' ? 'نعت منصوب' : 'نعت مجرور'} وعلامة إعرابه ${signInfo.sign}${signInfo.shortNote}.`,
        reasoning: 'صفة طابقت المنعوت قبلها في التعريف/التنكير وأخذت إعرابه.',
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
      });
      continue;
    }

    // Indefinite + Definite مضاف إليه
    if (prev && !isDefinite(prev) && isDefinite(m) && isBareNounLike(prev)) {
      usedHeuristic = true;
      const { sign, shortNote } = getGenitiveSign(m);
      tokens.push({
        morph: m,
        role: 'genitive',
        shortTag: 'مضاف إليه مجرور',
        examSummary: `مضاف إليه مجرور وعلامة جره ${sign}${shortNote}.`,
        reasoning: 'جاء اسماً معرفاً بعد اسم نكرة في موضع إضافة.',
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
      });
      continue;
    }

    usedHeuristic = true;
    const { sign, shortNote } = getNominativeSign(m);
    tokens.push({
      morph: m,
      role: 'nominative',
      shortTag: 'اسم في الجملة',
      examSummary: `يُحتمل أن يكون تابعاً أو خبراً ثانياً وعلامة رفعه ${sign}${shortNote}.`,
      reasoning: 'تحليل تقديري؛ يُنصح بمراجعة السياق.',
      isVerb: false,
      isRecognized,
      inferredByPattern: m.inferredByPattern,
      contextMeaning: m.lexicon?.meaning,
    });
  }

  // Calibrated Phase 2 Confidence Guard
  if (morphs.length === 0) {
    ambiguities.push('لا توجد كلمات قابلة للتحليل.');
  }
  if (unrecognizableRatio > 0.5) {
    ambiguities.push(
      `نسبة الكلمات غير المعروفة صرفياً أو معجمياً مرتفعة (${unrecognizableCount} من ${morphs.length}).`
    );
  }

  let confidence: EngineConfidence = 'high';
  if (hasHemistichSeparator(rawText) || morphs.length === 0 || unrecognizableRatio > 0.5) {
    confidence = 'low';
  } else if (
    unrecognizableCount > 0 ||
    inferredWords.length > 0 ||
    usedHeuristic ||
    sameAnimacyNoteAdded
  ) {
    confidence = 'medium';
  }

  const sentenceNote =
    sentenceType === 'verbal'
      ? 'جملة فعلية ابتدائية لا محل لها من الإعراب.'
      : sentenceType === 'nominal'
      ? 'جملة اسمية ابتدائية لا محل لها من الإعراب.'
      : 'تركيب جزئي يحتاج إلى سياق جملة مكتملة.';

  return {
    tokens,
    sentenceType,
    sentenceNote,
    confidence,
    ambiguities,
    inferredWords,
    unknownCount: unrecognizableCount,
  };
}
