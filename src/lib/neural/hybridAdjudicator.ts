/**
 * ARRAB Phase 7 — Hybrid Rule-Judge + On-Device Neural Adjudicator.
 *
 * Hard Grammar Guards ALWAYS override weak/wrong neural predictions:
 *   - Never allows an adverb tag (ظرف زمان) on a noun following a preposition (e.g., عَنْ بُعْدٍ)
 *   - Never mutates stored Quran or Poetry entries
 *   - Never drops consonants on attached pronoun splits
 *   - Only refines tokens when neural confidence >= threshold (0.70)
 */

import type { DependencyLink, GrammarEntry, GrammarRole } from '../../types/arrab';
import type { LocalEngineOutcome } from '../engine/arrabEngine';
import type { NeuralTokenPrediction } from './onnxRunner';

const NEURAL_CONFIDENCE_THRESHOLD = 0.7;

const CASE_TO_ROLE: Record<string, GrammarRole> = {
  NOM: 'nominative',
  ACC: 'accusative',
  GEN: 'genitive',
  INDEC: 'indeclinable',
  VERB: 'verb_particle',
};

const DEP_TO_AR_LABEL: Record<string, { shortTag: string; depLabel: string }> = {
  nsubj: { shortTag: 'فاعل مرفوع', depLabel: 'فاعل' },
  obj: { shortTag: 'مفعول به منصوب', depLabel: 'مفعول به' },
  iobj: { shortTag: 'مفعول به ثانٍ منصوب', depLabel: 'مفعول به ثانٍ' },
  obl: { shortTag: 'اسم مجرور', depLabel: 'اسم مجرور' },
  nmod: { shortTag: 'مضاف إليه مجرور', depLabel: 'مضاف إليه' },
  amod: { shortTag: 'نعت', depLabel: 'نعت' },
  advcl: { shortTag: 'حال منصوبة', depLabel: 'حال' },
  advmod: { shortTag: 'ظرف زمان / مكان', depLabel: 'ظرف' },
  xcomp: { shortTag: 'خبر', depLabel: 'خبر' },
};

/**
 * Adjudicates Phase 7 rule output with optional on-device ONNX predictions.
 */
export function adjudicateHybridAnalysis(
  ruleOutcome: LocalEngineOutcome,
  neuralPredictions: NeuralTokenPrediction[] | null
): LocalEngineOutcome {
  // Never touch stored Quran or Poetry; return ruleOutcome untouched if no predictions
  if (
    !neuralPredictions ||
    neuralPredictions.length === 0 ||
    ruleOutcome.entry.kind === 'quran' ||
    ruleOutcome.entry.source === 'verified_local'
  ) {
    return ruleOutcome;
  }

  const predByIdx = new Map<number, NeuralTokenPrediction>();
  for (const p of neuralPredictions) predByIdx.set(p.wordIndex, p);

  let refinedCount = 0;
  const updatedWords = ruleOutcome.entry.words.map((word, idx) => {
    const pred = predByIdx.get(idx);
    if (!pred || pred.confidence < NEURAL_CONFIDENCE_THRESHOLD) {
      return word;
    }

    const prevWord = idx > 0 ? ruleOutcome.entry.words[idx - 1] : undefined;
    const afterPreposition = Boolean(prevWord?.shortTag.includes('حرف جر'));

    // HARD GRAMMAR GUARD 1: Token after preposition MUST stay genitive — reject neural advmod/ظرف!
    if (afterPreposition && (pred.depLabel === 'advmod' || pred.caseLabel !== 'GEN')) {
      return word;
    }

    // HARD GRAMMAR GUARD 2: Do not overwrite verified closed-class prepositions/particles
    if (word.shortTag.includes('حرف جر') || word.shortTag.includes('حرف عطف')) {
      return word;
    }

    const mappedRole = CASE_TO_ROLE[pred.caseLabel];
    const depMeta = DEP_TO_AR_LABEL[pred.depLabel];
    if (!mappedRole || !depMeta) return word;

    // Only apply refinement when rule engine had medium/low certainty or generic tag
    const shouldRefine =
      ruleOutcome.confidence !== 'high' ||
      word.shortTag === 'اسم في الجملة' ||
      word.examSummary.includes('أو متمم');

    if (!shouldRefine) return word;

    refinedCount += 1;
    const prevSummary = word.examSummary;
    const nextShortTag =
      pred.depLabel === 'amod'
        ? mappedRole === 'nominative'
          ? 'نعت مرفوع'
          : mappedRole === 'accusative'
          ? 'نعت منصوب'
          : 'نعت مجرور'
        : depMeta.shortTag;

    const alternatives =
      prevSummary !== nextShortTag
        ? [
            ...word.alternatives,
            {
              label: 'تحليل القواعد المبدئي',
              summary: prevSummary,
              reasoning: 'الوجه القواعدي قبل ترجيح النموذج العصبي المحلي.',
            },
          ]
        : word.alternatives;

    return {
      ...word,
      role: mappedRole,
      shortTag: nextShortTag,
      examSummary: `${nextShortTag} (بترجيح النموذج العصبي المحلي بعد اجتياز قواعد النحو).`,
      alternatives,
    };
  });

  if (refinedCount === 0) {
    return ruleOutcome;
  }

  // Merge refined dependency edges cleanly
  const deps: DependencyLink[] = [...(ruleOutcome.entry.dependencies || [])];
  for (const pred of neuralPredictions) {
    if (pred.confidence < NEURAL_CONFIDENCE_THRESHOLD) continue;
    const depMeta = DEP_TO_AR_LABEL[pred.depLabel];
    if (!depMeta) continue;
    if (
      pred.headIndex >= 0 &&
      pred.headIndex < updatedWords.length &&
      pred.headIndex !== pred.wordIndex &&
      !deps.some((d) => d.toIndex === pred.wordIndex)
    ) {
      deps.push({
        fromIndex: pred.headIndex,
        toIndex: pred.wordIndex,
        label: depMeta.depLabel,
        role: updatedWords[pred.wordIndex].role,
      });
    }
  }

  const nextEntry: GrammarEntry = {
    ...ruleOutcome.entry,
    source: 'neural_hybrid',
    words: updatedWords,
    dependencies: deps,
  };

  return {
    ...ruleOutcome,
    entry: nextEntry,
    confidence: ruleOutcome.confidence === 'low' ? 'medium' : ruleOutcome.confidence,
  };
}
