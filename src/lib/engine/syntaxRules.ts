import type { GrammarRole } from '../../types/arrab';
import { hasHemistichSeparator } from '../arabicNormalize';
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
  unknownCount: number;
}

function getNominativeSign(m: MorphAnalysis): { sign: string; shortNote: string } {
  if (m.numberCategory === 'dual') {
    return { sign: 'الألف لأنه مثنى', shortNote: '' };
  }
  if (m.numberCategory === 'sound_masc_plural') {
    return { sign: 'الواو لأنه جمع مذكر سالم', shortNote: '' };
  }
  if (m.isDiptote && !m.hasDefiniteAl) {
    return {
      sign: 'الضمة الظاهرة',
      shortNote: ' (ممنوع من الصرف فلا يُنوَّن)',
    };
  }
  return { sign: 'الضمة الظاهرة', shortNote: '' };
}

function getAccusativeSign(m: MorphAnalysis): { sign: string; shortNote: string } {
  if (m.numberCategory === 'dual') {
    return { sign: 'الياء لأنه مثنى', shortNote: '' };
  }
  if (m.numberCategory === 'sound_masc_plural') {
    return { sign: 'الياء لأنه جمع مذكر سالم', shortNote: '' };
  }
  if (m.numberCategory === 'sound_fem_plural') {
    return { sign: 'الكسرة نيابة عن الفتحة لأنه جمع مؤنث سالم', shortNote: '' };
  }
  if (m.isDiptote && !m.hasDefiniteAl) {
    return {
      sign: 'الفتحة الظاهرة',
      shortNote: ' (ممنوع من الصرف فلا يُنوَّن)',
    };
  }
  return { sign: 'الفتحة الظاهرة', shortNote: '' };
}

function getGenitiveSign(
  m: MorphAnalysis,
  isMudaf = false
): { sign: string; shortNote: string } {
  if (m.numberCategory === 'dual') {
    return { sign: 'الياء لأنه مثنى', shortNote: '' };
  }
  if (m.numberCategory === 'sound_masc_plural') {
    return { sign: 'الياء لأنه جمع مذكر سالم', shortNote: '' };
  }
  if (m.isDiptote && !m.hasDefiniteAl && !isMudaf) {
    return {
      sign: 'الفتحة نيابة عن الكسرة لأنه ممنوع من الصرف',
      shortNote: '',
    };
  }
  return { sign: 'الكسرة الظاهرة', shortNote: '' };
}

function isDefinite(m: MorphAnalysis): boolean {
  if (m.hasDefiniteAl) return true;
  if (m.lexicon?.wordClass === 'proper_noun') return true;
  if (m.closedClass?.category === 'pronoun') return true;
  if (m.closedClass?.category === 'demonstrative') return true;
  if (m.closedClass?.category === 'relative') return true;
  if (m.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj')) return true;
  return false;
}

function isBareNounLike(m: MorphAnalysis): boolean {
  if (m.closedClass) return false;
  if (m.hasPrepositionPrefix) return false;
  if (m.isInferredPresentVerb) return false;
  if (m.lexicon?.wordClass === 'verb') return false;
  return true;
}

function describeEncliticExtra(m: MorphAnalysis, kind: 'noun' | 'verb'): string {
  const pronoun = m.enclitics.find((e) => e.role === 'pronoun_possessive_or_obj');
  if (!pronoun) return '';
  if (kind === 'verb') {
    return `؛ والضمير المتصل «${pronoun.text}» مبني في محل نصب مفعول به`;
  }
  return `؛ والضمير المتصل «${pronoun.text}» مبني في محل جر مضاف إليه`;
}

function isDualUseVerb(m: MorphAnalysis, tokenIndex: number, prevToken?: MorphAnalysis): boolean {
  if (!m.lexicon?.verbEntry) return false;
  if (m.hasDefiniteAl || m.hasPrepositionPrefix) return false;
  if (m.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj')) return false;
  if (prevToken?.closedClass?.category === 'preposition') return false;
  if (prevToken?.closedClass?.category === 'demonstrative') return false;
  if (prevToken?.closedClass?.category === 'inna_sister') return false;
  if (prevToken?.closedClass?.category === 'kana_sister') return false;
  // Bare form at sentence start (or after conjunction/subjunctive/jussive) acts as verb
  if (tokenIndex === 0) return true;
  if (
    prevToken?.closedClass &&
    ['conjunction', 'subjunctive', 'jussive', 'negation'].includes(prevToken.closedClass.category)
  ) {
    return true;
  }
  return false;
}

function splitInputWords(rawText: string): string[] {
  return rawText
    .replace(/[.,،؛:؟!«»"'()[\]{}<>]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

/**
 * Pure local syntax rule engine (Phase 1).
 * Never calls external APIs; strictly marks confidence low on ambiguity or poetry.
 */
export function analyzeSentenceSyntax(rawText: string): SyntaxAnalysisResult {
  const rawWords = splitInputWords(rawText);
  const morphs = rawWords.map((w) => analyzeMorphology(w));
  const ambiguities: string[] = [];

  if (hasHemistichSeparator(rawText)) {
    ambiguities.push('يبدو النص بيتاً شعرياً؛ يُفضّل عدم تطبيق قواعد النثر التلقائية عليه.');
  }

  let unknownCount = 0;
  for (let i = 0; i < morphs.length; i++) {
    const m = morphs[i];
    const recognized =
      Boolean(m.closedClass) ||
      Boolean(m.lexicon) ||
      m.isDiptote ||
      m.hasPrepositionPrefix ||
      m.hasDefiniteAl;
    if (!recognized) {
      unknownCount += 1;
    }
  }

  const trulyLexicalUnknown = morphs.filter(
    (m) => !m.closedClass && !m.lexicon && !m.isDiptote
  ).length;
  const unknownRatio = morphs.length > 0 ? trulyLexicalUnknown / morphs.length : 1;

  // Detect verbal vs nominal
  const firstMorph = morphs[0];
  const firstIsVerb =
    Boolean(firstMorph) &&
    !firstMorph.closedClass &&
    (firstMorph.isInferredPresentVerb ||
      firstMorph.lexicon?.wordClass === 'verb' ||
      isDualUseVerb(firstMorph, 0));

  const firstIsNegOrSubjOrJuss =
    firstMorph?.closedClass !== undefined &&
    ['subjunctive', 'jussive', 'negation'].includes(firstMorph.closedClass.category);

  const sentenceType: SyntaxAnalysisResult['sentenceType'] =
    firstIsVerb || (firstIsNegOrSubjOrJuss && morphs[1]?.isInferredPresentVerb)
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
  let consecutiveBareNounsAfterVerb = 0;
  let usedHeuristic = false;
  let currentVerbTransitive = false;
  let hasDemonstrativeSubject = false;

  for (let i = 0; i < morphs.length; i++) {
    const m = morphs[i];
    const prev = i > 0 ? morphs[i - 1] : undefined;
    const prevAnalyzed = i > 0 ? tokens[i - 1] : undefined;
    const isRecognized = Boolean(m.closedClass || m.lexicon || m.isDiptote);

    // 1. Standalone closed-class word (preposition, conjunction, pronoun, demonstrative, etc.)
    if (m.closedClass && !m.hasPrepositionPrefix) {
      const cc = m.closedClass;
      if (cc.category === 'preposition') {
        lastPrepLabel = m.rawSurface;
        tokens.push({
          morph: m,
          role: 'verb_particle',
          shortTag: cc.shortTag,
          examSummary: cc.examSummary,
          reasoning: cc.reasoning,
          isVerb: false,
          isRecognized: true,
          contextMeaning: cc.meaning,
          wordClassOverride: cc.wordClass,
        });
        continue;
      }

      if (cc.category === 'conjunction') {
        tokens.push({
          morph: m,
          role: 'verb_particle',
          shortTag: cc.shortTag,
          examSummary: cc.examSummary,
          reasoning: cc.reasoning,
          isVerb: false,
          isRecognized: true,
          contextMeaning: cc.meaning,
          wordClassOverride: cc.wordClass,
        });
        continue;
      }

      if (cc.category === 'inna_sister') {
        inInnaClause = true;
        seenMubtada = false;
        seenKhabar = false;
        tokens.push({
          morph: m,
          role: 'verb_particle',
          shortTag: cc.shortTag,
          examSummary: cc.examSummary,
          reasoning: cc.reasoning,
          isVerb: false,
          isRecognized: true,
          contextMeaning: cc.meaning,
          wordClassOverride: 'particle',
        });
        continue;
      }

      if (cc.category === 'kana_sister') {
        inKanaClause = true;
        seenMubtada = false;
        seenKhabar = false;
        tokens.push({
          morph: m,
          role: 'verb_particle',
          shortTag: cc.shortTag,
          examSummary: cc.examSummary,
          reasoning: cc.reasoning,
          isVerb: true,
          isRecognized: true,
          contextMeaning: cc.meaning,
          wordClassOverride: 'verb',
        });
        continue;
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
        contextMeaning: cc.meaning,
        wordClassOverride: cc.wordClass,
      });
      continue;
    }

    // 2. Proclitic preposition (e.g., بالمدرسة، للمدرسة، كالشمس)
    if (m.hasPrepositionPrefix) {
      const prepChar = m.proclitics.find((p) => p.role === 'preposition')?.normalized || 'ب';
      const prepName =
        prepChar === 'ب' ? 'الباء' : prepChar === 'ل' ? 'اللام' : 'الكاف';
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
        contextMeaning: m.lexicon?.meaning,
        extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
      });
      lastPrepLabel = null;
      consecutiveBareNounsAfterVerb = 0;
      continue;
    }

    // 3. After standalone preposition -> اسم مجرور
    if (lastPrepLabel) {
      const prepText = lastPrepLabel;
      const { sign, shortNote } = getGenitiveSign(m);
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
        contextMeaning: m.lexicon?.meaning,
        extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
      });
      lastPrepLabel = null;
      consecutiveBareNounsAfterVerb = 0;
      continue;
    }

    // 4. Verbs (past or inferred present)
    const dualVerb = isDualUseVerb(m, i, prev);
    const treatAsVerb =
      !m.hasDefiniteAl &&
      !m.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj' && m.lexicon?.wordClass === 'noun') &&
      (m.isInferredPresentVerb || m.lexicon?.wordClass === 'verb' || dualVerb);

    if (treatAsVerb) {
      seenVerb = true;
      currentVerbTransitive = dualVerb
        ? Boolean(m.lexicon?.verbEntry?.transitive)
        : Boolean(m.lexicon?.transitive);
      consecutiveBareNounsAfterVerb = 0;

      const hasObjPronoun = m.enclitics.some((e) => e.role === 'pronoun_possessive_or_obj');
      const hasSubjPronoun = m.enclitics.some((e) => e.role === 'subject_pronoun');
      const isSubj = prev?.closedClass?.category === 'subjunctive';
      const isJuss = prev?.closedClass?.category === 'jussive';

      if (m.isInferredPresentVerb) {
        const moodSummary = isSubj
          ? 'فعل مضارع منصوب وعلامة نصبه الفتحة الظاهرة'
          : isJuss
          ? 'فعل مضارع مجزوم وعلامة جزمه السكون'
          : 'فعل مضارع مرفوع وعلامة رفعه الضمة الظاهرة';
        const implied =
          !hasSubjPronoun && (i === morphs.length - 1 || hasObjPronoun)
            ? 'والفاعل ضمير مستتر تقديره هو/هي بحسب السياق.'
            : undefined;
        tokens.push({
          morph: m,
          role: 'verb_particle',
          shortTag: isSubj ? 'فعل مضارع منصوب' : isJuss ? 'فعل مضارع مجزوم' : 'فعل مضارع',
          examSummary: `${moodSummary}${describeEncliticExtra(m, 'verb')}.`,
          reasoning: isSubj
            ? 'سُبق الفعل المضارع بأداة نصب.'
            : isJuss
            ? 'سُبق الفعل المضارع بأداة جزم.'
            : 'تجرّد الفعل المضارع من الناصب والجازم.',
          elidedOrImplied: implied,
          isVerb: true,
          isRecognized,
          contextMeaning: m.lexicon?.verbEntry?.meaning || m.lexicon?.meaning,
          wordClassOverride: 'verb',
        });
      } else {
        const buildRule = hasSubjPronoun
          ? 'فعل ماضٍ مبني على الضم لاتصاله بواو الجماعة، والواو ضمير متصل في محل رفع فاعل'
          : 'فعل ماضٍ مبني على الفتح';
        const nextLooksLikeSubject = morphs[i + 1] && isBareNounLike(morphs[i + 1]);
        const implied =
          !hasSubjPronoun && !nextLooksLikeSubject
            ? 'والفاعل ضمير مستتر تقديره هو/هي بحسب السياق.'
            : undefined;
        tokens.push({
          morph: m,
          role: 'verb_particle',
          shortTag: 'فعل ماضٍ',
          examSummary: `${buildRule}${describeEncliticExtra(m, 'verb')}.`,
          reasoning: 'الفعل الماضي مبني دائماً، والأصل بناؤه على الفتح إذا لم يتصل بضمير رفع متحرك أو واو جماعة.',
          elidedOrImplied: implied,
          isVerb: true,
          isRecognized,
          contextMeaning: m.lexicon?.verbEntry?.meaning || m.lexicon?.meaning,
          wordClassOverride: 'verb',
        });
      }

      if (hasObjPronoun) {
        seenObject = true;
      }
      continue;
    }

    // 5. After conjunction -> عطف (match previous noun's role cautiously)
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
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }
    }

    // 6. Verbal sentence noun slots (فاعل / مفعول به / مضاف إليه / نعت)
    if (sentenceType === 'verbal' && seenVerb) {
      if (!seenSubject) {
        seenSubject = true;
        if (isBareNounLike(m) && !m.hasDefiniteAl) consecutiveBareNounsAfterVerb += 1;
        const { sign, shortNote } = getNominativeSign(m);
        tokens.push({
          morph: m,
          role: 'nominative',
          shortTag: 'فاعل مرفوع',
          examSummary: `فاعل مرفوع وعلامة رفعه ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
          reasoning: m.isDiptote && !m.hasDefiniteAl
            ? `أسند الفعل إليه فهو الفاعل، و«${m.rawSurface}» ممنوع من الصرف (${m.diptoteReason || 'سبب صرفي'}) فلا يُنوَّن.`
            : 'دلّ على مَن قام بالفعل فهو فاعل مرفوع.',
          isVerb: false,
          isRecognized,
          contextMeaning: m.lexicon?.meaning,
          extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
        });
        continue;
      }

      // Check adjective (نعت) matching previous definite/indefinite noun
      if (m.lexicon?.isAdjective && prevAnalyzed && (prevAnalyzed.role === 'accusative' || prevAnalyzed.role === 'nominative')) {
        const isDefMatch = prev ? isDefinite(prev) === isDefinite(m) : false;
        if (isDefMatch) {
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
            contextMeaning: m.lexicon?.meaning,
          });
          continue;
        }
      }

      if (!seenObject && currentVerbTransitive) {
        seenObject = true;
        if (isBareNounLike(m) && !m.hasDefiniteAl) consecutiveBareNounsAfterVerb += 1;
        const { sign, shortNote } = getAccusativeSign(m);
        tokens.push({
          morph: m,
          role: 'accusative',
          shortTag: 'مفعول به منصوب',
          examSummary: `مفعول به منصوب وعلامة نصبه ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
          reasoning: 'وقع عليه فعل الفاعل بعد فعل متعدٍ.',
          isVerb: false,
          isRecognized,
          contextMeaning: m.lexicon?.meaning,
          extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
        });
        continue;
      }

      // Cautious definite-after-indefinite مضاف إليه heuristic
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
          contextMeaning: m.lexicon?.meaning,
        });
        continue;
      }

      // Otherwise treat as cautious مفعول به / متمم منصوب
      usedHeuristic = true;
      if (isBareNounLike(m) && !m.hasDefiniteAl) consecutiveBareNounsAfterVerb += 1;
      const { sign, shortNote } = getAccusativeSign(m);
      tokens.push({
        morph: m,
        role: 'accusative',
        shortTag: 'مفعول به منصوب',
        examSummary: `مفعول به (أو متمم) منصوب وعلامة نصبه ${sign}${shortNote}${describeEncliticExtra(m, 'noun')}.`,
        reasoning: 'موضع تقديري في الجملة الفعلية يُنصح بالتحقّق منه.',
        isVerb: false,
        isRecognized,
        contextMeaning: m.lexicon?.meaning,
      });
      continue;
    }

    // 7. Nominal sentence slots (مبتدأ / خبر / اسم إنّ / خبر إنّ / اسم كان / خبر كان / نعت / مضاف إليه)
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
        contextMeaning: m.lexicon?.meaning,
        extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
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
        contextMeaning: m.lexicon?.meaning,
        extraNote: m.isDiptote && !m.hasDefiniteAl ? m.diptoteReason : undefined,
      });
      continue;
    }

    // Adjective (نعت) after khabar (e.g., هذا كتاب مفيد)
    if (m.lexicon?.isAdjective && prev && isDefinite(prev) === isDefinite(m) && prevAnalyzed) {
      const role = prevAnalyzed.role === 'nominative' || prevAnalyzed.role === 'accusative' || prevAnalyzed.role === 'genitive'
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
        shortTag: role === 'nominative' ? 'نعت مرفوع' : role === 'accusative' ? 'نعت منصوب' : 'نعت مجرور',
        examSummary: `${role === 'nominative' ? 'نعت مرفوع' : role === 'accusative' ? 'نعت منصوب' : 'نعت مجرور'} وعلامة إعرابه ${signInfo.sign}${signInfo.shortNote}.`,
        reasoning: 'صفة طابقت المنعوت قبلها في التعريف/التنكير وأخذت إعرابه.',
        isVerb: false,
        isRecognized,
        contextMeaning: m.lexicon?.meaning,
      });
      continue;
    }

    // Cautious مضاف إليه heuristic (definite after indefinite)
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
        contextMeaning: m.lexicon?.meaning,
      });
      continue;
    }

    // Fallback nominal slot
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
      contextMeaning: m.lexicon?.meaning,
    });
  }

  // Strict confidence guards
  if (morphs.length === 0) {
    ambiguities.push('لا توجد كلمات قابلة للتحليل.');
  }
  if (unknownRatio > 0.4) {
    ambiguities.push(
      `نسبة الكلمات غير المدرجة في المعجم المحلي مرتفعة (${trulyLexicalUnknown} من ${morphs.length}).`
    );
  }
  if (consecutiveBareNounsAfterVerb >= 2) {
    ambiguities.push(
      'توالى اسمان مجردان بدون تشكيل بعد الفعل، مما يجعل ترتيب الفاعل والمفعول به محتملاً للّبس.'
    );
  }

  let confidence: EngineConfidence = 'high';
  if (
    hasHemistichSeparator(rawText) ||
    morphs.length === 0 ||
    unknownRatio > 0.4 ||
    consecutiveBareNounsAfterVerb >= 2
  ) {
    confidence = 'low';
  } else if (unknownCount > 0 || usedHeuristic) {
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
    unknownCount: trulyLexicalUnknown,
  };
}
