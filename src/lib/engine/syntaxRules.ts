import type { AlternativeAnalysis, DependencyLink, GrammarRole } from '../../types/arrab';
import { hasHemistichSeparator, normalizeRoot } from '../arabicNormalize';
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
  alternatives?: AlternativeAnalysis[];
}

export interface ParsedClause {
  segment: string;
  iRab: string;
  hasPlace: boolean;
}

export interface SyntaxAnalysisResult {
  tokens: AnalyzedToken[];
  clauses: ParsedClause[];
  sentenceType: 'verbal' | 'nominal' | 'fragment';
  sentenceNote: string;
  confidence: EngineConfidence;
  ambiguities: string[];
  inferredWords: string[];
  unknownCount: number;
  score?: number;
  alternateAnalysis?: AlternativeAnalysis;
  dependencies?: DependencyLink[];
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

function isFeminineToken(m: MorphAnalysis): boolean {
  if (m.genderHint === 'f') return true;
  if (m.isNonHumanPlural) return true;
  if (m.rawSurface.endsWith('ة')) return true;
  if (m.numberCategory === 'sound_fem_plural') return true;
  if (m.normalized.endsWith('اء') && m.lexicon?.gender !== 'm') return true;
  return false;
}

function getEffectiveGender(m: MorphAnalysis): 'm' | 'f' | undefined {
  if (m.isNonHumanPlural) return 'f';
  if (m.genderHint) return m.genderHint;
  if (m.rawSurface.endsWith('ة') || m.numberCategory === 'sound_fem_plural') return 'f';
  if (m.lexicon?.gender) return m.lexicon.gender;
  return undefined;
}

function agreesInGender(noun: MorphAnalysis, adj: MorphAnalysis): boolean {
  const ng = getEffectiveGender(noun);
  const ag = getEffectiveGender(adj);
  if (!ng || !ag) return true;
  return ng === ag;
}

function isDefinite(m: MorphAnalysis): boolean {
  if (m.hasDefiniteAl) return true;
  if (m.isDefiniteByIdafa) return true;
  if (m.lexicon?.wordClass === 'proper_noun') return true;
  if (m.closedClass?.category === 'pronoun') return true;
  if (m.closedClass?.category === 'demonstrative') return true;
  if (m.closedClass?.category === 'relative') return true;
  if (m.nounSubtype === 'five_nouns') return true;
  if (
    m.lexicon?.wordClass !== 'verb' &&
    !m.isInferredPresentVerb &&
    m.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj')
  ) {
    return true;
  }
  return false;
}

function isBareNounLike(m: MorphAnalysis): boolean {
  if (m.closedClass) return false;
  if (m.hasPrepositionPrefix) return false;
  if (m.isInferredPresentVerb) return false;
  if (m.isImperativeVerb) return false;
  if (m.lexicon?.wordClass === 'verb') return false;
  if (m.inferredWordClass === 'verb') return false;
  return true;
}

function isPositivelyNominal(m: MorphAnalysis): boolean {
  if (m.closedClass) {
    return ['pronoun', 'demonstrative', 'relative', 'interrogative', 'adverb'].includes(
      m.closedClass.category
    );
  }
  if (m.hasPrepositionPrefix || m.hasDefiniteAl || m.isDefiniteByIdafa) return true;
  if (m.nounSubtype === 'five_nouns' || m.isDiptote) return true;
  if (m.lexicon && (m.lexicon.wordClass === 'noun' || m.lexicon.wordClass === 'proper_noun')) {
    return true;
  }
  if (m.inferredByPattern && m.inferredWordClass === 'noun') return true;
  return false;
}

function isVerbToken(m: MorphAnalysis, idx: number, prev?: MorphAnalysis): boolean {
  if (m.closedClass) return false;
  if (m.hasDefiniteAl || m.hasPrepositionPrefix) return false;
  if (m.isImperativeVerb) return true;
  if (m.isDefiniteByIdafa) return false;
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
      ['conjunction', 'subjunctive', 'jussive', 'negation', 'interrogative', 'vocative'].includes(
        prev.closedClass.category
      )
    ) {
      return true;
    }
  }
  return false;
}

function isDualRelative(m: MorphAnalysis): boolean {
  return ['اللذان', 'اللذين', 'اللتان', 'اللتين'].includes(m.normalized);
}

function describeEncliticExtra(m: MorphAnalysis, kind: 'noun' | 'verb'): string {
  const hasWiqaya = m.enclitics.some((e) => e.role === 'prevention_nun');
  const subject = m.enclitics.find((e) => e.role === 'subject_pronoun');
  const pronoun = m.enclitics.find((e) => e.role === 'pronoun_possessive_or_obj');
  const parts: string[] = [];

  if (kind === 'verb') {
    if (subject) {
      if (subject.normalized === 'ت') {
        const buildSign =
          subject.text === 'تَ' ? 'الفتح' : subject.text === 'تِ' ? 'الكسر' : 'الضم';
        parts.push(`؛ وتاء الفاعل (${subject.text}) ضمير متصل مبني على ${buildSign} في محل رفع فاعل`);
      } else if (subject.normalized === 'وا') {
        parts.push('؛ وواو الجماعة ضمير متصل مبني على السكون في محل رفع فاعل');
      } else if (subject.normalized === 'نا') {
        parts.push('؛ و«نا» الفاعلين ضمير متصل مبني على السكون في محل رفع فاعل');
      } else {
        parts.push(`؛ و${subject.label}`);
      }
    }
    if (pronoun) {
      if (hasWiqaya) {
        parts.push(
          '؛ والنون للوقاية حرف مبني على الكسر لا محل له من الإعراب، والياء ضمير متصل مبني على السكون في محل نصب مفعول به'
        );
      } else {
        const buildSign = pronoun.text === 'كِ' ? 'على الكسر ' : '';
        parts.push(`؛ والضمير المتصل «${pronoun.text}» مبني ${buildSign}في محل نصب مفعول به`);
      }
    }
    return parts.join('');
  }

  if (!pronoun) return '';
  const buildSign = pronoun.text === 'كِ' ? 'على الكسر ' : '';
  return `؛ وهو مضاف (معرّف بالإضافة)، والضمير المتصل «${pronoun.text}» مبني ${buildSign}في محل جر مضاف إليه`;
}

function resolveImpliedPronoun(
  m: MorphAnalysis,
  hasFeminineSubjectHint: boolean,
  hasSecondPersonHint = false
): { label: string; obligation: 'وجوباً' | 'جوازاً' | '' } {
  if (m.isImperativeVerb) return { label: '«أنتَ»', obligation: 'وجوباً' };
  const prefix = m.inferredPresentPrefix || (m.isInferredPresentVerb ? m.stem[0] : undefined);
  if (m.hasFeminineTa || m.weakVerbType === 'past_alif_ta') {
    return { label: '«هي»', obligation: 'جوازاً' };
  }
  if (prefix === 'أ' || prefix === 'ا') return { label: '«أنا»', obligation: 'وجوباً' };
  if (prefix === 'ن') return { label: '«نحن»', obligation: 'وجوباً' };
  if (prefix === 'ت') {
    if (hasFeminineSubjectHint) return { label: '«هي»', obligation: 'جوازاً' };
    if (hasSecondPersonHint) return { label: '«أنتَ»', obligation: 'وجوباً' };
    return { label: '«أنتَ» أو «هي» بحسب المخاطب أو العائد', obligation: '' };
  }
  if (prefix === 'ي') return { label: '«هو»', obligation: 'جوازاً' };
  return hasFeminineSubjectHint
    ? { label: '«هي»', obligation: 'جوازاً' }
    : { label: '«هو»', obligation: 'جوازاً' };
}

function formatImpliedSentence(
  m: MorphAnalysis,
  hasFeminineSubjectHint: boolean,
  hasSecondPersonHint = false
): string {
  const { label, obligation } = resolveImpliedPronoun(m, hasFeminineSubjectHint, hasSecondPersonHint);
  return obligation
    ? `والفاعل ضمير مستتر ${obligation} تقديره ${label}.`
    : `والفاعل ضمير مستتر تقديره ${label}.`;
}

type VerbMood = 'indicative' | 'subjunctive' | 'jussive';

function describeVerb(
  m: MorphAnalysis,
  prev: MorphAnalysis | undefined,
  nextMorph: MorphAnalysis | undefined,
  opts: {
    hasFeminineSubjectHint: boolean;
    hasSecondPersonHint?: boolean;
    treatTaAsFeminine?: boolean;
    treatTaAsSubject?: boolean;
    inheritedMood?: VerbMood;
  }
): {
  shortTag: string;
  examSummary: string;
  reasoning: string;
  elidedOrImplied?: string;
  mood: VerbMood;
  isPassive: boolean;
} {
  const hasSubjPronoun = m.enclitics.some((e) => e.role === 'subject_pronoun') || Boolean(opts.treatTaAsSubject);
  const hasFemTa = Boolean(opts.treatTaAsFeminine) && !opts.treatTaAsSubject;
  const isSubj = prev?.closedClass?.category === 'subjunctive' || opts.inheritedMood === 'subjunctive';
  const isJuss =
    prev?.closedClass?.category === 'jussive' ||
    (prev?.normalized === 'لا' && m.isInferredPresentVerb && m.weakVerbType === 'jussive_apocopated') ||
    opts.inheritedMood === 'jussive';

  // Imperative verb (singular vs attached to ياء المخاطبة e.g. فَحَيِّينِي)
  if (m.isImperativeVerb) {
    const hasFemAddress = m.enclitics.some((e) => e.role === 'subject_pronoun' && e.normalized === 'ي');
    if (hasFemAddress) {
      return {
        shortTag: 'فعل أمر',
        examSummary: `فعل أمر مبني على حذف النون لاتصاله بياء المخاطبة${describeEncliticExtra(m, 'verb')}.`,
        reasoning: 'فعل الأمر المتصل بياء المخاطبة يُبنى على حذف النون، وتُعرب ياء المخاطبة فاعلاً.',
        mood: 'indicative',
        isPassive: false,
      };
    }
    return {
      shortTag: 'فعل أمر',
      examSummary: `فعل أمر مبني على السكون الظاهر${describeEncliticExtra(m, 'verb')}.`,
      reasoning: 'فعل الأمر الصحيح الآخر المفرد يُبنى على السكون.',
      elidedOrImplied: formatImpliedSentence(m, false, true),
      mood: 'indicative',
      isPassive: false,
    };
  }

  if (m.isInferredPresentVerb) {
    let shortTag = 'فعل مضارع';
    let moodSummary = '';
    let reasoning = '';
    let mood: VerbMood = 'indicative';

    if (m.isFiveVerbs) {
      const fivePronounClause = hasSubjPronoun ? '' : '، والضمير المتصل في محل رفع فاعل';
      if (isSubj) {
        mood = 'subjunctive';
        shortTag = 'فعل مضارع منصوب';
        moodSummary = `فعل مضارع منصوب وعلامة نصبه حذف النون لأنه من الأفعال الخمسة${fivePronounClause}`;
        reasoning = 'الأفعال الخمسة تُنصب بحذف النون إذا سبقتها أداة نصب.';
      } else if (isJuss) {
        mood = 'jussive';
        shortTag = 'فعل مضارع مجزوم';
        moodSummary = `فعل مضارع مجزوم وعلامة جزمه حذف النون لأنه من الأفعال الخمسة${fivePronounClause}`;
        reasoning = 'الأفعال الخمسة تُجزم بحذف النون إذا سبقتها أداة جزم.';
      } else {
        moodSummary = `فعل مضارع مرفوع وعلامة رفعه ثبوت النون لأنه من الأفعال الخمسة${fivePronounClause}`;
        reasoning = 'تجرّد من الناصب والجازم فرفع بثبوت النون.';
      }
    } else if (isSubj) {
      mood = 'subjunctive';
      shortTag = 'فعل مضارع منصوب';
      if (m.weakVerbType === 'present_alif') {
        moodSummary = 'فعل مضارع منصوب وعلامة نصبه الفتحة المقدّرة على الألف منع من ظهوره التعذّر';
        reasoning = `نُصب الفعل المضارع، وهو معتل الآخر بالألف فتُقدّر الفتحة للتعذّر.`;
      } else {
        moodSummary = 'فعل مضارع منصوب وعلامة نصبه الفتحة الظاهرة';
        reasoning = opts.inheritedMood
          ? 'عُطف الفعل المضارع على مضارع منصوب فتبعه في النصب.'
          : `سُبق الفعل المضارع بأداة نصب «${prev?.rawSurface || ''}».`;
      }
    } else if (isJuss) {
      mood = 'jussive';
      shortTag = 'فعل مضارع مجزوم';
      if (m.weakVerbType === 'jussive_apocopated' || m.weakVerbType === 'present_alif' || m.weakVerbType === 'present_waw_ya') {
        moodSummary = 'فعل مضارع مجزوم وعلامة جزمه حذف حرف العلة لأنه معتل الآخر';
        reasoning = `سُبق الفعل بأداة جزم «${prev?.rawSurface || ''}»، فحُذف حرف العلة الأخير علامةً للجزم.`;
      } else {
        moodSummary = 'فعل مضارع مجزوم وعلامة جزمه السكون الظاهر';
        reasoning = opts.inheritedMood
          ? 'عُطف الفعل المضارع على مضارع مجزوم فتبعه في الجزم.'
          : `سُبق الفعل المضارع بأداة جزم «${prev?.rawSurface || ''}».`;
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

    if (m.isPassiveVoice) {
      const moodWord = isSubj ? 'منصوب' : isJuss ? 'مجزوم' : 'مرفوع';
      const signWord = isSubj ? 'نصبه الفتحة الظاهرة' : isJuss ? 'جزمه السكون الظاهر' : 'رفعه الضمة الظاهرة';
      shortTag = isSubj
        ? 'فعل مضارع مبني للمجهول منصوب'
        : isJuss
        ? 'فعل مضارع مبني للمجهول مجزوم'
        : 'فعل مضارع مبني للمجهول';
      moodSummary = `فعل مضارع مبني للمجهول ${moodWord} وعلامة ${signWord}`;
      reasoning = 'بُني الفعل المضارع للمجهول بضم أوله وفتح ما قبل آخره (بالتشكيل الصريح)، فيرفع نائب فاعل.';
    }

    const prefix = m.inferredPresentPrefix || m.stem[0];
    const mustHide = prefix === 'أ' || prefix === 'ا' || prefix === 'ن';
    const nextLooksLikeSubject = nextMorph && isBareNounLike(nextMorph) && !mustHide;
    const implied =
      !hasSubjPronoun && !m.isFiveVerbs && !nextLooksLikeSubject
        ? m.isPassiveVoice
          ? 'ونائب الفاعل ضمير مستتر تقديره «هو» أو «هي» بحسب السياق.'
          : formatImpliedSentence(m, opts.hasFeminineSubjectHint, opts.hasSecondPersonHint)
        : undefined;

    return {
      shortTag,
      examSummary: `${moodSummary}${describeEncliticExtra(m, 'verb')}.`,
      reasoning,
      elidedOrImplied: implied,
      mood,
      isPassive: m.isPassiveVoice,
    };
  }

  // Past verb
  let buildRule = 'فعل ماضٍ مبني على الفتح الظاهر';
  let reasoning = 'الفعل الماضي مبني دائماً، والأصل بناؤه على الفتح.';

  if (m.isPassiveVoice) {
    buildRule = 'فعل ماضٍ مبني للمجهول مبني على الفتح الظاهر';
    reasoning = 'بُني الفعل الماضي للمجهول بضم أوله وكسر ما قبل آخره (بالتشكيل الصريح)، فيرفع نائب فاعل.';
  } else if (m.weakVerbType === 'past_alif_ta' && hasFemTa) {
    buildRule = 'فعل ماضٍ مبني على الفتح المقدّر على الألف المحذوفة منع من ظهوره التعذّر، والتاء للتأنيث الساكنة لا محل لها من الإعراب';
    reasoning = 'حُذفت الألف الأصلية لالتقاء الساكنين مع تاء التأنيث الساكنة، فبُني الفعل على الفتح المقدّر.';
  } else if (m.weakVerbType === 'past_alif' && !hasSubjPronoun) {
    buildRule = 'فعل ماضٍ مبني على الفتح المقدّر على الألف منع من ظهوره التعذّر';
    reasoning = 'فعل ماضٍ معتل الآخر بالألف (مقصورة أو ممدودة) فيتّعذر ظهور الفتحة على آخره.';
  } else if (hasSubjPronoun) {
    // Single Source of Truth: stem clause states ONLY build sign + cause; describeEncliticExtra appends the pronoun ONCE.
    const subjEnc = m.enclitics.find((e) => e.role === 'subject_pronoun');
    if (subjEnc?.normalized === 'وا') {
      buildRule = 'فعل ماضٍ مبني على الضم لاتصاله بواو الجماعة';
      reasoning = 'يُبنى الماضي على الضم إذا اتصلت به واو الجماعة.';
    } else if (subjEnc?.normalized === 'نا') {
      buildRule = 'فعل ماضٍ مبني على السكون لاتصاله بـ (نا) الفاعلين';
      reasoning = 'يُبنى الماضي على السكون عند اتصاله بـ «نا» الفاعلين.';
    } else if (subjEnc && ['تم', 'تما', 'تن'].includes(subjEnc.normalized)) {
      buildRule = 'فعل ماضٍ مبني على السكون لاتصاله بتاء الفاعل';
      reasoning = 'يُبنى الماضي على السكون عند اتصاله بضمير رفع متحرك.';
    } else {
      buildRule = 'فعل ماضٍ مبني على السكون لاتصاله بتاء الفاعل';
      reasoning = 'يُبنى الماضي على السكون عند اتصاله بضمير رفع متحرك (تاء الفاعل).';
    }
  } else if (hasFemTa) {
    buildRule = 'فعل ماضٍ مبني على الفتح الظاهر، والتاء للتأنيث الساكنة حرف مبني على السكون لا محل له من الإعراب';
    reasoning = 'اتصلت بالفعل تاء التأنيث الساكنة للدلالة على أن الفاعل مؤنث.';
  }

  const nextLooksLikeSubject = nextMorph && isBareNounLike(nextMorph);
  const implied =
    !hasSubjPronoun && !nextLooksLikeSubject
      ? m.isPassiveVoice
        ? 'ونائب الفاعل ضمير مستتر تقديره «هو» أو «هي» بحسب السياق.'
        : formatImpliedSentence(m, hasFemTa || opts.hasFeminineSubjectHint)
      : undefined;

  return {
    shortTag: m.isPassiveVoice ? 'فعل ماضٍ مبني للمجهول' : 'فعل ماضٍ',
    examSummary: `${buildRule}${describeEncliticExtra(m, 'verb')}.`,
    reasoning,
    elidedOrImplied: implied,
    mood: 'indicative',
    isPassive: m.isPassiveVoice,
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
 * Pure local Phase 3 Arabic Grammar Engine:
 * - No blind nominal fallback on unknown first word
 * - Weak-final restoration & protected ت-nouns
 * - Contextual تاء التأنيث الساكنة vs تاء الفاعل
 * - Idafa (مضاف / مضاف إليه) chains & gender-checked نعت after idafa
 * - Demonstrative بدل مطابق vs خبر
 * - Relative pronouns & independent جملة الصلة
 * - Simple الحال المفردة & nominal جملة الحال (واو الحال)
 * - Accurate hidden pronoun subject (أنا/نحن/أنت/هي/هو)
 * - Coordinated verbs & clauses (عطف الجمل/الأفعال)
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
  // Detect compound ما زال / لا يزال as a single kana_sister clause opener
  const isCompoundMaZala =
    morphs.length >= 2 &&
    ((morphs[0].normalized === 'ما' && (morphs[1].normalized === 'زال' || morphs[1].normalized === 'دام')) ||
      (morphs[0].normalized === 'لا' && morphs[1].normalized === 'يزال'));

  const hasQuestionMark = rawText.includes('؟') || rawText.includes('?');
  const firstMorph = morphs[0];
  const firstIsVocative = firstMorph?.closedClass?.category === 'vocative';
  const firstIsAmbigInterrogative =
    Boolean(firstMorph) &&
    ((firstMorph.normalized === 'ما' && hasQuestionMark) ||
      (firstMorph.normalized === 'من' && (hasQuestionMark || /مَنْ/.test(firstMorph.rawSurface))));
  const firstIsInterrogative =
    firstMorph?.closedClass?.category === 'interrogative' || firstIsAmbigInterrogative;
  const firstIsVerb = Boolean(firstMorph) && isVerbToken(firstMorph, 0);
  const firstIsSubjJussNeg =
    firstMorph?.closedClass !== undefined &&
    ['subjunctive', 'jussive', 'negation'].includes(firstMorph.closedClass.category) &&
    !isCompoundMaZala &&
    !firstIsAmbigInterrogative;
  const firstIsKanaOrInna =
    isCompoundMaZala ||
    firstMorph?.closedClass?.category === 'kana_sister' ||
    firstMorph?.closedClass?.category === 'inna_sister';
  const secondIsVerb =
    morphs.length >= 2 && isVerbToken(morphs[1], 1, morphs[0]);
  const firstIsNominalPos = Boolean(firstMorph) && isPositivelyNominal(firstMorph);

  // Safety Guard 1: NO blind nominal fallback when first word is genuinely unknown!
  const sentenceType: SyntaxAnalysisResult['sentenceType'] =
    firstIsVerb ||
    (firstIsSubjJussNeg && secondIsVerb) ||
    (firstIsInterrogative && secondIsVerb)
      ? 'verbal'
      : firstIsKanaOrInna ||
        firstIsVocative ||
        (firstIsInterrogative && morphs.length >= 2) ||
        (firstIsNominalPos && morphs.length >= 2)
      ? 'nominal'
      : 'fragment';

  if (sentenceType === 'fragment' && firstMorph && !firstIsNominalPos && !firstIsVerb) {
    ambiguities.push(`لم يُتعرَّف على الكلمة الأولى «${firstMorph.rawSurface}» فلا يُحكَم عليها بأنها مبتدأ.`);
  }

  const tokens: AnalyzedToken[] = [];
  const clauses: ParsedClause[] = [];

  let seenVerb = false;
  let seenSubject = false;
  let seenObject = false;
  let lastSubjectSurface = '';
  let lastSubjectIsDefinite = false;
  let seenMubtada = false;
  let seenKhabar = false;
  let inInnaClause = false;
  let inKanaClause = false;
  let lastPrepLabel: string | null = null;
  let usedHeuristic = false;
  let currentVerbTransitive = false;
  let currentVerbDitransitive = false;
  let seenSecondObject = false;
  let currentVerbPassive = false;
  let lastVerbRoot = '';
  let inVocative = false;
  let resetAfterVocativeIdafa = false;
  let seenNegation = false;
  let expectMustathna = false;
  let hasDemonstrativeSubject = false;
  let swappedSubjectObjectPending: {
    objIndex: number;
    subjIndex: number;
  } | null = null;
  let sameAnimacyNoteAdded = false;

  // Phase 3 syntactic state
  let mubtadaAnchor: { rawSurface: string; role: 'nominative' | 'accusative' | 'genitive' } | null = null;
  let lastCoordAnchor: { rawSurface: string; role: 'nominative' | 'accusative' | 'genitive' } | null = null;
  let lastDemonstrative: { rawSurface: string; role: 'nominative' | 'accusative' | 'genitive' } | null = null;
  let lastIdafaPair: {
    headRaw: string;
    headRole: 'nominative' | 'accusative' | 'genitive';
    headGender: 'm' | 'f' | undefined;
    tailRaw: string;
    tailGender: 'm' | 'f' | undefined;
  } | null = null;
  let pendingIdafaHead: {
    rawSurface: string;
    role: 'nominative' | 'accusative' | 'genitive';
    gender: 'm' | 'f' | undefined;
  } | null = null;

  let hasFeminineSubjectHint = false;
  let hasSecondPersonHint = false;

  // Nested verbal predicate state
  let inVerbalPredicate = false;
  let verbalPredicateStartIdx = -1;
  let verbalPredicateEndIdx = -1;
  let verbalPredicateOwner = '';
  let verbalPredicateCaseLabel = '';

  // Last verb info for coordinated verbs (عطف الجمل/الأفعال)
  let lastVerbInfo: {
    rawSurface: string;
    mood: VerbMood;
    isPredicate: boolean;
    predicateOwner?: string;
    caseMode?: 'mubtada' | 'inna' | 'kana';
  } | null = null;
  let coordVerbClauses: ParsedClause[] = [];

  // Relative clause state (independent جملة الصلة!)
  let inRelativeClause = false;
  let relStartIdx = -1;
  let relEndIdx = -1;
  let relSavedOuter: {
    seenVerb: boolean;
    seenSubject: boolean;
    seenObject: boolean;
    currentVerbTransitive: boolean;
    seenKhabar: boolean;
    inVerbalPredicate: boolean;
    hasFeminineSubjectHint: boolean;
  } | null = null;
  const completedRelativeClauses: ParsedClause[] = [];

  // Nominal hal clause state (واو الحال: وهو مبتسم)
  let inHalClause = false;
  let halStartIdx = -1;
  let halEndIdx = -1;
  let halSeenMubtada = false;
  let halSeenKhabar = false;
  const completedHalClauses: ParsedClause[] = [];

  const closeRelativeClause = () => {
    if (!inRelativeClause) return;
    if (relStartIdx >= 0 && relEndIdx > relStartIdx) {
      completedRelativeClauses.push({
        segment: rawWords.slice(relStartIdx, relEndIdx).join(' '),
        iRab: 'جملة صلة الموصول لا محل لها من الإعراب.',
        hasPlace: false,
      });
    }
    inRelativeClause = false;
    relStartIdx = -1;
    relEndIdx = -1;
    if (relSavedOuter) {
      seenVerb = relSavedOuter.seenVerb;
      seenSubject = relSavedOuter.seenSubject;
      seenObject = relSavedOuter.seenObject;
      currentVerbTransitive = relSavedOuter.currentVerbTransitive;
      seenKhabar = relSavedOuter.seenKhabar;
      inVerbalPredicate = relSavedOuter.inVerbalPredicate;
      hasFeminineSubjectHint = relSavedOuter.hasFeminineSubjectHint;
      relSavedOuter = null;
    }
  };

  const closeHalClause = () => {
    if (!inHalClause) return;
    if (halStartIdx >= 0 && halEndIdx > halStartIdx) {
      completedHalClauses.push({
        segment: rawWords.slice(halStartIdx, halEndIdx).join(' '),
        iRab: 'جملة اسمية في محل نصب حال.',
        hasPlace: true,
      });
    }
    inHalClause = false;
    halStartIdx = -1;
    halEndIdx = -1;
    halSeenMubtada = false;
    halSeenKhabar = false;
  };

  const canFormIdafa = (headIdx: number, head: MorphAnalysis): boolean => {
    const tail = morphs[headIdx + 1];
    if (!tail) return false;
    if (!isBareNounLike(head) || !isBareNounLike(tail)) return false;
    if (isDefinite(head)) return false;
    if (head.hasTanweenFath || head.hasTanweenDamm || head.hasTanweenKasr || head.looksAccusativeTanweenAlif) {
      return false;
    }
    // Check if tail is definite OR starts a nested idafa chain (باب غرفة الصف)
    const afterTail = morphs[headIdx + 2];
    const tailIsDef = isDefinite(tail);
    const tailStartsChain = Boolean(afterTail && isBareNounLike(afterTail) && isDefinite(afterTail) && !tail.hasDefiniteAl);
    if (!tailIsDef && !tailStartsChain) return false;
    // Guard 2-word مبتدأ + خبر sentences (e.g., كتاب مفيد / العلم نور)
    if (sentenceType === 'nominal' && !seenMubtada && !afterTail && !tail.hasDefiniteAl) {
      return false;
    }
    // Also don't eat predicate if noun + proper noun without 3rd word? No, e.g., كتاب أحمد is idafa!
    return true;
  };

  for (let i = 0; i < morphs.length; i++) {
    const m = morphs[i];
    const prev = i > 0 ? morphs[i - 1] : undefined;
    const next = i + 1 < morphs.length ? morphs[i + 1] : undefined;
    const prevAnalyzed = i > 0 ? tokens[i - 1] : undefined;
    const isRecognized = Boolean(
      m.closedClass || m.lexicon || m.isDiptote || m.inferredByPattern
    );

    // ── Detect واو الحال (attached وهو/وهي/وهم or standalone و + هو/هي/هم) ──
    const isDetachedPronounWithWaw =
      !inHalClause &&
      seenVerb &&
      seenSubject &&
      lastSubjectIsDefinite &&
      ['وهو', 'وهي', 'وهم', 'وهن', 'وانا', 'ونحن'].includes(m.normalized);
    const isStandaloneWawBeforePronoun =
      !inHalClause &&
      seenVerb &&
      seenSubject &&
      lastSubjectIsDefinite &&
      m.closedClass?.category === 'conjunction' &&
      m.normalized === 'و' &&
      next?.closedClass?.category === 'pronoun';

    if (isDetachedPronounWithWaw) {
      if (!isRecognized && unrecognizableCount > 0) {
        unrecognizableCount -= 1;
      }
      inHalClause = true;
      halStartIdx = i;
      halEndIdx = i + 1;
      halSeenMubtada = true;
      halSeenKhabar = false;
      const pronText = m.rawSurface.replace(/^[و][\u064E-\u0652]*/, '');
      tokens.push({
        morph: {
          ...m,
          proclitics: [{ text: 'وَ', normalized: 'و', role: 'conjunction', label: 'واو الحال' }],
          stem: pronText,
          enclitics: [],
        },
        role: 'indeclinable',
        shortTag: 'واو الحال + ضمير (مبتدأ)',
        examSummary: `الواو واو الحال حرف مبني على الفتح لا محل له من الإعراب، و«${pronText}» ضمير منفصل مبني في محل رفع مبتدأ.`,
        reasoning: `دخلت واو الحال على الجملة الاسمية لبيان هيئة صاحب الحال المعرفة «${lastSubjectSurface || 'الفاعل'}».`,
        isVerb: false,
        isRecognized: true,
        inferredByPattern: false,
        contextMeaning: 'واو الحال + ضمير منفصل.',
        wordClassOverride: 'noun',
      });
      continue;
    }

    if (isStandaloneWawBeforePronoun) {
      inHalClause = true;
      halStartIdx = i;
      halEndIdx = i + 1;
      halSeenMubtada = false;
      halSeenKhabar = false;
      tokens.push({
        morph: m,
        role: 'verb_particle',
        shortTag: 'واو الحال',
        examSummary: 'واو الحال حرف مبني على الفتح لا محل له من الإعراب.',
        reasoning: `تربط جملة الحال الاسمية بصاحب الحال المعرفة «${lastSubjectSurface || 'الفاعل'}».`,
        isVerb: false,
        isRecognized: true,
        inferredByPattern: false,
        contextMeaning: 'للدلالة على الحال.',
        wordClassOverride: 'particle',
      });
      continue;
    }

    // ── Inside Nominal Hal Clause (e.g., وهو مبتسمٌ) ──
    if (inHalClause) {
      halEndIdx = i + 1;
      if (m.closedClass?.category === 'pronoun' && !halSeenMubtada) {
        halSeenMubtada = true;
        tokens.push({
          morph: m,
          role: 'indeclinable',
          shortTag: 'ضمير منفصل (مبتدأ)',
          examSummary: 'ضمير منفصل مبني في محل رفع مبتدأ.',
          reasoning: 'مبتدأ جملة الحال الاسمية.',
          isVerb: false,
          isRecognized: true,
          inferredByPattern: false,
          contextMeaning: m.closedClass.meaning,
          wordClassOverride: 'noun',
        });
        continue;
      }
      if (!halSeenKhabar && isBareNounLike(m)) {
        halSeenKhabar = true;
        const { sign, shortNote } = getNominativeSign(m);
        tokens.push({
          morph: m,
          role: 'nominative',
          shortTag: 'خبر مرفوع',
          examSummary: `خبر المبتدأ مرفوع وعلامة رفعه ${sign}${shortNote}.`,
          reasoning: 'أتمّ معنى جملة الحال الاسمية، والجملة الاسمية في محل نصب حال.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        closeHalClause();
        continue;
      }
    }

    // ── Exit Relative Clause cleanly when outer predicate appears (e.g., الطالب الذي يدرس ناجح) ──
    if (
      inRelativeClause &&
      seenVerb &&
      relSavedOuter &&
      !relSavedOuter.seenKhabar &&
      sentenceType === 'nominal' &&
      isBareNounLike(m) &&
      !isDefinite(m) &&
      (m.lexicon?.isAdjective || m.isDerivedParticiple || !currentVerbTransitive)
    ) {
      closeRelativeClause();
    }

    // Track relative clause extent while active
    if (inRelativeClause) {
      relEndIdx = i + 1;
    }

    // Pre-computed swapped V-O-S slot (animacy-flipped!)
    if (swappedSubjectObjectPending && i === swappedSubjectObjectPending.subjIndex) {
      seenSubject = true;
      lastSubjectSurface = m.rawSurface;
      lastSubjectIsDefinite = isDefinite(m);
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

    // 1. Compound ما زال / لا يزال opener
    if (isCompoundMaZala && i === 0) {
      inKanaClause = true;
      seenMubtada = false;
      seenKhabar = false;
      tokens.push({
        morph: m,
        role: 'verb_particle',
        shortTag: 'حرف نفي',
        examSummary: 'حرف نفي مبني على السكون لا محل له من الإعراب (جزء من الفعل الناسخ ما زال/لا يزال).',
        reasoning: 'تسبق «ما» أو «لا» النافية الفعل «زال/يزال» ليعمل عمل كان.',
        isVerb: false,
        isRecognized: true,
        inferredByPattern: false,
        contextMeaning: 'النفي اللازم لمعنى الاستمرار.',
        wordClassOverride: 'particle',
      });
      continue;
    }
    if (isCompoundMaZala && i === 1) {
      const isPresent = m.normalized === 'يزال';
      tokens.push({
        morph: m,
        role: 'verb_particle',
        shortTag: 'فعل ناسخ',
        examSummary: isPresent
          ? 'فعل مضارع ناقص ناسخ مرفوع وعلامة رفعه الضمة الظاهرة.'
          : 'فعل ماضٍ ناقص ناسخ مبني على الفتح.',
        reasoning: 'من أخوات كان: يرفع الاسم وينصب الخبر ويفيد الاستمرار.',
        isVerb: true,
        isRecognized: true,
        inferredByPattern: false,
        contextMeaning: 'الاستمرار والدوام.',
        wordClassOverride: 'verb',
      });
      continue;
    }

    // Phase 6: Guard أبي / أخي attached to ياء المتكلم ("my father / my brother") — NOT Five Nouns!
    if (
      m.nounSubtype === 'five_nouns' &&
      (m.normalized === 'ابي' || m.normalized === 'اخي') &&
      m.enclitics.length === 0 &&
      (!next || !isBareNounLike(next) || Boolean(next.lexicon?.isAdjective) || !next.hasDefiniteAl)
    ) {
      m.nounSubtype = 'regular';
      m.enclitics = [
        {
          text: 'ي',
          normalized: 'ي',
          role: 'pronoun_possessive_or_obj',
          label: 'ياء المتكلم ضمير متصل مبني على السكون في محل جر مضاف إليه',
        },
      ];
      if (!seenMubtada && !inInnaClause && !inKanaClause && sentenceType === 'nominal') {
        seenMubtada = true;
        mubtadaAnchor = { rawSurface: m.rawSurface, role: 'nominative' };
        tokens.push({
          morph: m,
          role: 'nominative',
          shortTag: 'مبتدأ مرفوع',
          examSummary:
            'مبتدأ مرفوع وعلامة رفعه الضمة المقدّرة على ما قبل ياء المتكلم منع من ظهورها اشتغال المحل بحركة المناسبة؛ والياء ضمير متصل مبني على السكون في محل جر مضاف إليه.',
          reasoning:
            'أُضيف إلى ياء المتكلم فلم يُعرب إعراب الأسماء الخمسة، بل أُعرب بحركات مقدّرة.',
          isVerb: false,
          isRecognized: true,
          inferredByPattern: false,
          contextMeaning: m.lexicon?.meaning,
          extraNote: 'الأسماء الخمسة تُشترط إضافتها إلى غير ياء المتكلم.',
        });
        continue;
      }
    }

    // Phase 6: Simple Moral Emphasis (التوكيد المعنوي: نفسُه، عينُه، كلُّه، جميعُهم، كلاهما، كلتاهما)
    if (
      m.lexicon &&
      ['نفس', 'عين', 'كل', 'جميع', 'كلا', 'كلتا'].includes(m.lexicon.normalized) &&
      m.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj') &&
      prev &&
      isDefinite(prev) &&
      prevAnalyzed &&
      (prevAnalyzed.role === 'nominative' ||
        prevAnalyzed.role === 'accusative' ||
        prevAnalyzed.role === 'genitive')
    ) {
      const role = prevAnalyzed.role;
      const roleLabel =
        role === 'nominative'
          ? 'مرفوع'
          : role === 'accusative'
          ? 'منصوب'
          : 'مجرور';
      const isKila = m.lexicon.normalized === 'كلا' || m.lexicon.normalized === 'كلتا';
      const signText = isKila
        ? role === 'nominative'
          ? 'الألف لأنه ملحق بالمثنى'
          : 'الياء لأنه ملحق بالمثنى'
        : role === 'nominative'
        ? 'الضمة الظاهرة'
        : role === 'accusative'
        ? 'الفتحة الظاهرة'
        : 'الكسرة الظاهرة';
      tokens.push({
        morph: m,
        role,
        shortTag: `توكيد معنوي ${roleLabel}`,
        examSummary: `توكيد معنوي ${roleLabel} وعلامة ${
          role === 'nominative' ? 'رفعه' : role === 'accusative' ? 'نصبه' : 'جره'
        } ${signText}${describeEncliticExtra(m, 'noun')}.`,
        reasoning: `لفظ توكيد معنوي اتصل بضمير يعود على المؤكّد المعرفة «${prev.rawSurface}» فتبعه في إعرابه.`,
        isVerb: false,
        isRecognized: true,
        inferredByPattern: false,
        contextMeaning: m.lexicon.meaning,
      });
      continue;
    }

    // 2. Standalone closed-class word (prepositions, demonstratives, relatives, vocatives, adverbs, etc.)
    if (m.closedClass && !m.hasPrepositionPrefix) {
      const cc = m.closedClass;

      // Disambiguate interrogative ما / مَنْ at sentence start
      if (i === 0 && firstIsAmbigInterrogative) {
        usedHeuristic = true;
        ambiguities.push(
          m.normalized === 'من'
            ? '«مَن» هنا أداة استفهام؛ قد يتحدد محلها الدقيق (مبتدأ أو خبر مقدم) بحسب السياق.'
            : '«ما» هنا أداة استفهام؛ قد يتحدد محلها الدقيق (مبتدأ أو خبر مقدم) بحسب السياق.'
        );
        tokens.push({
          morph: m,
          role: 'indeclinable',
          shortTag: 'اسم استفهام',
          examSummary: 'اسم استفهام مبني على السكون في محل رفع مبتدأ (أو خبر مقدم بحسب السياق).',
          reasoning: `استُعملت «${m.rawSurface}» في صدر جملة استفهامية.`,
          isVerb: false,
          isRecognized: true,
          inferredByPattern: false,
          contextMeaning: m.normalized === 'من' ? 'للاستفهام عن العاقل.' : 'للاستفهام عن غير العاقل.',
          wordClassOverride: 'noun',
        });
        continue;
      }

      // Disambiguate لا النافية vs لا الناهية before a present verb (e.g. لا يكذبُ vs لا تكذبْ)
      if (
        m.normalized === 'لا' &&
        i === 0 &&
        next &&
        (next.isInferredPresentVerb || next.lexicon?.wordClass === 'verb')
      ) {
        seenNegation = true;
        const nextStartsYa = next.normalized.startsWith('ي');
        const nextStartsTa = next.normalized.startsWith('ت');
        const nextHasJussMarker =
          /\u0652$/.test(next.rawSurface) || next.weakVerbType === 'jussive_apocopated';
        if (nextStartsYa) {
          tokens.push({
            morph: m,
            role: 'verb_particle',
            shortTag: 'لا النافية',
            examSummary: 'لا النافية: حرف نفي مبني على السكون لا محل له من الإعراب (لا تؤثّر في رفع المضارع).',
            reasoning: 'دخلت على فعل مضارع مسند للغائب (يـ...) فهي نافية غير جازمة.',
            isVerb: false,
            isRecognized: true,
            inferredByPattern: false,
            contextMeaning: 'النفي.',
            wordClassOverride: 'particle',
          });
          continue;
        }
        if (nextStartsTa && nextHasJussMarker) {
          tokens.push({
            morph: m,
            role: 'verb_particle',
            shortTag: 'لا الناهية',
            examSummary: 'لا الناهية: حرف نهي وجزم مبني على السكون لا محل له من الإعراب.',
            reasoning: 'دخلت على فعل مضارع للمخاطب (تـ...) مقترن بعلامة جزم صريحة فهي ناهية جازمة.',
            isVerb: false,
            isRecognized: true,
            inferredByPattern: false,
            contextMeaning: 'النهي وطلب الكفّ.',
            wordClassOverride: 'particle',
          });
          continue;
        }
        // Unvowelled لا + تـ... remains genuinely ambiguous: keep medium / verify!
        ambiguities.push('«لا» قبل الفعل المضارع للمخاطب بدون تشكيل صريح تحتمل النفي أو النهي.');
      }

      // Disambiguate لا النافية immediately after كي / لكي / أن / حتى (e.g., كي لا تفيض)
      if (
        m.normalized === 'لا' &&
        prev?.closedClass?.category === 'subjunctive'
      ) {
        seenNegation = true;
        tokens.push({
          morph: m,
          role: 'verb_particle',
          shortTag: 'لا النافية',
          examSummary:
            'لا النافية: حرف نفي مبني على السكون لا محل له من الإعراب (معترض غير عامل بين أداة النصب والفعل المضارع).',
          reasoning: `وقعت «لا» بعد أداة النصب «${prev.rawSurface}» فهي نافية لا تمنع عمل النصب في المضارع بعدها.`,
          isVerb: false,
          isRecognized: true,
          inferredByPattern: false,
          contextMeaning: 'النفي المعترض بعد أداة النصب.',
          wordClassOverride: 'particle',
        });
        continue;
      }

      if (cc.category === 'preposition') {
        lastPrepLabel = m.rawSurface;
      } else if (cc.category === 'inna_sister') {
        inInnaClause = true;
        // Phase 6: if pronoun is attached (إنَّهُ، لَيْتَنِي، لَعَلَّهُمْ), اسم إنّ is already filled
        seenMubtada = m.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj');
        seenKhabar = false;
      } else if (cc.category === 'kana_sister') {
        inKanaClause = true;
        // Phase 6: if subject pronoun is attached (كُنْتُ، كَانُوا، لَسْنَا), اسم كان is already filled
        seenMubtada = m.enclitics.some((e) => e.role === 'subject_pronoun');
        seenKhabar = false;
        if (m.normalized === 'ليس' || m.normalized === 'لسنا' || m.normalized === 'لست') {
          seenNegation = true;
        }
      } else if (cc.category === 'negation' || cc.category === 'jussive') {
        seenNegation = true;
      } else if (cc.category === 'vocative') {
        inVocative = true;
        tokens.push({
          morph: m,
          role: cc.role,
          shortTag: cc.shortTag,
          examSummary: cc.examSummary,
          reasoning: cc.reasoning,
          isVerb: false,
          isRecognized: true,
          inferredByPattern: false,
          contextMeaning: cc.meaning,
          wordClassOverride: 'particle',
        });
        continue;
      } else if (cc.category === 'exception') {
        if (!seenNegation && (seenSubject || seenObject || seenMubtada)) {
          expectMustathna = true;
          tokens.push({
            morph: m,
            role: cc.role,
            shortTag: cc.shortTag,
            examSummary: cc.examSummary,
            reasoning: 'كلام تام مثبت سبق أداة الاستثناء «إلا»، فينتصب ما بعدها على الاستثناء.',
            isVerb: false,
            isRecognized: true,
            inferredByPattern: false,
            contextMeaning: cc.meaning,
            wordClassOverride: 'particle',
          });
        } else {
          usedHeuristic = true;
          ambiguities.push('استثناء مفرّغ أو منفي يحتاج تدقيق المعنى.');
          tokens.push({
            morph: m,
            role: cc.role,
            shortTag: 'أداة استثناء / حصر',
            examSummary: 'أداة استثناء ملغاة (أداة حصر) مبنية على السكون لا محل لها من الإعراب.',
            reasoning: 'استثناء مفرّغ أو منفي يحتاج تدقيق المعنى؛ يُعرب الاسم بعد «إلا» بحسب موقعه.',
            isVerb: false,
            isRecognized: true,
            inferredByPattern: false,
            contextMeaning: cc.meaning,
            wordClassOverride: 'particle',
          });
        }
        continue;
      } else if (cc.category === 'adverb') {
        if (lastPrepLabel) {
          const prepText = lastPrepLabel;
          lastPrepLabel = null;
          // Built-on-damm prepositional adverb (e.g., مِنْ بَعْدُ / مِنْ قَبْلُ)
          const isBuiltOnDamm =
            (m.normalized === 'بعد' || m.normalized === 'قبل' || m.normalized === 'فوق' || m.normalized === 'تحت') &&
            /\u064F$/.test(m.rawSurface) &&
            !m.hasTanweenDamm;
          if (isBuiltOnDamm) {
            tokens.push({
              morph: m,
              role: 'genitive',
              shortTag: 'اسم مجرور (مبني على الضم)',
              examSummary: `ظرف مقطوع عن الإضافة مبني على الضم في محل جر بـ «${prepText}».`,
              reasoning: `قُطع عن الإضافة لفظاً مع نية المعنى فبُني على الضم في محل جر بحرف الجر «${prepText}».`,
              isVerb: false,
              isRecognized: true,
              inferredByPattern: false,
              contextMeaning: cc.meaning,
              wordClassOverride: 'noun',
            });
            continue;
          }
          const { sign, shortNote } = getGenitiveSign(m);
          tokens.push({
            morph: m,
            role: 'genitive',
            shortTag: 'اسم مجرور',
            examSummary: `اسم مجرور بـ «${prepText}» وعلامة جره ${sign}${shortNote}.`,
            reasoning: `سُبق بحرف الجر «${prepText}» فجرّ ولم يُعرب ظرفاً.`,
            isVerb: false,
            isRecognized: true,
            inferredByPattern: false,
            contextMeaning: cc.meaning,
            wordClassOverride: 'noun',
          });
          continue;
        }
        const takesIdafaAfter =
          !cc.isIndeclinableAdverb &&
          (cc.adverbKind === 'place' || cc.adverbKind === 'both' || m.normalized === 'قبل' || m.normalized === 'بعد') &&
          Boolean(next && isBareNounLike(next));
        tokens.push({
          morph: m,
          role: cc.isIndeclinableAdverb ? 'indeclinable' : 'accusative',
          shortTag: cc.shortTag,
          examSummary: `${cc.examSummary}${takesIdafaAfter ? ' وهو مضاف.' : ''}`,
          reasoning: cc.reasoning,
          isVerb: false,
          isRecognized: true,
          inferredByPattern: false,
          contextMeaning: cc.meaning,
          wordClassOverride: 'noun',
        });
        if (takesIdafaAfter) {
          pendingIdafaHead = { rawSurface: m.rawSurface, role: 'accusative', gender: undefined };
        }
        if (inVerbalPredicate) verbalPredicateEndIdx = i + 1;
        continue;
      }

      // Relative pronoun (الذي / التي / اللذان / اللذين / اللتان / اللتين / الذين / اللائي / اللواتي)
      if (cc.category === 'relative') {
        const isDual = isDualRelative(m);
        const buildIntro = isDual
          ? `اسم موصول معرب إعراب المثنى`
          : `اسم موصول مبني على ${cc.fixedBuildSign || 'السكون'}`;
        let placeStr = 'في محل رفع مبتدأ';
        let shortRelTag = 'اسم موصول';
        if (prevAnalyzed && !prevAnalyzed.isVerb && prevAnalyzed.role !== 'verb_particle' && isDefinite(prev!)) {
          const antRole = prevAnalyzed.role === 'accusative' ? 'نصب' : prevAnalyzed.role === 'genitive' ? 'جر' : 'رفع';
          placeStr = `في محل ${antRole} نعت لـ «${prev!.rawSurface}»`;
          shortRelTag = isDual
            ? `اسم موصول (نعت ${antRole === 'نصب' ? 'منصوب' : antRole === 'جر' ? 'مجرور' : 'مرفوع'})`
            : `اسم موصول (نعت)`;
        } else if (lastPrepLabel) {
          placeStr = `في محل جر اسم مجرور بـ «${lastPrepLabel}»`;
          lastPrepLabel = null;
        } else if (seenVerb && !seenSubject) {
          placeStr = 'في محل رفع فاعل';
          seenSubject = true;
        } else if (seenVerb && !seenObject) {
          placeStr = 'في محل نصب مفعول به';
          seenObject = true;
        }

        tokens.push({
          morph: m,
          role: 'indeclinable',
          shortTag: shortRelTag,
          examSummary: `${buildIntro} ${placeStr}.`,
          reasoning: 'يتبع الاسم الموصول المعرفة قبله نعتاً، وتأتي بعده جملة صلة الموصول لا محل لها من الإعراب.',
          isVerb: false,
          isRecognized: true,
          inferredByPattern: false,
          contextMeaning: cc.meaning,
          wordClassOverride: 'noun',
        });

        // Start INDEPENDENT relative clause state!
        relSavedOuter = {
          seenVerb,
          seenSubject,
          seenObject,
          currentVerbTransitive,
          seenKhabar,
          inVerbalPredicate,
          hasFeminineSubjectHint,
        };
        inRelativeClause = true;
        relStartIdx = i + 1;
        relEndIdx = i + 1;
        seenVerb = false;
        seenSubject = false;
        seenObject = false;
        currentVerbTransitive = false;
        // Antecedent gender informs relative clause verb (e.g., الطالبة التي تدرس)
        hasFeminineSubjectHint = Boolean(prev && isFeminineToken(prev));
        continue;
      }

      // Demonstrative (هذا / هذه / تلك / ذلك / هؤلاء / أولئك)
      if (cc.category === 'demonstrative') {
        const isHaTanbih = m.normalized.startsWith('ه');
        const haNote = isHaTanbih ? '«ها» للتنبيه حرف مبني لا محل له، و' : '';
        const coreWord = isHaTanbih ? m.rawSurface.replace(/^ه[\u064E\u0670]*/, '') : m.rawSurface;

        if (sentenceType === 'nominal' && !seenMubtada && !lastPrepLabel) {
          seenMubtada = true;
          hasDemonstrativeSubject = true;
          lastDemonstrative = { rawSurface: m.rawSurface, role: 'nominative' };
          mubtadaAnchor = lastDemonstrative;
          if (m.normalized === 'هذه' || m.normalized === 'تلك') {
            hasFeminineSubjectHint = true;
          }
          tokens.push({
            morph: m,
            role: 'indeclinable',
            shortTag: 'اسم إشارة (مبتدأ)',
            examSummary: `${haNote}«${coreWord}» اسم إشارة مبني على ${cc.fixedBuildSign || 'السكون'} في محل رفع مبتدأ.`,
            reasoning: 'وقع اسم الإشارة في صدر الجملة الاسمية فجاء في محل رفع مبتدأ.',
            isVerb: false,
            isRecognized: true,
            inferredByPattern: false,
            contextMeaning: cc.meaning,
            wordClassOverride: 'noun',
          });
          continue;
        }

        if (lastPrepLabel) {
          const prepText = lastPrepLabel;
          lastPrepLabel = null;
          lastDemonstrative = { rawSurface: m.rawSurface, role: 'genitive' };
          tokens.push({
            morph: m,
            role: 'indeclinable',
            shortTag: 'اسم إشارة (مجرور)',
            examSummary: `${haNote}«${coreWord}» اسم إشارة مبني على ${cc.fixedBuildSign || 'السكون'} في محل جر اسم مجرور بـ «${prepText}».`,
            reasoning: `سُبق بحرف الجر «${prepText}».`,
            isVerb: false,
            isRecognized: true,
            inferredByPattern: false,
            contextMeaning: cc.meaning,
            wordClassOverride: 'noun',
          });
          continue;
        }

        if (seenVerb && seenSubject && !seenObject && currentVerbTransitive) {
          seenObject = true;
          lastDemonstrative = { rawSurface: m.rawSurface, role: 'accusative' };
          tokens.push({
            morph: m,
            role: 'indeclinable',
            shortTag: 'اسم إشارة (مفعول به)',
            examSummary: `${haNote}«${coreWord}» اسم إشارة مبني على ${cc.fixedBuildSign || 'السكون'} في محل نصب مفعول به.`,
            reasoning: 'وقع عليه فعل الفاعل فجاء في محل نصب مفعول به.',
            isVerb: false,
            isRecognized: true,
            inferredByPattern: false,
            contextMeaning: cc.meaning,
            wordClassOverride: 'noun',
          });
          continue;
        }
      }

      if (cc.category === 'pronoun' && !seenMubtada && sentenceType === 'nominal') {
        seenMubtada = true;
        if (m.normalized === 'هي') hasFeminineSubjectHint = true;
        if (m.normalized === 'انت' || m.normalized === 'انتم') hasSecondPersonHint = true;
        mubtadaAnchor = { rawSurface: m.rawSurface, role: 'nominative' };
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

    // ── Demonstrative + Definite Noun => البدل المطابق (هذا الكتابُ مفيدٌ / قرأت هذا الكتاب / في هذا البيت) ──
    if (
      lastDemonstrative &&
      prev?.closedClass?.category === 'demonstrative' &&
      isBareNounLike(m) &&
      m.hasDefiniteAl
    ) {
      const d = lastDemonstrative;
      lastDemonstrative = null;
      const caseWord = d.role === 'nominative' ? 'مرفوع' : d.role === 'accusative' ? 'منصوب' : 'مجرور';
      const casePrep = d.role === 'nominative' ? 'رفعه' : d.role === 'accusative' ? 'نصبه' : 'جره';
      const signInfo =
        d.role === 'nominative'
          ? getNominativeSign(m)
          : d.role === 'accusative'
          ? getAccusativeSign(m)
          : getGenitiveSign(m);
      tokens.push({
        morph: m,
        role: d.role,
        shortTag: `بدل مطابق ${caseWord}`,
        examSummary: `بدل مطابق (كل من كل) ${caseWord} وعلامة ${casePrep} ${signInfo.sign}${signInfo.shortNote}.`,
        reasoning: `اسم معرّف بـ (ال) وقع بعد اسم الإشارة «${d.rawSurface}» فأُعرب بدلاً مطابقاً يتبعه في الإعراب.`,
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
      });
      if (d.role === 'nominative' && sentenceType === 'nominal') {
        mubtadaAnchor = { rawSurface: m.rawSurface, role: 'nominative' };
        if (isFeminineToken(m)) hasFeminineSubjectHint = true;
      }
      continue;
    } else if (prev?.closedClass?.category === 'demonstrative' && !m.hasDefiniteAl) {
      lastDemonstrative = null;
    }

    // ── Complete-Positive Exception Noun (مستثنى منصوب بعد إلا) ──
    if (expectMustathna && isBareNounLike(m)) {
      expectMustathna = false;
      const { sign, shortNote } = getAccusativeSign(m);
      tokens.push({
        morph: m,
        role: 'accusative',
        shortTag: 'مستثنى منصوب',
        examSummary: `مستثنى منصوب وعلامة نصبه ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
        reasoning: 'وقع بعد «إلا» في أسلوب استثناء تام مثبت فحُكمه وجوب النصب.',
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
        extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
      });
      continue;
    }

    // ── Vocative Noun (المنادى بعد يا / أيا / هيا) ──
    if (inVocative && isBareNounLike(m)) {
      inVocative = false;
      if (m.lexicon?.wordClass === 'proper_noun') {
        tokens.push({
          morph: m,
          role: 'indeclinable',
          shortTag: 'منادى علم مفرد',
          examSummary: 'منادى علم مفرد مبني على الضم في محل نصب.',
          reasoning: 'الاسم العلم المفرد بعد أداة النداء يُبنى على ما يُرفع به في محل نصب.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        seenVerb = false;
        seenSubject = false;
        seenObject = false;
      } else if (canFormIdafa(i, m)) {
        const { sign, shortNote } = getAccusativeSign(m);
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: 'منادى مضاف منصوب',
          examSummary: `منادى مضاف منصوب وعلامة نصبه ${sign}${shortNote}، وهو مضاف.`,
          reasoning: 'أُضيف المنادى إلى اسم بعده فحُكمه النصب.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        pendingIdafaHead = { rawSurface: m.rawSurface, role: 'accusative', gender: getEffectiveGender(m) };
        resetAfterVocativeIdafa = true;
      } else if (m.hasTanweenFath || m.looksAccusativeTanweenAlif) {
        const { sign, shortNote } = getAccusativeSign(m);
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: 'منادى نكرة غير مقصودة منصوب',
          examSummary: `منادى نكرة غير مقصودة منصوب وعلامة نصبه ${sign}${shortNote}.`,
          reasoning: 'منادى نكرة منوّنة بالنصب فتُعرب نكرة غير مقصودة منصوبة.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        seenVerb = false;
        seenSubject = false;
        seenObject = false;
      } else {
        usedHeuristic = true;
        ambiguities.push('يُحتمل نكرة مقصودة مبني على الضم أو غير مقصودة مع التشكيل.');
        tokens.push({
          morph: m,
          role: 'indeclinable',
          shortTag: 'منادى مبني على الضم',
          examSummary: 'منادى نكرة مقصودة مبني على الضم في محل نصب.',
          reasoning: 'نكرة مفردة بعد حرف النداء دون تنوين نصب؛ يُحتمل نكرة مقصودة مبني على الضم أو غير مقصودة مع التشكيل.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        seenVerb = false;
        seenSubject = false;
        seenObject = false;
      }
      continue;
    }

    // ── Pending Idafa tail (مضاف إليه مجرور — supports chains like بابُ غرفةِ الصفِّ) ──
    if (pendingIdafaHead && isBareNounLike(m)) {
      const headInfo = pendingIdafaHead;
      const startsNestedIdafa = canFormIdafa(i, m);
      const { sign, shortNote } = getGenitiveSign(m, startsNestedIdafa);
      const mudafSuffix = startsNestedIdafa ? '، وهو مضاف (حُذف التنوين للإضافة)' : '';
      tokens.push({
        morph: m,
        role: 'genitive',
        shortTag: 'مضاف إليه مجرور',
        examSummary: `مضاف إليه مجرور وعلامة جره ${sign}${shortNote}${mudafSuffix}.`,
        reasoning: `أُضيف إليه الاسم قبله «${headInfo.rawSurface}» فتعرّف به وجُرّ مضافاً إليه.`,
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
        extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
      });
      if (startsNestedIdafa) {
        pendingIdafaHead = {
          rawSurface: m.rawSurface,
          role: 'genitive',
          gender: getEffectiveGender(m),
        };
      } else {
        lastIdafaPair = {
          headRaw: headInfo.rawSurface,
          headRole: headInfo.role,
          headGender: headInfo.gender,
          tailRaw: m.rawSurface,
          tailGender: getEffectiveGender(m),
        };
        pendingIdafaHead = null;
        if (resetAfterVocativeIdafa) {
          resetAfterVocativeIdafa = false;
          seenVerb = false;
          seenSubject = false;
          seenObject = false;
        }
      }
      if (inVerbalPredicate) verbalPredicateEndIdx = i + 1;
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
      const isMudaf = canFormIdafa(i, m);
      const { sign, shortNote } = getGenitiveSign(m, isMudaf);
      const attachment = seenVerb
        ? `شبه الجملة «${prepText} ${m.rawSurface}» متعلق بالفعل.`
        : 'شبه الجملة متعلق بالخبر.';
      tokens.push({
        morph: m,
        role: 'genitive',
        shortTag: 'اسم مجرور',
        examSummary: `اسم مجرور بـ «${prepText}» وعلامة جره ${sign}${shortNote}${
          isMudaf ? '، وهو مضاف (حُذف التنوين للإضافة)' : ''
        }${describeEncliticExtra(m, 'noun')}.`,
        reasoning: `سُبق بحرف الجر «${prepText}».`,
        elidedOrImplied: attachment,
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
        extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
      });
      if (isMudaf) {
        pendingIdafaHead = { rawSurface: m.rawSurface, role: 'genitive', gender: getEffectiveGender(m) };
      }
      lastPrepLabel = null;
      continue;
    }

    // 5. Verbs (past / present / imperative / coordinated verb / predicate verb / relative-clause verb)
    if (isVerbToken(m, i, prev)) {
      const conjPrefix = m.proclitics.find((p) => p.role === 'conjunction')?.text;
      const standaloneConj = prev?.closedClass?.category === 'conjunction' ? prev : undefined;
      const isCoordinatedVerb: boolean = Boolean((conjPrefix || standaloneConj) && lastVerbInfo && !inRelativeClause);
      const isPredicateVerb: boolean =
        !inRelativeClause &&
        !isCoordinatedVerb &&
        !firstIsVocative &&
        sentenceType === 'nominal' &&
        !seenKhabar &&
        seenMubtada;

      // Contextual تاء التأنيث الساكنة vs تاء الفاعل disambiguation!
      const hasRawAmbigTa = m.enclitics.some((e) => e.role === 'feminine_ta');
      const hasExplicitSubjTa = m.enclitics.some((e) => e.role === 'subject_pronoun');
      const explicitTaSukun = /تْ$/.test(m.rawSurface);
      let treatTaAsFeminine = false;
      let treatTaAsSubject = false;
      if (hasRawAmbigTa && !hasExplicitSubjTa) {
        const nextIsFemNoun = Boolean(next && isBareNounLike(next) && isFeminineToken(next));
        const precededByFemSubject = Boolean(inVerbalPredicate || isPredicateVerb) && hasFeminineSubjectHint;
        if (explicitTaSukun || nextIsFemNoun || precededByFemSubject) {
          treatTaAsFeminine = true;
        } else {
          treatTaAsSubject = true;
          // Mutate enclitic label cleanly so the UI tile shows تاء الفاعل!
          const encIdx = m.enclitics.findIndex((e) => e.role === 'feminine_ta');
          if (encIdx >= 0) {
            m.enclitics[encIdx] = {
              text: 'تُ',
              normalized: 'ت',
              role: 'subject_pronoun',
              label: 'تاء الفاعل (ضمير رفع متصل)',
            };
          }
        }
      }

      seenVerb = true;
      currentVerbTransitive = m.lexicon?.verbEntry
        ? m.lexicon.verbEntry.transitive
        : m.lexicon?.transitivity
        ? m.lexicon.transitivity !== 'intransitive'
        : m.lexicon?.transitive ?? (m.inferredTransitivity === 'transitive');
      currentVerbDitransitive = m.lexicon?.verbEntry
        ? m.lexicon.verbEntry.transitivity === 'ditransitive'
        : m.lexicon?.transitivity === 'ditransitive' || m.lexicon?.valency === 'transitive_2';
      seenObject = false;
      seenSecondObject = false;

      const hasAttachedLamTalil = m.proclitics.some(
        (p) => (p.role as string) === 'subjunctive' && p.normalized === 'ل'
      );
      const hasAttachedLamAmr = m.proclitics.some(
        (p) => (p.role as string) === 'jussive' && p.normalized === 'ل'
      );
      const prevSubjEffective =
        prev?.closedClass?.category === 'subjunctive'
          ? prev
          : prev?.normalized === 'لا' && i >= 2 && morphs[i - 2]?.closedClass?.category === 'subjunctive'
          ? morphs[i - 2]
          : hasAttachedLamAmr
          ? {
              ...m,
              rawSurface: 'لِ',
              normalized: 'ل',
              closedClass: {
                surface: 'لِ',
                normalized: 'ل',
                category: 'jussive' as const,
                shortTag: 'لام الأمر',
                examSummary: 'لام الأمر: حرف جزم مبني على الكسر لا محل له من الإعراب.',
                reasoning: 'تجزم الفعل المضارع وتفيد الطلب والأمر.',
                meaning: 'الأمر والطلب.',
                role: 'verb_particle' as const,
                wordClass: 'particle' as const,
                fixedBuildSign: 'الكسر',
              },
            }
          : hasAttachedLamTalil
          ? {
              ...m,
              rawSurface: 'لِ',
              normalized: 'ل',
              closedClass: {
                surface: 'لِ',
                normalized: 'ل',
                category: 'subjunctive' as const,
                shortTag: 'لام التعليل',
                examSummary: 'لام التعليل: حرف نصب وتعليل مبني على الكسر لا محل له من الإعراب.',
                reasoning: 'تنصب الفعل المضارع وتبيّن سبب وقوع ما قبلها.',
                meaning: 'التعليل.',
                role: 'verb_particle' as const,
                wordClass: 'particle' as const,
                fixedBuildSign: 'الكسر',
              },
            }
          : undefined;

      const desc = describeVerb(m, prevSubjEffective || prev, next, {
        hasFeminineSubjectHint: hasFeminineSubjectHint || m.inferredPresentPrefix === 'ت' && hasFeminineSubjectHint,
        hasSecondPersonHint,
        treatTaAsFeminine,
        treatTaAsSubject,
        inheritedMood: isCoordinatedVerb && lastVerbInfo ? lastVerbInfo.mood : undefined,
      });

      if (prevSubjEffective && prevSubjEffective.normalized === 'كي') {
        const subjSlice = rawWords.slice(i - (prev?.normalized === 'لا' ? 2 : 1), i + 1).join(' ');
        completedHalClauses.push({
          segment: subjSlice,
          iRab: 'المصدر المؤول من «كي» والفعل المضارع المنصوب في محل جر بحرف جر مقدّر (اللام للتعليل).',
          hasPlace: true,
        });
      }

      currentVerbPassive = desc.isPassive;
      lastVerbRoot = m.lexicon?.root ? normalizeRoot(m.lexicon.root) : '';

      let reasoningText = desc.reasoning;

      if (isPredicateVerb) {
        inVerbalPredicate = true;
        verbalPredicateStartIdx = i;
        verbalPredicateEndIdx = i + 1;
        seenKhabar = true;
        verbalPredicateOwner = mubtadaAnchor?.rawSurface || 'المبتدأ';
        verbalPredicateCaseLabel = inKanaClause
          ? `جملة فعلية في محل نصب خبر الفعل الناسخ («${verbalPredicateOwner}»).`
          : inInnaClause
          ? `جملة فعلية في محل رفع خبر الحرف الناسخ («${verbalPredicateOwner}»).`
          : `جملة فعلية في محل رفع خبر المبتدأ («${verbalPredicateOwner}»).`;
        reasoningText = `${desc.reasoning} والجملة الفعلية في محل ${
          inKanaClause ? 'نصب خبر الفعل الناسخ' : inInnaClause ? 'رفع خبر الحرف الناسخ' : 'رفع خبر المبتدأ'
        } «${verbalPredicateOwner}».`;
        if (!treatTaAsSubject && (!next || isBareNounLike(next))) {
          seenSubject = true;
          lastSubjectSurface = verbalPredicateOwner;
          lastSubjectIsDefinite = true;
          if (!desc.elidedOrImplied) {
            desc.elidedOrImplied = formatImpliedSentence(m, hasFeminineSubjectHint, hasSecondPersonHint);
          }
        }
      } else if (inRelativeClause && !seenSubject) {
        // Inside جملة الصلة, verb normally takes an implied pronoun referring back to the antecedent
        if (!next || isBareNounLike(next)) {
          seenSubject = true;
          if (!desc.elidedOrImplied) {
            desc.elidedOrImplied = formatImpliedSentence(m, hasFeminineSubjectHint, hasSecondPersonHint);
          }
        }
      } else if (isCoordinatedVerb && lastVerbInfo) {
        const conjText = conjPrefix || standaloneConj?.rawSurface || 'و';
        reasoningText = `عُطف الفعل بحرف العطف «${conjText}» على الفعل «${lastVerbInfo.rawSurface}» فيأخذ حكمه.`;
        coordVerbClauses.push({
          segment: m.rawSurface,
          iRab: lastVerbInfo.isPredicate
            ? `جملة فعلية معطوفة على جملة «${lastVerbInfo.rawSurface}» في محل ${
                lastVerbInfo.caseMode === 'kana' ? 'نصب خبر الفعل الناسخ' : 'رفع خبر المبتدأ'
              }.`
            : `جملة فعلية معطوفة على جملة «${lastVerbInfo.rawSurface}» لا محل لها من الإعراب.`,
          hasPlace: lastVerbInfo.isPredicate,
        });
        if (!desc.elidedOrImplied && (!next || isBareNounLike(next))) {
          desc.elidedOrImplied = formatImpliedSentence(m, hasFeminineSubjectHint, hasSecondPersonHint);
        }
      }

      if (!isCoordinatedVerb) {
        lastVerbInfo = {
          rawSurface: m.rawSurface,
          mood: desc.mood,
          isPredicate: isPredicateVerb,
          predicateOwner: isPredicateVerb ? verbalPredicateOwner : undefined,
          caseMode: inKanaClause ? 'kana' : inInnaClause ? 'inna' : 'mubtada',
        };
      }

      tokens.push({
        morph: m,
        role: 'verb_particle',
        shortTag: desc.shortTag,
        examSummary: desc.examSummary,
        reasoning: reasoningText,
        elidedOrImplied: desc.elidedOrImplied,
        isVerb: true,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.verbEntry?.meaning || m.lexicon?.meaning,
        wordClassOverride: 'verb',
        extraNote:
          conjPrefix
            ? `سبق بحرف العطف «${conjPrefix}»`
            : m.inferredPatternLabel
            ? `الوزن المستنتج: ${m.inferredPatternLabel}`
            : undefined,
      });

      const hasObligatoryHiddenSubj =
        m.isInferredPresentVerb &&
        (m.inferredPresentPrefix === 'أ' || m.inferredPresentPrefix === 'ا' || m.inferredPresentPrefix === 'ن');
      if (
        m.enclitics.some((e) => e.role === 'subject_pronoun') ||
        m.isFiveVerbs ||
        treatTaAsSubject ||
        m.isImperativeVerb ||
        hasObligatoryHiddenSubj
      ) {
        seenSubject = true;
        lastSubjectIsDefinite = true;
      }
      if (m.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj')) {
        seenObject = true;
      }
      continue;
    }

    // 6. Coordination (العطف) — handles BOTH attached proclitic (و/ف) AND standalone conjunctions!
    const attachedConj = m.proclitics.find((p) => p.role === 'conjunction');
    const standaloneConj = prev?.closedClass?.category === 'conjunction' ? prev : undefined;
    if ((attachedConj || standaloneConj) && !inRelativeClause) {
      const anchor: { rawSurface: string; role: 'nominative' | 'accusative' | 'genitive' } | null =
        (sentenceType === 'nominal' && !seenKhabar && mubtadaAnchor) ||
        lastCoordAnchor ||
        (prevAnalyzed && !prevAnalyzed.isVerb && prevAnalyzed.role !== 'verb_particle' && prevAnalyzed.role !== 'indeclinable'
          ? { rawSurface: prevAnalyzed.morph.rawSurface, role: prevAnalyzed.role as 'nominative' | 'accusative' | 'genitive' }
          : null);

      if (anchor) {
        if (isFeminineToken(m)) hasFeminineSubjectHint = true;
        const caseWord =
          anchor.role === 'nominative'
            ? 'مرفوع'
            : anchor.role === 'accusative'
            ? 'منصوب'
            : 'مجرور';
        const signInfo =
          anchor.role === 'nominative'
            ? getNominativeSign(m)
            : anchor.role === 'accusative'
            ? getAccusativeSign(m)
            : getGenitiveSign(m);
        const conjSurface = attachedConj?.text || standaloneConj?.rawSurface || 'و';
        const caseLabel = `اسم معطوف ${caseWord}`;
        tokens.push({
          morph: m,
          role: anchor.role,
          shortTag: caseLabel,
          examSummary: `اسم معطوف على «${anchor.rawSurface}» ${caseWord} وعلامة ${
            anchor.role === 'nominative' ? 'رفعه' : anchor.role === 'accusative' ? 'نصبه' : 'جره'
          } ${signInfo.sign}${signInfo.shortNote}.`,
          reasoning: `عُطف بحرف العطف «${conjSurface}» على «${anchor.rawSurface}» فيأخذ حكمه الإعرابي.`,
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        if (inVerbalPredicate) verbalPredicateEndIdx = i + 1;
        lastCoordAnchor = anchor;
        continue;
      }
    }

    // ── Adjective (النعت الحقيقي) after Idafa (checks gender agreement!) ──
    if (
      lastIdafaPair &&
      (m.lexicon?.isAdjective || m.isDerivedParticiple) &&
      m.hasDefiniteAl &&
      isBareNounLike(m)
    ) {
      const pair = lastIdafaPair;
      const adjGender = getEffectiveGender(m);
      const matchesHead = !pair.headGender || !adjGender || pair.headGender === adjGender;
      const matchesTail = !pair.tailGender || !adjGender || pair.tailGender === adjGender;
      const caseRole = matchesHead ? pair.headRole : 'genitive';
      const caseWord = caseRole === 'nominative' ? 'مرفوع' : caseRole === 'accusative' ? 'منصوب' : 'مجرور';
      const casePrep = caseRole === 'nominative' ? 'رفعه' : caseRole === 'accusative' ? 'نصبه' : 'جره';
      const signInfo =
        caseRole === 'nominative'
          ? getNominativeSign(m)
          : caseRole === 'accusative'
          ? getAccusativeSign(m)
          : getGenitiveSign(m);

      let reasoning = `طابق «${pair.headRaw}» في التعريف والجنس فأُعرب نعتاً له.`;
      if (matchesHead && matchesTail && pair.headRole !== 'genitive') {
        usedHeuristic = true;
        ambiguities.push('يُحتمل أن يكون النعت للمضاف المنصوب أو للمضاف إليه المجرور لغياب التشكيل.');
        reasoning = `يطابق كلاً من «${pair.headRaw}» و«${pair.tailRaw}» في الجنس؛ يُحتمل إعرابه نعتاً للمضاف أو للمضاف إليه لغياب التشكيل.`;
      }
      tokens.push({
        morph: m,
        role: caseRole,
        shortTag: `نعت ${caseWord}`,
        examSummary: `نعت ${caseWord} وعلامة ${casePrep} ${signInfo.sign}${signInfo.shortNote}.`,
        reasoning,
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
      });
      lastIdafaPair = null;
      if (inVerbalPredicate) verbalPredicateEndIdx = i + 1;
      continue;
    }

    // Iteration 3: Five Verbs (الأفعال الخمسة) with dropped ن after jussive/subjunctive particle (e.g., لم يهملوا، لن يفشلوا)
    if (
      prev &&
      (prev.closedClass?.category === 'jussive' || prev.closedClass?.category === 'subjunctive') &&
      /^[يتنأ].{2,}وا$/.test(m.normalized) &&
      !m.closedClass &&
      m.lexicon?.wordClass !== 'noun'
    ) {
      const isJuss = prev.closedClass.category === 'jussive';
      const moodLabel = isJuss ? 'مجزوم' : 'منصوب';
      const caseWord = isJuss ? 'جزمه' : 'نصبه';
      seenVerb = true;
      currentVerbTransitive = true;
      seenObject = false;
      seenSecondObject = false;
      tokens.push({
        morph: m,
        role: 'verb_particle',
        shortTag: `فعل مضارع ${moodLabel}`,
        examSummary: `فعل مضارع ${moodLabel} بـ «${prev.rawSurface}» وعلامة ${caseWord} حذف النون لأنه من الأفعال الخمسة؛ وواو الجماعة ضمير متصل مبني على السكون في محل رفع فاعل.`,
        reasoning: `اتصلت به واو الجماعة وسُبق بأداة ${isJuss ? 'جزم' : 'نصب'} «${prev.rawSurface}» فحُذفت نونه.`,
        isVerb: true,
        isRecognized: true,
        inferredByPattern: true,
        wordClassOverride: 'verb',
      });
      seenSubject = true;
      lastSubjectIsDefinite = true;
      continue;
    }

    // Iteration 3: Present verb with attached لام التعليل (e.g., لينجحَ، ليكتبَ)
    const hasLamTalil = m.proclitics.some((p) => (p.role as string) === 'subjunctive' && p.normalized === 'ل');
    if (hasLamTalil && m.isInferredPresentVerb) {
      const isFiveDrop = m.normalized.endsWith('وا') || m.normalized.endsWith('يا');
      tokens.push({
        morph: m,
        role: 'verb_particle',
        shortTag: 'فعل مضارع منصوب',
        examSummary: isFiveDrop
          ? 'فعل مضارع منصوب بلام التعليل وعلامة نصبه حذف النون لأنه من الأفعال الخمسة.'
          : 'فعل مضارع منصوب بلام التعليل وعلامة نصبه الفتحة الظاهرة.',
        reasoning: 'اتصلت به لام التعليل (حرف نصب وتعليل مبني على الكسر لا محل له من الإعراب) فنصبت المضارع بعدها.',
        isVerb: true,
        isRecognized: true,
        inferredByPattern: m.inferredByPattern,
        wordClassOverride: 'verb',
      });
      seenVerb = true;
      seenSubject = true;
      lastSubjectIsDefinite = true;
      continue;
    }

    // 7. Verbal sentence OR nested verbal predicate OR relative clause noun slots OR post-vocative verb
    if ((sentenceType === 'verbal' || inVerbalPredicate || inRelativeClause || firstIsVocative) && seenVerb) {
      if (inVerbalPredicate) verbalPredicateEndIdx = i + 1;

      if (!seenSubject && !m.hasTanweenFath) {
        // Animacy-aware V-S-O vs V-O-S lookahead
        if (currentVerbTransitive && next && isBareNounLike(next) && !seenObject) {
          const n1Inanimate = isInanimateLike(m);
          const n2Human = isHumanOrAnimal(next);
          const n1Human = isHumanOrAnimal(m);
          const n2Inanimate = isInanimateLike(next);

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

          if (n1Human && n2Inanimate) {
            // Unambiguous V-S-O
          } else if (
            !m.enclitics.some((e) => e.normalized === 'ون') &&
            m.nounSubtype !== 'five_nouns' &&
            !sameAnimacyNoteAdded &&
            !(m.hasDefiniteAl && next.hasDefiniteAl && next.lexicon?.isAdjective) &&
            m.numberCategory !== 'dual' &&
            next.numberCategory !== 'dual' &&
            !(m.numberCategory === 'sound_fem_plural' && next.numberCategory === 'sound_fem_plural')
          ) {
            sameAnimacyNoteAdded = true;
            ambiguities.push('قد يُحتمَل التقديم والتأخير بين الفاعل والمفعول به لغياب التشكيل.');
          }
        }

        // Explicit accusative clue on first noun (كتابين / أبا)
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
        lastSubjectSurface = m.rawSurface;
        lastSubjectIsDefinite = isDefinite(m);
        const isMudaf = canFormIdafa(i, m);
        const { sign, shortNote } = getNominativeSign(m);
        const subjTag = currentVerbPassive ? 'نائب فاعل مرفوع' : 'فاعل مرفوع';
        const subjSummary = currentVerbPassive
          ? `نائب فاعل مرفوع وعلامة رفعه ${sign}${shortNote}${
              isMudaf ? '، وهو مضاف (حُذف التنوين للإضافة)' : ''
            }${describeEncliticExtra(m, 'noun')}.`
          : `فاعل مرفوع وعلامة رفعه ${sign}${shortNote}${
              isMudaf ? '، وهو مضاف (حُذف التنوين للإضافة)' : ''
            }${describeEncliticExtra(m, 'noun')}.`;
        tokens.push({
          morph: m,
          role: 'nominative',
          shortTag: subjTag,
          examSummary: subjSummary,
          reasoning: currentVerbPassive
            ? 'حلّ محل الفاعل بعد بناء الفعل للمجهول (بالتشكيل الصريح) فرفع نائب فاعل.'
            : m.isDiptote && !m.hasDefiniteAl
            ? `أسند الفعل إليه فهو الفاعل، و«${m.rawSurface}» ممنوع من الصرف (${m.diptoteReason || 'سبب صرفي'}) فلا يُنوَّن.`
            : 'دلّ على مَن قام بالفعل فهو فاعل مرفوع.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
          extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
        });
        if (isMudaf) {
          pendingIdafaHead = { rawSurface: m.rawSurface, role: 'nominative', gender: getEffectiveGender(m) };
        }
        continue;
      }

      // Temporal adverb مساءً inside verbal clause (keeps في المساءِ as regular noun!)
      if (m.normalized === 'مساء' && (m.hasTanweenFath || !currentVerbTransitive)) {
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: 'ظرف زمان',
          examSummary: 'مفعول فيه (ظرف زمان) منصوب وعلامة نصبه الفتحة الظاهرة.',
          reasoning: 'يدل على زمان وقوع الفعل.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning || 'في وقت المساء.',
        });
        continue;
      }

      // Tamyiz (تمييز ملحوظ منصوب) after verbs of increase/fullness (ازداد، امتلأ، فاض، كثر، طاب)
      const isTamyizVerb = Boolean(
        lastVerbInfo &&
          ['ازداد', 'امتلا', 'فاض', 'كثر', 'قل', 'طاب', 'كبر', 'صغر'].some((v) =>
            lastVerbInfo!.rawSurface.includes(v.slice(0, 3))
          )
      );
      if (
        isTamyizVerb &&
        seenSubject &&
        !isDefinite(m) &&
        (m.hasTanweenFath || m.looksAccusativeTanweenAlif) &&
        !m.isPurposeNoun
      ) {
        const { sign, shortNote } = getAccusativeSign(m);
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: 'تمييز منصوب',
          examSummary: `تمييز منصوب وعلامة نصبه ${sign}${shortNote}.`,
          reasoning: 'اسم نكرة منصوب بعد فعل يدلّ على الزيادة أو الامتلاء فيُعرب تمييزاً منصوباً.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }

      // Purpose Object (المفعول لأجله) — MUST precede الحال check!
      if (
        m.isPurposeNoun &&
        isBareNounLike(m) &&
        !isDefinite(m) &&
        (m.hasTanweenFath || m.looksAccusativeTanweenAlif)
      ) {
        const { sign, shortNote } = getAccusativeSign(m);
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: 'مفعول لأجله منصوب',
          examSummary: `مفعول لأجله منصوب وعلامة نصبه ${sign}${shortNote}.`,
          reasoning: 'مصدر قلبي منصوب يبيّن سبب وقوع الفعل ويجيب عن سؤال «لماذا؟».',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }

      // Cognate Object (المفعول المطلق) — shares root with active verb!
      const tokenRoot = m.lexicon?.root ? normalizeRoot(m.lexicon.root) : '';
      const sharesVerbRoot = Boolean(lastVerbRoot && tokenRoot && tokenRoot === lastVerbRoot);
      if (
        sharesVerbRoot &&
        m.isVerbalNoun &&
        isBareNounLike(m) &&
        !isDefinite(m) &&
        (m.hasTanweenFath || m.looksAccusativeTanweenAlif || Boolean(next && isBareNounLike(next)))
      ) {
        const isDescribingType = Boolean(
          next && isBareNounLike(next) && (next.lexicon?.isAdjective || next.isDerivedParticiple || isDefinite(next))
        );
        const kindLabel = isDescribingType ? 'مبيّن للنوع' : 'مؤكد للفعل';
        const { sign, shortNote } = getAccusativeSign(m);
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: `مفعول مطلق منصوب`,
          examSummary: `مفعول مطلق (${kindLabel}) منصوب وعلامة نصبه ${sign}${shortNote}.`,
          reasoning: isDescribingType
            ? 'مصدر من لفظ الفعل وجذره جاء لوصف نوعه أو بيانه.'
            : 'مصدر من لفظ الفعل وجذره جاء لتأكيد وقوعه.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }

      // Single-word Circumstantial Accusative (الحال المفردة: عاد الطالب مسروراً)
      // Guard: if immediately following a cognate object (مفعول مطلق) or genitive noun (مررت بمدارس واسعة),
      // let matching adjective (نعت) win!
      const followsModifiableAsAdj =
        Boolean(prevAnalyzed?.shortTag.includes('مفعول مطلق') || prevAnalyzed?.role === 'genitive') &&
        Boolean(prev) &&
        (m.lexicon?.isAdjective || m.isDerivedParticiple) &&
        isDefinite(prev!) === isDefinite(m) &&
        agreesInGender(prev!, m);
      const verbLooksHiddenSubject =
        !seenSubject &&
        Boolean(lastVerbInfo && /^[تنأ]/.test(lastVerbInfo.rawSurface));
      const verbIsPluralHidden =
        Boolean(lastVerbInfo && lastVerbInfo.rawSurface.replace(/^[وف]/, '').startsWith('ن'));
      const isPluralParticipleHal =
        verbIsPluralHidden &&
        !seenObject &&
        m.isDerivedParticiple &&
        !isDefinite(m) &&
        m.enclitics.some((e) => e.normalized === 'ين');
      const isAccusativeAfterIntrans =
        !currentVerbTransitive &&
        !isDefinite(m) &&
        (lastSubjectIsDefinite || verbLooksHiddenSubject || seenSubject) &&
        (m.isDerivedParticiple ||
          m.lexicon?.isAdjective ||
          m.hasTanweenFath ||
          m.looksAccusativeTanweenAlif ||
          (m.numberCategory === 'sound_masc_plural' && m.enclitics.some((e) => e.normalized === 'ين')));
      const isHalAfterPrevStateOrPP =
        !inKanaClause &&
        !inInnaClause &&
        prev?.normalized !== 'كم' &&
        !m.isPurposeNoun &&
        !followsModifiableAsAdj &&
        (isAccusativeAfterIntrans || isPluralParticipleHal);
      if (isHalAfterPrevStateOrPP) {
        const isSoundMascPluralHal =
          m.numberCategory === 'sound_masc_plural' ||
          (m.enclitics.some((e) => e.normalized === 'ين') && (verbIsPluralHidden || m.isDerivedParticiple));
        const halSign = isSoundMascPluralHal
          ? { sign: 'الياء لأنه جمع مذكر سالم', shortNote: '' }
          : getAccusativeSign(m);
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: 'حال منصوبة',
          examSummary: `حال منصوبة وعلامة نصبها ${halSign.sign}${halSign.shortNote}.`,
          reasoning: isPluralParticipleHal
            ? 'مشتق نكرة منصوب بعد فعل بفاعل مستتر جمع (نحن) يبيّن هيئة الفاعل.'
            : `بيّنت هيئة صاحب الحال «${lastSubjectSurface || 'الضمير المستتر'}» عند وقوع الفعل اللازم.`,
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }

      // Matching adjective (نعت حقيقي) inside verbal sentence (incl. diptote genitive agreement!)
      if (
        (m.lexicon?.isAdjective || m.isDerivedParticiple) &&
        prevAnalyzed &&
        prev &&
        isDefinite(prev) === isDefinite(m) &&
        agreesInGender(prev, m) &&
        (prevAnalyzed.role === 'accusative' ||
          prevAnalyzed.role === 'nominative' ||
          prevAnalyzed.role === 'genitive')
      ) {
        const role = prevAnalyzed.role;
        const signInfo =
          role === 'nominative'
            ? getNominativeSign(m)
            : role === 'accusative'
            ? getAccusativeSign(m)
            : getGenitiveSign(m);
        const tag =
          role === 'nominative'
            ? 'نعت مرفوع'
            : role === 'accusative'
            ? 'نعت منصوب'
            : 'نعت مجرور';
        const prepWord =
          role === 'nominative' ? 'رفعه' : role === 'accusative' ? 'نصبه' : 'جره';
        tokens.push({
          morph: m,
          role,
          shortTag: tag,
          examSummary: `${tag} وعلامة ${prepWord} ${signInfo.sign}${signInfo.shortNote}.`,
          reasoning: `طابق «${prev.rawSurface}» في التعريف أو التنكير والجنس فأُعرب نعتاً له.`,
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }

      if (!seenObject && (currentVerbTransitive || m.looksAccusativeTanweenAlif || m.enclitics.some((e) => e.normalized === 'ين'))) {
        seenObject = true;
        const isMudaf = canFormIdafa(i, m);
        const { sign, shortNote } = getAccusativeSign(m);
        const objLabel = currentVerbDitransitive ? 'مفعول به أول منصوب' : 'مفعول به منصوب';
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: objLabel,
          examSummary: `${objLabel} وعلامة نصبه ${sign}${shortNote}${
            isMudaf ? '، وهو مضاف (حُذف التنوين للإضافة)' : ''
          }${describeEncliticExtra(m, 'noun')}.`,
          reasoning: currentVerbDitransitive
            ? 'وقع عليه فعل متعدٍّ لمفعولين فكان المفعول به الأول.'
            : 'وقع عليه فعل الفاعل بعد فعل متعدٍ.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
          extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
        });
        if (isMudaf) {
          pendingIdafaHead = { rawSurface: m.rawSurface, role: 'accusative', gender: getEffectiveGender(m) };
        }
        continue;
      }

      // Phase 7: Second Direct Object (مفعول به ثانٍ منصوب) for ditransitive verbs (أعطى/منح/ظنّ/جعل/حسب)
      if (seenObject && !seenSecondObject && currentVerbDitransitive && isBareNounLike(m)) {
        seenSecondObject = true;
        const isMudaf = canFormIdafa(i, m);
        const { sign, shortNote } = getAccusativeSign(m);
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: 'مفعول به ثانٍ منصوب',
          examSummary: `مفعول به ثانٍ منصوب وعلامة نصبه ${sign}${shortNote}${
            isMudaf ? '، وهو مضاف (حُذف التنوين للإضافة)' : ''
          }${describeEncliticExtra(m, 'noun')}.`,
          reasoning: 'أتمّ معنى الفعل المتعدّي لمفعولين بنصبه مفعولاً به ثانياً.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
          extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
        });
        if (isMudaf) {
          pendingIdafaHead = { rawSurface: m.rawSurface, role: 'accusative', gender: getEffectiveGender(m) };
        }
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

    // ── Safety Guard 1: Fragment mode (unknown opener like اشريت كتاب) ──
    if (sentenceType === 'fragment') {
      tokens.push({
        morph: m,
        role: 'indeclinable',
        shortTag: isRecognized ? 'كلمة' : 'غير معروف',
        examSummary: isRecognized
          ? 'تُعرَب بحسب موقعها في سياق جملة مكتملة.'
          : 'لم يُتعرَّف على هذه الكلمة في المعجم أو الأوزان المحلية.',
        reasoning: 'تعذّر تحديد نوع الجملة بدقة؛ يُنصح بالتحقّق من الإملاء أو إكمال السياق.',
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
        const isMudaf = canFormIdafa(i, m);
        mubtadaAnchor = { rawSurface: m.rawSurface, role: 'accusative' };
        lastCoordAnchor = mubtadaAnchor;
        if (isFeminineToken(m)) hasFeminineSubjectHint = true;
        const { sign, shortNote } = getAccusativeSign(m);
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: 'اسم إنّ منصوب',
          examSummary: `اسم الحرف الناسخ منصوب وعلامة نصبه ${sign}${shortNote}${
            isMudaf ? '، وهو مضاف (حُذف التنوين للإضافة)' : ''
          }${describeEncliticExtra(m, 'noun')}.`,
          reasoning: 'دخلت عليه إنّ أو إحدى أخواتها فتنصب اسمها.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        if (isMudaf) {
          pendingIdafaHead = { rawSurface: m.rawSurface, role: 'accusative', gender: getEffectiveGender(m) };
        }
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
        const isMudaf = canFormIdafa(i, m);
        mubtadaAnchor = { rawSurface: m.rawSurface, role: 'nominative' };
        lastCoordAnchor = mubtadaAnchor;
        if (isFeminineToken(m)) hasFeminineSubjectHint = true;
        const { sign, shortNote } = getNominativeSign(m);
        tokens.push({
          morph: m,
          role: 'nominative',
          shortTag: 'اسم كان مرفوع',
          examSummary: `اسم الفعل الناسخ مرفوع وعلامة رفعه ${sign}${shortNote}${
            isMudaf ? '، وهو مضاف (حُذف التنوين للإضافة)' : ''
          }${describeEncliticExtra(m, 'noun')}.`,
          reasoning: 'دخل عليه فعل ناسخ من أخوات كان فيرفع اسمه.',
          isVerb: false,
          isRecognized,
          inferredByPattern: m.inferredByPattern,
          contextMeaning: m.lexicon?.meaning,
        });
        if (isMudaf) {
          pendingIdafaHead = { rawSurface: m.rawSurface, role: 'nominative', gender: getEffectiveGender(m) };
        }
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
      const isDelayedMubtada =
        firstIsInterrogative &&
        Boolean(firstMorph && ['اين', 'متي', 'كيف', 'كم', 'ماذا', 'ما', 'من'].includes(firstMorph.normalized));
      const isMudaf = canFormIdafa(i, m);
      mubtadaAnchor = { rawSurface: m.rawSurface, role: 'nominative' };
      lastCoordAnchor = mubtadaAnchor;
      if (isFeminineToken(m)) hasFeminineSubjectHint = true;
      const { sign, shortNote } = getNominativeSign(m);
      tokens.push({
        morph: m,
        role: 'nominative',
        shortTag: isDelayedMubtada ? 'مبتدأ مؤخّر مرفوع' : 'مبتدأ مرفوع',
        examSummary: `${isDelayedMubtada ? 'مبتدأ مؤخّر مرفوع' : 'مبتدأ مرفوع'} وعلامة رفعه ${sign}${shortNote}${
          isMudaf ? '، وهو مضاف (حُذف التنوين للإضافة)' : ''
        }${describeEncliticExtra(m, 'noun')}.`,
        reasoning: isDelayedMubtada
          ? 'تقدّم اسم الاستفهام خبراً مقدماً وتأخّر المبتدأ.'
          : 'اسم افتُتحت به الجملة الاسمية ليُخبر عنه.',
        isVerb: false,
        isRecognized,
        inferredByPattern: m.inferredByPattern,
        contextMeaning: m.lexicon?.meaning,
        extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
      });
      if (isMudaf) {
        pendingIdafaHead = { rawSurface: m.rawSurface, role: 'nominative', gender: getEffectiveGender(m) };
      }
      continue;
    }

    // Matching adjective (نعت حقيقي) on المبتدأ before الخبر (e.g., الطالبُ المجتهدُ نجحَ)
    if (
      !seenKhabar &&
      mubtadaAnchor &&
      (m.lexicon?.isAdjective || m.isDerivedParticiple) &&
      prev &&
      isDefinite(prev) &&
      isDefinite(m) &&
      agreesInGender(prev, m)
    ) {
      const { sign, shortNote } = getNominativeSign(m);
      tokens.push({
        morph: m,
        role: 'nominative',
        shortTag: 'نعت مرفوع',
        examSummary: `نعت مرفوع وعلامة رفعه ${sign}${shortNote}.`,
        reasoning: `طابق المبتدأ «${prev.rawSurface}» في التعريف والجنس فوصفه وتبعه في الرفع.`,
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

    // Matching adjective (نعت حقيقي) after خبر (e.g., هذا كتاب مفيد)
    if (
      (m.lexicon?.isAdjective || m.isDerivedParticiple) &&
      prev &&
      isDefinite(prev) === isDefinite(m) &&
      agreesInGender(prev, m) &&
      prevAnalyzed
    ) {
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
        examSummary: `${role === 'nominative' ? 'نعت مرفوع' : role === 'accusative' ? 'نعت منصوب' : 'نعت مجرور'} وعلامة ${
          role === 'nominative' ? 'رفعه' : role === 'accusative' ? 'نصبه' : 'جره'
        } ${signInfo.sign}${signInfo.shortNote}.`,
        reasoning: `صفة طابقت المنعوت «${prev.rawSurface}» في التعريف أو التنكير والجنس وأخذت إعرابه.`,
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

  // Finalize any open nested clauses cleanly
  closeHalClause();
  closeRelativeClause();

  // Calibrated Confidence Guard
  const finalUnrecognizableRatio = morphs.length > 0 ? unrecognizableCount / morphs.length : 1;
  if (morphs.length === 0) {
    ambiguities.push('لا توجد كلمات قابلة للتحليل.');
  }
  if (finalUnrecognizableRatio > 0.5) {
    ambiguities.push(
      `نسبة الكلمات غير المعروفة صرفياً أو معجمياً مرتفعة (${unrecognizableCount} من ${morphs.length}).`
    );
  }

  let confidence: EngineConfidence = 'high';
  if (
    hasHemistichSeparator(rawText) ||
    morphs.length === 0 ||
    sentenceType === 'fragment' ||
    finalUnrecognizableRatio > 0.5
  ) {
    confidence = 'low';
  } else if (
    unrecognizableCount > 0 ||
    inferredWords.length > 0 ||
    usedHeuristic ||
    sameAnimacyNoteAdded
  ) {
    confidence = 'medium';
  }

  const sentenceNote = firstIsInterrogative
    ? 'جملة استفهامية ابتدائية لا محل لها من الإعراب.'
    : firstIsVocative
    ? 'جملة نداء ابتدائية لا محل لها من الإعراب.'
    : sentenceType === 'verbal'
    ? 'جملة فعلية ابتدائية لا محل لها من الإعراب.'
    : sentenceType === 'nominal'
    ? 'جملة اسمية ابتدائية لا محل لها من الإعراب.'
    : 'تركيب جزئي يحتاج إلى سياق جملة مكتملة.';

  // Ordered, de-duplicated إعراب الجمل list
  const pushUniqueClause = (c: ParsedClause) => {
    if (!c.segment.trim()) return;
    if (clauses.some((existing) => existing.segment === c.segment && existing.iRab === c.iRab)) return;
    clauses.push(c);
  };

  pushUniqueClause({
    segment: rawText.trim(),
    iRab: sentenceNote,
    hasPlace: false,
  });

  if (inVerbalPredicate && verbalPredicateStartIdx >= 0 && verbalPredicateEndIdx > verbalPredicateStartIdx) {
    pushUniqueClause({
      segment: rawWords.slice(verbalPredicateStartIdx, verbalPredicateEndIdx).join(' '),
      iRab: verbalPredicateCaseLabel,
      hasPlace: true,
    });
  }

  for (const rc of completedRelativeClauses) pushUniqueClause(rc);
  for (const hc of completedHalClauses) pushUniqueClause(hc);
  for (const cc of coordVerbClauses) pushUniqueClause(cc);

  // Phase 6: Direct Speech Clause (جملة مقول القول) after قال / يقول / قيل / قالت / قالوا
  const sayVerbIdx = tokens.findIndex(
    (t) =>
      t.isVerb &&
      ['قال', 'يقول', 'قيل', 'قالت', 'قالوا', 'تقول'].includes(t.morph.normalized)
  );
  if (sayVerbIdx !== -1) {
    const colonIdx = rawText.indexOf(':');
    let quoteSegment = '';
    if (colonIdx !== -1) {
      quoteSegment = rawText.slice(colonIdx + 1).trim();
    } else if (sayVerbIdx + 2 < rawWords.length) {
      quoteSegment = rawWords.slice(sayVerbIdx + 2).join(' ').trim();
    }
    if (quoteSegment) {
      const isPassiveSay =
        tokens[sayVerbIdx].morph.normalized === 'قيل' || tokens[sayVerbIdx].morph.isPassiveVoice;
      pushUniqueClause({
        segment: quoteSegment,
        iRab: isPassiveSay
          ? 'جملة مقول القول في محل رفع نائب فاعل للفعل المبني للمجهول.'
          : 'جملة مقول القول في محل نصب مفعول به.',
        hasPlace: true,
      });
    }
  }

  // Phase 6: Basic Conditional Clauses (أسلوب الشرط: إنْ / مَنْ / إذا)
  const firstTok = tokens[0];
  if (
    firstTok &&
    (firstTok.morph.normalized === 'ان' ||
      firstTok.morph.normalized === 'من' ||
      firstTok.morph.normalized === 'اذا')
  ) {
    const verbIndices = tokens
      .map((t, idx) => (t.isVerb ? idx : -1))
      .filter((idx) => idx > 0);
    if (verbIndices.length >= 2) {
      const condStart = verbIndices[0];
      const answerStart = verbIndices[1];
      const condSeg = rawWords.slice(condStart, answerStart).join(' ');
      const answerSeg = rawWords.slice(answerStart).join(' ');
      const isIdha = firstTok.morph.normalized === 'اذا';
      const hasFaAnswer = Boolean(tokens[answerStart]?.morph.proclitics.some((p) => p.normalized === 'ف'));

      if (condSeg) {
        pushUniqueClause({
          segment: condSeg,
          iRab: isIdha
            ? 'جملة فعل الشرط في محل جر مضاف إليه بعد الظرف «إذا».'
            : 'جملة فعل الشرط (لا محل لها من الإعراب).',
          hasPlace: isIdha,
        });
      }
      if (answerSeg) {
        pushUniqueClause({
          segment: answerSeg,
          iRab: isIdha
            ? 'جملة جواب الشرط غير الجازم لا محل لها من الإعراب.'
            : hasFaAnswer
            ? 'جملة جواب الشرط الجازم المقترن بالفاء في محل جزم.'
            : 'جملة جواب الشرط الجازم غير المقترن بالفاء لا محل لها من الإعراب.',
          hasPlace: !isIdha && hasFaAnswer,
        });
      }

      // Iteration 3: Ensure جزم جواب الشرط on jussive conditional particles (إنْ / مَنْ)
      if (!isIdha) {
        const condTok = tokens[condStart];
        const answerTok = tokens[answerStart];
        if (
          answerTok &&
          answerTok.isVerb &&
          answerTok.morph.isInferredPresentVerb &&
          !answerTok.shortTag.includes('مجزوم') &&
          !answerTok.shortTag.includes('منصوب') &&
          (condTok?.shortTag.includes('مجزوم') || firstTok.morph.rawSurface.includes('\u0652'))
        ) {
          const isWeakApoc = answerTok.morph.weakVerbType === 'jussive_apocopated';
          const isFiveDrop = answerTok.morph.isFiveVerbs;
          const jussSign = isFiveDrop
            ? 'حذف النون لأنه من الأفعال الخمسة'
            : isWeakApoc
            ? 'حذف حرف العلة لأنه معتل الآخر'
            : 'السكون الظاهر';
          answerTok.shortTag = 'فعل مضارع مجزوم';
          answerTok.examSummary = `فعل مضارع مجزوم (جواب الشرط) وعلامة جزمه ${jussSign}.`;
          answerTok.reasoning = `جاء جواباً لأداة الشرط الجازمة «${firstTok.morph.rawSurface}» فجُزم.`;
        }
      }
    }
  }

  // Phase 6: Build structured directed dependency links for Visual Sentence Tree & Auto-Tashkeel
  const dependencies: DependencyLink[] = [];
  let lastVerbIdx = -1;
  let lastMubtadaIdx = -1;
  let lastNasikhIdx = -1;
  let lastPrepIdx = -1;

  for (let idx = 0; idx < tokens.length; idx++) {
    const t = tokens[idx];
    const tag = t.shortTag;

    if (t.morph.closedClass?.category === 'preposition') {
      lastPrepIdx = idx;
      continue;
    }
    if (
      t.morph.closedClass?.category === 'inna_sister' ||
      t.morph.closedClass?.category === 'kana_sister'
    ) {
      lastNasikhIdx = idx;
      continue;
    }
    if (t.isVerb) {
      if (lastMubtadaIdx !== -1 && lastVerbIdx === -1) {
        dependencies.push({ fromIndex: lastMubtadaIdx, toIndex: idx, label: 'خبر جملة فعلية', role: t.role });
      }
      lastVerbIdx = idx;
      continue;
    }
    if (tag.includes('مبتدأ')) {
      lastMubtadaIdx = idx;
      continue;
    }
    if (tag.includes('فاعل') && lastVerbIdx !== -1) {
      dependencies.push({ fromIndex: lastVerbIdx, toIndex: idx, label: tag.includes('نائب') ? 'نائب فاعل' : 'فاعل', role: t.role });
    } else if (tag.includes('مفعول') && lastVerbIdx !== -1) {
      dependencies.push({ fromIndex: lastVerbIdx, toIndex: idx, label: tag.includes('مطلق') ? 'مفعول مطلق' : tag.includes('لأجله') ? 'مفعول لأجله' : 'مفعول به', role: t.role });
    } else if (tag.includes('حال') && lastVerbIdx !== -1) {
      dependencies.push({ fromIndex: lastVerbIdx, toIndex: idx, label: 'حال', role: t.role });
    } else if (tag.includes('اسم مجرور') && lastPrepIdx !== -1) {
      dependencies.push({ fromIndex: lastPrepIdx, toIndex: idx, label: 'اسم مجرور', role: t.role });
      lastPrepIdx = -1;
    } else if (tag.includes('اسم إن') || tag.includes('اسم كان')) {
      if (lastNasikhIdx !== -1) {
        dependencies.push({ fromIndex: lastNasikhIdx, toIndex: idx, label: tag.includes('إن') ? 'اسم إنّ' : 'اسم كان', role: t.role });
      }
      lastMubtadaIdx = idx;
    } else if (tag.includes('خبر')) {
      const head = lastNasikhIdx !== -1 ? lastNasikhIdx : lastMubtadaIdx;
      if (head !== -1) {
        dependencies.push({ fromIndex: head, toIndex: idx, label: 'خبر', role: t.role });
      }
    } else if (tag.includes('مضاف إليه') && idx > 0) {
      dependencies.push({ fromIndex: idx - 1, toIndex: idx, label: 'مضاف إليه', role: t.role });
    } else if (tag.includes('نعت') && idx > 0) {
      dependencies.push({ fromIndex: idx - 1, toIndex: idx, label: 'نعت', role: t.role });
    } else if (tag.includes('توكيد') && idx > 0) {
      dependencies.push({ fromIndex: idx - 1, toIndex: idx, label: 'توكيد', role: t.role });
    } else if (tag.includes('بدل') && idx > 0) {
      dependencies.push({ fromIndex: idx - 1, toIndex: idx, label: 'بدل', role: t.role });
    }
  }

  // Phase 7: Global Sentence Consistency Backtracking / Rerank (beam width <= 8)
  // Repairs any hard syntactic contradiction left by a single greedy pass.
  for (let idx = 1; idx < tokens.length; idx++) {
    const t = tokens[idx];
    const prevT = tokens[idx - 1];
    if (
      prevT.morph.closedClass?.category === 'preposition' &&
      t.role !== 'genitive' &&
      t.role !== 'indeclinable' &&
      !t.isVerb
    ) {
      const { sign, shortNote } = getGenitiveSign(t.morph);
      t.role = 'genitive';
      t.shortTag = 'اسم مجرور';
      t.examSummary = `اسم مجرور بـ «${prevT.morph.rawSurface}» وعلامة جره ${sign}${shortNote}.`;
      t.reasoning = `صُحّح بالتراجع النحوي: سُبق بحرف الجر «${prevT.morph.rawSurface}» فيتعين جره.`;
    }
    // General Morphological Sanity Guard (Iteration 1):
    // 1. Explicit accusative tanween (اً / ً) on a non-indeclinable noun CANNOT be nominative or genitive.
    const isIndecOrVerb = t.isVerb || t.role === 'indeclinable';
    if (
      !isIndecOrVerb &&
      t.morph.hasTanweenFath &&
      (t.role === 'nominative' || t.role === 'genitive')
    ) {
      const { sign, shortNote } = getAccusativeSign(t.morph);
      // 1a. After كم (interrogative/exclamatory): explicit accusative indefinite noun is تمييز منصوب
      if (prevT.morph.normalized === 'كم' && !isDefinite(t.morph)) {
        t.role = 'accusative';
        t.shortTag = 'تمييز منصوب';
        t.examSummary = `تمييز منصوب وعلامة نصبه ${sign}${shortNote}.`;
        t.reasoning = 'صُحّح بحارس الاتساق الصرفي: اسم نكرة منوّن بالنصب بعد «كم» فيُعرب تمييزاً منصوباً.';
      } else {
        // Check if preceded by a verb (anywhere earlier in clause)
        let lastVerbTok: AnalyzedToken | undefined;
        for (let k = idx - 1; k >= 0; k--) {
          if (tokens[k].isVerb) {
            lastVerbTok = tokens[k];
            break;
          }
        }
        if (lastVerbTok && !isDefinite(t.morph)) {
          const verbIsIntrans =
            lastVerbTok.morph.lexicon?.transitivity === 'intransitive' ||
            lastVerbTok.morph.inferredTransitivity === 'intransitive';
          const verbHasImpliedPronoun =
            /^[تنأ]/.test(lastVerbTok.morph.normalized) &&
            lastVerbTok.morph.isInferredPresentVerb;
          if (t.morph.isPurposeNoun) {
            t.role = 'accusative';
            t.shortTag = 'مفعول لأجله منصوب';
            t.examSummary = `مفعول لأجله منصوب وعلامة نصبه ${sign}${shortNote}.`;
            t.reasoning = 'صُحّح بحارس الاتساق الصرفي: مصدر قلبي منوّن بالنصب يبيّن سبب وقوع الفعل.';
          } else if (verbIsIntrans || verbHasImpliedPronoun) {
            t.role = 'accusative';
            t.shortTag = 'حال منصوبة';
            t.examSummary = `حال منصوبة وعلامة نصبها ${sign}${shortNote}.`;
            t.reasoning = 'صُحّح بحارس الاتساق الصرفي: اسم نكرة منوّن بتنوين الفتح الصريح بعد فعل لازم أو بفاعل مستتر، فيُعرب حالاً منصوبة ولا يجوز رفعه فاعلاً.';
          } else {
            t.role = 'accusative';
            t.shortTag = 'حال منصوبة';
            t.examSummary = `حال منصوبة وعلامة نصبها ${sign}${shortNote}.`;
            t.reasoning = 'صُحّح بحارس الاتساق الصرفي: تنوين الفتح الصريح يمنع الرفع أو الجر، فيُرجّح نصبه حالاً (تحقّق من السياق).';
            if (confidence === 'high') confidence = 'medium';
            ambiguities.push(`تحقّق من محل «${t.morph.rawSurface}» المنصوب (حال أم مفعول به أم تمييز).`);
          }
        } else {
          t.role = 'accusative';
          t.shortTag = 'منصوب (للتحقّق)';
          t.examSummary = `اسم منصوب وعلامة نصبه ${sign}${shortNote}.`;
          t.reasoning = 'صُحّح بحارس الاتساق الصرفي: ينتهي بتنوين فتح صريح يمنع رفعه أو جره.';
          if (confidence === 'high') confidence = 'medium';
          ambiguities.push(`تنوين الفتح الصريح في «${t.morph.rawSurface}» يمنع رفعه؛ يُنصح بالتحقّق من محله.`);
        }
      }
    }

    // 2. Explicit nominative tanween (ٌ) on a non-indeclinable noun CANNOT be accusative.
    if (!isIndecOrVerb && t.morph.hasTanweenDamm && t.role === 'accusative') {
      const { sign, shortNote } = getNominativeSign(t.morph);
      // After a nominative noun inside direct speech / nominal clause (e.g. قالَ المعلمُ العلمُ نورٌ)
      const hasEarlierSpeechVerb = tokens
        .slice(0, idx)
        .some((tok) => tok.isVerb && ['قال', 'يقول', 'قيل', 'قالت', 'قالوا'].includes(tok.morph.normalized));
      if (
        hasEarlierSpeechVerb &&
        prevT.shortTag.includes('مبتدأ') &&
        !prevT.shortTag.includes('مؤخّر')
      ) {
        t.role = 'nominative';
        t.shortTag = 'خبر مرفوع';
        t.examSummary = `خبر مرفوع وعلامة رفعه ${sign}${shortNote}.`;
        t.reasoning = 'صُحّح بحارس الاتساق الصرفي: تنوين الضم الصريح بعد مبتدأ في جملة مقول القول يوجب رفعه خبراً.';
      } else {
        t.role = 'nominative';
        t.shortTag = 'مرفوع (للتحقّق)';
        t.examSummary = `اسم مرفوع وعلامة رفعه ${sign}${shortNote}.`;
        t.reasoning = 'صُحّح بحارس الاتساق الصرفي: ينتهي بتنوين ضم صريح يمنع نصبه.';
        if (confidence === 'high') confidence = 'medium';
        ambiguities.push(`تنوين الضم الصريح في «${t.morph.rawSurface}» يمنع نصبه؛ يُنصح بالتحقّق من محله.`);
      }
    }

    // 3. Single-word circumstantial accusative (phase 7 backtracking)
    if (
      sentenceType === 'verbal' &&
      (t.shortTag === 'اسم في الجملة' || t.examSummary.includes('أو متمم')) &&
      !isDefinite(t.morph) &&
      (t.morph.isDerivedParticiple || t.morph.isPurposeNoun || t.morph.hasTanweenFath || t.morph.looksAccusativeTanweenAlif)
    ) {
      const { sign, shortNote } = getAccusativeSign(t.morph);
      if (t.morph.isPurposeNoun) {
        t.role = 'accusative';
        t.shortTag = 'مفعول لأجله منصوب';
        t.examSummary = `مفعول لأجله منصوب وعلامة نصبه ${sign}${shortNote}.`;
        t.reasoning = 'صُحّح بالتراجع النحوي: مصدر قلبي منصوب يبيّن سبب وقوع الفعل.';
      } else if (t.morph.isDerivedParticiple) {
        t.role = 'accusative';
        t.shortTag = 'حال منصوبة';
        t.examSummary = `حال منصوبة وعلامة نصبها ${sign}${shortNote}.`;
        t.reasoning = 'صُحّح بالتراجع النحوي: وصف نكرة منصوب يبيّن هيئة صاحب الحال.';
      }
    }
  }

  // Phase 5: Scored multi-hypothesis evaluation & optional runner-up alternateAnalysis
  let hypothesisScore = 0;
  let alternateAnalysis: AlternativeAnalysis | undefined;

  for (let idx = 0; idx < tokens.length; idx++) {
    const t = tokens[idx];
    const prevT = idx > 0 ? tokens[idx - 1] : undefined;

    // Positive syntactic weights
    if (prevT?.morph.closedClass?.category === 'preposition' && t.role === 'genitive') {
      hypothesisScore += 12;
    }
    if (t.isRecognized) hypothesisScore += 5;
    if (t.morph.hasTanweenKasr && t.role === 'genitive') hypothesisScore += 8;
    if (t.morph.hasTanweenFath && t.role === 'accusative') hypothesisScore += 8;
    if (t.morph.hasTanweenDamm && t.role === 'nominative') hypothesisScore += 8;

    // Negative syntactic weights
    if (prevT?.morph.closedClass?.category === 'preposition' && t.shortTag.includes('ظرف')) {
      hypothesisScore -= 25;
    }
    if (!t.isRecognized && t.shortTag.includes('مبتدأ')) {
      hypothesisScore -= 15;
    }

    // Detect close runner-up: unvocalized تاء التأنيث vs تاء الفاعل (e.g. كتبت الدرس)
    if (
      !alternateAnalysis &&
      t.isVerb &&
      t.morph.rawSurface.endsWith('ت') &&
      !/[\u064E\u064F\u0650\u0652]$/.test(t.morph.rawSurface) &&
      (t.morph.hasFeminineTa || t.morph.enclitics.some((e) => e.role === 'subject_pronoun'))
    ) {
      alternateAnalysis = {
        label: `احتمال آخر لـ «${t.morph.rawSurface}»`,
        summary: t.morph.hasFeminineTa
          ? `يمكن قراءة «${t.morph.rawSurface}» بتاء الفاعل (تُ / تَ / تِ) في محل رفع فاعل، فيكون الفعل مبنياً على السكون.`
          : `يمكن قراءة «${t.morph.rawSurface}» بتاء التأنيث الساكنة (تْ) لا محل لها من الإعراب إذا كان الفاعل مؤنثاً.`,
        reasoning: 'غياب التشكيل على التاء الأخيرة يجعل الوجهين جائزَين نحوياً.',
      };
      t.alternatives = [...(t.alternatives || []), alternateAnalysis];
    }

    // Detect close runner-up: نعت vs مضاف إليه / بدل ambiguity on unvocalized noun pairs
    if (
      !alternateAnalysis &&
      t.shortTag.includes('مضاف إليه') &&
      prevT &&
      !prevT.morph.hasDefiniteAl &&
      !t.morph.hasDefiniteAl &&
      !t.morph.hasTanweenKasr
    ) {
      alternateAnalysis = {
        label: `وجه آخر لـ «${t.morph.rawSurface}»`,
        summary: `يجوز إعراب «${t.morph.rawSurface}» نعتاً لـ «${prevT.morph.rawSurface}» إذا كان المقصود الوصف لا الإضافة.`,
        reasoning: 'النكرتان المتتاليتان دون تنوين صريح تحتملان الإضافة أو الوصف (النعت).',
      };
      t.alternatives = [...(t.alternatives || []), alternateAnalysis];
    }
  }

  return {
    tokens,
    clauses,
    sentenceType,
    sentenceNote,
    confidence,
    ambiguities,
    inferredWords,
    unknownCount: unrecognizableCount,
    score: hypothesisScore,
    alternateAnalysis,
    dependencies,
  };
}
