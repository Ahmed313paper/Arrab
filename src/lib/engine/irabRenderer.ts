import type { GrammarEntry, Morpheme, WordAnalysis } from '../../types/arrab';
import { normalizeArabic } from '../arabicNormalize';
import type { AnalyzedToken, SyntaxAnalysisResult } from './syntaxRules';

const NOT_IN_LEXICON_AR = 'غير مدرج في المعجم المحلي بعد';

/**
 * Splits an Arabic vocalized token into [baseChar + trailingCombiningMarks] clusters
 * so morpheme chips NEVER drop surface consonants (e.g., حَيَّيْتُ -> حَيَّيْ + تُ).
 */
function splitArabicClusters(raw: string): string[] {
  return raw.match(/[\u0621-\u064A\u0671][\u064B-\u065F\u0670]*/g) || Array.from(raw);
}

function sliceVocalizedStem(
  rawSurface: string,
  proclitics: Array<{ normalized: string }>,
  enclitics: Array<{ normalized: string }>
): string {
  const clusters = splitArabicClusters(rawSurface);
  const proCount = proclitics.reduce((sum, p) => sum + p.normalized.length, 0);
  const encCount = enclitics.reduce((sum, e) => sum + e.normalized.length, 0);
  if (proCount === 0 && encCount === 0) return rawSurface;
  if (proCount + encCount < clusters.length) {
    return clusters.slice(proCount, clusters.length - encCount).join('');
  }
  return rawSurface;
}

function buildMorphemes(tok: AnalyzedToken): Morpheme[] {
  const m = tok.morph;
  const parts: Morpheme[] = [];

  for (const pro of m.proclitics) {
    parts.push({
      segment: pro.text,
      role: pro.label,
    });
  }

  let baseNote: string | undefined;
  if (m.isDiptote && !m.hasDefiniteAl) baseNote = 'ممنوع من الصرف';
  else if (m.nounSubtype === 'maqsur') baseNote = 'اسم مقصور';
  else if (m.nounSubtype === 'manqus') baseNote = 'اسم منقوص';
  else if (m.nounSubtype === 'five_nouns') baseNote = 'من الأسماء الخمسة';
  else if (m.isFiveVerbs) baseNote = 'من الأفعال الخمسة';
  else if (m.weakVerbType !== 'none') baseNote = 'معتل الآخر';
  else if (m.inferredPatternLabel) baseNote = `استنتاج صرفي (${m.inferredPatternLabel})`;

  const hasStrippedEnclitics = m.enclitics.length > 0;
  const hasStrippedProclitics = m.proclitics.length > 0;
  const baseSegment =
    hasStrippedEnclitics || hasStrippedProclitics
      ? sliceVocalizedStem(m.rawSurface, m.proclitics, m.enclitics)
      : m.closedClass?.surface
      ? m.closedClass.surface
      : m.rawSurface || m.stem;

  parts.push({
    segment: baseSegment,
    role: tok.shortTag,
    note: baseNote,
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
    tok.wordClassOverride ||
    m.lexicon?.wordClass ||
    m.inferredWordClass ||
    (tok.isVerb ? 'verb' : 'noun');

  const contextualMeaning =
    tok.contextMeaning ||
    m.lexicon?.meaning ||
    (m.inferredPatternLabel
      ? `${NOT_IN_LEXICON_AR} — استُنتج صرفياً: ${m.inferredPatternLabel}`
      : NOT_IN_LEXICON_AR);

  const extraNotes: string[] = [];
  if (tok.extraNote) extraNotes.push(tok.extraNote);
  if (m.isDiptote && !m.hasDefiniteAl && m.diptoteReason && !extraNotes.includes(m.diptoteReason)) {
    extraNotes.push(`ممنوع من الصرف: ${m.diptoteReason}`);
  }
  if (m.nounSubtype === 'maqsur') {
    extraNotes.push('اسم مقصور: تُقدّر عليه جميع الحركات للتعذّر.');
  } else if (m.nounSubtype === 'manqus') {
    extraNotes.push('اسم منقوص: تُقدّر الضمة والكسرة للثقل وتظهر الفتحة.');
  } else if (m.nounSubtype === 'five_nouns') {
    extraNotes.push('من الأسماء الخمسة: يُرفع بالواو ويُنصب بالألف ويُجرّ بالياء.');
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
    alternatives: tok.alternatives || [],
    lexicon: {
      contextualMeaning,
      root: m.lexicon?.root,
      pattern:
        (tok.isVerb && m.lexicon?.verbEntry ? m.lexicon.verbEntry.pattern : m.lexicon?.pattern) ||
        m.inferredPatternLabel,
      wordClass,
      numberOrPlural: inferNumberOrPluralLabel(tok),
      extraNote: extraNotes.length > 0 ? extraNotes.join(' — ') : undefined,
    },
  };
}

/**
 * Render a Phase 2 SyntaxAnalysisResult into the existing 3-layer GrammarEntry model.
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

  let sourceNote: string;
  if (syntax.inferredWords.length > 0) {
    sourceNote = `استُنتج تصنيف الكلمات التالية صرفياً بالوزن أو العلامة: ${syntax.inferredWords.join('، ')} — يُنصح بالتحقّق.`;
  } else if (syntax.ambiguities.length > 0) {
    sourceNote = `${syntax.ambiguities[0]} — يُنصح بالتحقّق من الإعراب.`;
  } else if (syntax.confidence === 'high') {
    sourceNote = 'طُبّقت قواعد النحو الأساسية محلياً — يُرجى التحقّق عند الحاجة.';
  } else {
    sourceNote = 'تحليل محلي مبدئي بقواعد أساسية — يُنصح بالتحقّق من الإعراب.';
  }

  return {
    id,
    kind: 'prose',
    title: rawText.trim(),
    vocalizedText: rawText.trim(),
    normalizedText: normalized,
    source: 'local_engine',
    sourceNote,
    words,
    dependencies: syntax.dependencies,
    alternateAnalysis: syntax.alternateAnalysis,
    sentences:
      syntax.clauses && syntax.clauses.length > 0
        ? syntax.clauses
        : [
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
