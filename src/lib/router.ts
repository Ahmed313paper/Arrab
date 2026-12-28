import type { EntryKind, GrammarEntry, LexiconSeedItem } from '../types/arrab';
import {
  hasHemistichSeparator,
  normalizeArabic,
  normalizeRoot,
  splitHemistichs,
  tokenizeArabic,
} from './arabicNormalize';

import {
  analyzeWithLocalEngine,
  extractRecognizedWords,
  type LocalEngineOutcome,
  type RecognizedWordChip,
} from './engine/arrabEngine';

export type RouterModeHint = 'auto' | 'quran' | 'poetry' | 'prose';

export type RouteResult =
  | {
      type: 'entry_hit';
      entry: GrammarEntry;
      matchType: 'exact_cache' | 'exact_corpus' | 'partial_corpus';
    }
  | {
      type: 'single_word_hit';
      item: LexiconSeedItem;
    }
  | {
      type: 'single_word_unknown';
      word: string;
      normalized: string;
    }
  | {
      type: 'quran_not_bundled';
      query: string;
      normalized: string;
    }
  | {
      type: 'not_found_poetry';
      query: string;
      firstHemistich: string;
      secondHemistich?: string;
      recognizedWords: RecognizedWordChip[];
    }
  | {
      type: 'local_engine_hit';
      outcome: LocalEngineOutcome;
    }
  | {
      type: 'local_engine_low';
      query: string;
      outcome: LocalEngineOutcome;
    }
  | {
      type: 'empty';
    };

export interface RouteInput {
  text: string;
  modeHint?: RouterModeHint;
  corpusEntries: GrammarEntry[];
  userEntries: GrammarEntry[];
  lexiconItems: LexiconSeedItem[];
}

export function routeInput({
  text,
  modeHint = 'auto',
  corpusEntries,
  userEntries,
  lexiconItems,
}: RouteInput): RouteResult {
  const trimmed = text.trim();
  const normalized = normalizeArabic(trimmed);
  if (!trimmed || !normalized) {
    return { type: 'empty' };
  }

  // 1. Local Corpus & Cache FIRST: NEVER call arrabEngine if matched.
  const exactUser = userEntries.find(
    (entry) => normalizeArabic(entry.vocalizedText) === normalized || entry.normalizedText === normalized
  );
  if (exactUser) {
    return { type: 'entry_hit', entry: exactUser, matchType: 'exact_cache' };
  }

  const exactCorpus = corpusEntries.find(
    (entry) =>
      normalizeArabic(entry.vocalizedText) === normalized ||
      entry.normalizedText === normalized ||
      (entry.firstHemistich &&
        entry.secondHemistich &&
        normalizeArabic(`${entry.firstHemistich} ${entry.secondHemistich}`) === normalized)
  );
  if (exactCorpus) {
    return { type: 'entry_hit', entry: exactCorpus, matchType: 'exact_corpus' };
  }

  const tokens = tokenizeArabic(trimmed);
  if (tokens.length >= 2) {
    const partialCorpus = corpusEntries.find((entry) => {
      if (modeHint !== 'auto' && entry.kind !== modeHint) return false;
      return (
        entry.normalizedText.includes(normalized) ||
        (entry.firstHemistich && normalizeArabic(entry.firstHemistich) === normalized) ||
        (entry.secondHemistich && normalizeArabic(entry.secondHemistich) === normalized)
      );
    });
    if (partialCorpus) {
      return { type: 'entry_hit', entry: partialCorpus, matchType: 'partial_corpus' };
    }

    const partialUser = userEntries.find(
      (entry) =>
        (modeHint === 'auto' || entry.kind === modeHint) &&
        entry.normalizedText.includes(normalized)
    );
    if (partialUser) {
      return { type: 'entry_hit', entry: partialUser, matchType: 'exact_cache' };
    }
  }

  // 2. Single Word Mode (1 Arabic token)
  if (tokens.length === 1 && modeHint === 'auto') {
    const wordKey = tokens[0];
    const rootKey = normalizeRoot(wordKey);
    const lexHit = lexiconItems.find(
      (item) =>
        item.normalized === wordKey ||
        normalizeArabic(item.surface) === wordKey ||
        (item.normalized.startsWith('ال') && item.normalized.slice(2) === wordKey) ||
        (wordKey.startsWith('ال') && wordKey.slice(2) === item.normalized)
    );
    if (lexHit) {
      return { type: 'single_word_hit', item: lexHit };
    }

    const exactRoot =
      rootKey.length === 3
        ? lexiconItems.find((item) => item.normalizedRoot === rootKey)
        : undefined;
    if (exactRoot) {
      return { type: 'single_word_hit', item: exactRoot };
    }

    return { type: 'single_word_unknown', word: trimmed, normalized: wordKey };
  }

  // 3. Explicit Quran Mode Guard: NEVER invoke rule engine or guess i'rab
  if (modeHint === 'quran') {
    return { type: 'quran_not_bundled', query: trimmed, normalized };
  }

  // 4. Poetry Guard: unknown poetry does NOT run the prose rule engine
  if (modeHint === 'poetry' || hasHemistichSeparator(trimmed)) {
    const { first, second } = splitHemistichs(trimmed);
    return {
      type: 'not_found_poetry',
      query: trimmed,
      firstHemistich: first,
      secondHemistich: second,
      recognizedWords: extractRecognizedWords(trimmed),
    };
  }

  // 5. Unknown Multi-Word Prose ONLY -> local offline grammar engine
  if (tokens.length >= 2) {
    const outcome = analyzeWithLocalEngine(trimmed, modeHint);
    if (outcome.confidence === 'low') {
      return { type: 'local_engine_low', query: trimmed, outcome };
    }
    return { type: 'local_engine_hit', outcome };
  }

  // Single token with explicit prose hint falls back honestly to single-word unknown
  return { type: 'single_word_unknown', word: trimmed, normalized };
}

export function inferEntryKind(text: string, modeHint: RouterModeHint = 'auto'): EntryKind {
  if (modeHint !== 'auto') return modeHint;
  if (hasHemistichSeparator(text)) return 'poetry';
  if (tokenizeArabic(text).length === 1) return 'single_word';
  return 'prose';
}
