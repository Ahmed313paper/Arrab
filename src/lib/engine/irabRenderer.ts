import type { GrammarEntry, Morpheme, WordAnalysis } from '../../types/arrab';
import { normalizeArabic } from '../arabicNormalize';
import type { AnalyzedToken, SyntaxAnalysisResult } from './syntaxRules';

const NOT_IN_LEXICON_AR = 'غير مدرج في المعجم المحلي بعد';

function buildMorphemes(tok: AnalyzedToken): Morpheme[] {
  const m = tok.morph;
  const parts: Morpheme[] = [];

  for (const pro of m.proclitics) {
    parts.push({
      segment: pro.text,
      role: pro.label,
    });
  }

  parts.push({
    segment: m.isInferredPresentVerb ? `${m.rawSurface}` : m.lexicon?.surface || m.stem || m.rawSurface,
    role: tok.shortTag,
    note: m.isDiptote && !m.hasDefiniteAl ? 'ممنوع من الصرف' : undefined,
  });

  for (const enc of m.enclitics) {
    parts.push({
      segment: enc.text,
      role: enc.label,
    });
  }

  return parts;
}

function inferNumberOrPluralLabel(tok: AnalyzedToken): string | undefined {
  const m = tok.morph;
  if (m.lexicon?.pluralOrForm) return m.lexicon.pluralOrForm;
  if (m.numberCategory === 'dual') return 'مثنى';
  if (m.numberCategory === 'sound_masc_plural') return 'جمع مذكر سالم';
  if (m.numberCategory === 'sound_fem_plural') return 'جمع مؤنث سالم';
  return undefined;
}

function mapTokenToWord(tok: AnalyzedToken, index: number, entryId: string): WordAnalysis {
  const m = tok.morph;
  const wordClass =
    tok.wordClassOverride || m.lexicon?.wordClass || (tok.isVerb ? 'verb' : 'noun');
  const contextualMeaning =
    tok.contextMeaning || m.lexicon?.meaning || NOT_IN_LEXICON_AR;

  const extraNotes: string[] = [];
  if (tok.extraNote) extraNotes.push(tok.extraNote);
  if (m.isDiptote && !m.hasDefiniteAl && m.diptoteReason && !extraNotes.includes(m.diptoteReason)) {
    extraNotes.push(`ممنوع من الصرف: ${m.diptoteReason}`);
  }

  return {
    id: `${entryId}_w_${index}`,
    surface: m.rawSurface,
    normalized: m.normalized,
    role: tok.role,
    shortTag: tok.shortTag,
    examSummary: tok.examSummary,
    morphemes: buildMorphemes(tok),
    reasoning: tok.reasoning,
    elidedOrImplied: tok.elidedOrImplied,
    alternatives: [],
    lexicon: {
      contextualMeaning,
      root: m.lexicon?.root,
      pattern: tok.isVerb && m.lexicon?.verbEntry ? m.lexicon.verbEntry.pattern : m.lexicon?.pattern,
      wordClass,
      numberOrPlural: inferNumberOrPluralLabel(tok),
      extraNote: extraNotes.length > 0 ? extraNotes.join(' — ') : undefined,
    },
  };
}

/**
 * Render a SyntaxAnalysisResult into the existing 3-layer GrammarEntry model.
 */
export function renderLocalEngineEntry(
  rawText: string,
  syntax: SyntaxAnalysisResult
): GrammarEntry {
  const now = new Date().toISOString();
  const normalized = normalizeArabic(rawText);
  const hash = Array.from(normalized).reduce(
    (acc, ch) => ((acc << 5) - acc + ch.charCodeAt(0)) | 0,
    0
  );
  const id = `local_eng_${Math.abs(hash).toString(36)}`;

  const words = syntax.tokens.map((tok, idx) => mapTokenToWord(tok, idx, id));

  const sourceNote =
    syntax.confidence === 'high'
      ? 'طُبّقت قواعد النحو الأساسية محلياً — يُرجى التحقّق عند الحاجة.'
      : 'تحليل محلي مبدئي بقواعد أساسية — يُنصح بالتحقّق من الإعراب.';

  return {
    id,
    kind: 'prose',
    title: rawText.trim(),
    vocalizedText: rawText.trim(),
    normalizedText: normalized,
    source: 'local_engine',
    sourceNote,
    words,
    sentences: [
      {
        segment: rawText.trim(),
        iRab: syntax.sentenceNote,
        hasPlace: false,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}
