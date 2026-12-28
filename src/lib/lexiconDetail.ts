import type { LexiconSeedItem, SourceBadge, WordClass } from '../types/arrab';
import { normalizeRoot } from './arabicNormalize';
import type { LexiconMorphFallbackResult } from './lexiconMorphFallback';
import { roleToLessonId } from '../data/grammarGuide';

export type LexiconDetailKind = 'curated' | 'corpus' | 'estimated';

export interface LexiconDetailPayload {
  kind: LexiconDetailKind;
  surface: string;
  displayStem?: string;
  wordClass: WordClass;
  shortTag: string;
  isIndeclinable: boolean;
  root?: string;
  pattern?: string;
  meaning: string;
  fixedRule?: string;
  numberOrPlural?: string;
  extraNote?: string;
  examples?: LexiconSeedItem['examples'];
  proclitics?: string[];
  enclitics?: string[];
  feminineTaNote?: string;
  source?: SourceBadge;
  lessonId: string | null;
  siblings: LexiconSeedItem[];
}

function sanitizeDisplayText(text: string): string {
  // Strip any raw English POS/tag codes if present, keeping clean Arabic
  return text
    .replace(/\b(?:NOUN|VERB|ADJ|ADV|PRON|DEM|REL|CONJ|PREP|PART|NEG|INTG|P|V|N)\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function buildLexiconDetailFromItem(
  item: LexiconSeedItem,
  allItems: LexiconSeedItem[]
): LexiconDetailPayload {
  const isCorpus = item.id.startsWith('exp_lex_');
  const normRoot = item.normalizedRoot || (item.root ? normalizeRoot(item.root) : '');
  const siblings = normRoot
    ? allItems
        .filter(
          (other) =>
            other.id !== item.id &&
            (other.normalizedRoot || (other.root ? normalizeRoot(other.root) : '')) === normRoot
        )
        .slice(0, 8)
    : [];

  const cleanMeaning =
    sanitizeDisplayText(item.contextualMeaning || '') ||
    (item.root ? `لفظ عربي من الجذر (${item.root}).` : item.shortTag);

  const lessonId = roleToLessonId({
    shortTag: item.shortTag,
    examSummary: item.fixedRule || cleanMeaning,
    role: item.role,
    lexicon: {
      contextualMeaning: cleanMeaning,
      wordClass: item.wordClass,
      root: item.root,
      pattern: item.pattern,
    },
  });

  return {
    kind: isCorpus ? 'corpus' : 'curated',
    surface: item.surface,
    wordClass: item.wordClass,
    shortTag: sanitizeDisplayText(item.shortTag) || 'لفظ عربي',
    isIndeclinable: item.isIndeclinable,
    root: item.root,
    pattern: item.pattern,
    meaning: cleanMeaning,
    fixedRule: item.fixedRule,
    numberOrPlural: item.numberOrPlural,
    extraNote: item.extraNote,
    examples: item.examples,
    source: item.source,
    lessonId,
    siblings,
  };
}

export function buildLexiconDetailFromFallback(
  fb: LexiconMorphFallbackResult,
  allItems: LexiconSeedItem[]
): LexiconDetailPayload {
  const normRoot = fb.root ? normalizeRoot(fb.root) : '';
  const siblings = normRoot
    ? allItems
        .filter(
          (other) =>
            (other.normalizedRoot || (other.root ? normalizeRoot(other.root) : '')) === normRoot
        )
        .slice(0, 8)
    : [];

  const shortTag =
    fb.wordClass === 'verb'
      ? 'فعل (تقديري)'
      : fb.wordClass === 'particle'
      ? 'حرف / أداة'
      : 'اسم (تقديري)';

  const meaning = fb.pattern
    ? `تحليل صرفي تقديري على وزن «${fb.pattern}»${fb.root ? ` من الجذر (${fb.root})` : ''}.`
    : fb.root
    ? `تحليل صرفي تقديري من الجذر (${fb.root}).`
    : 'تحليل صرفي تقديري لبنية الكلمة.';

  const lessonId = roleToLessonId({
    shortTag,
    examSummary: meaning,
    role: fb.wordClass === 'verb' ? 'verb_particle' : 'nominative',
    lexicon: {
      contextualMeaning: meaning,
      wordClass: fb.wordClass,
      root: fb.root,
      pattern: fb.pattern,
    },
  });

  return {
    kind: 'estimated',
    surface: fb.surface,
    displayStem: fb.displayStem,
    wordClass: fb.wordClass,
    shortTag,
    isIndeclinable: fb.wordClass === 'particle',
    root: fb.root,
    pattern: fb.pattern,
    meaning,
    proclitics: fb.proclitics,
    enclitics: fb.enclitics,
    feminineTaNote: fb.feminineTaNote,
    lessonId,
    siblings,
  };
}
