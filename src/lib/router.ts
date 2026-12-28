import type { EntryKind, GrammarEntry, LexiconSeedItem } from '../types/arrab';
import {
  hasHemistichSeparator,
  normalizeArabic,
  normalizeRoot,
  splitHemistichs,
  tokenizeArabic,
} from './arabicNormalize';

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
      type: 'bridge_poetry';
      query: string;
      firstHemistich: string;
      secondHemistich?: string;
    }
  | {
      type: 'bridge_prose';
      query: string;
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

  // 1. Check user cache / imported entries first (userEntries)
  const exactUser = userEntries.find(
    (entry) => normalizeArabic(entry.vocalizedText) === normalized || entry.normalizedText === normalized
  );
  if (exactUser) {
    return { type: 'entry_hit', entry: exactUser, matchType: 'exact_cache' };
  }

  // 2. Check verified local corpus entries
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

  // 2b. Check partial/hemistich/substring hit for multi-word queries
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

  // 3. Quran Safety Rule: never send automatic AI calls for Quran mode
  if (modeHint === 'quran') {
    return { type: 'quran_not_bundled', query: trimmed, normalized };
  }

  // 4. Single word input (1 Arabic token)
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

    // Fallback check against any root match only if exact 3-letter root exists
    const exactRoot =
      rootKey.length === 3
        ? lexiconItems.find((item) => item.normalizedRoot === rootKey)
        : undefined;
    if (exactRoot) {
      return { type: 'single_word_hit', item: exactRoot };
    }

    return { type: 'single_word_unknown', word: trimmed, normalized: wordKey };
  }

  // 5. Poetry verse detection or explicit poetry mode
  if (modeHint === 'poetry' || hasHemistichSeparator(trimmed)) {
    const { first, second } = splitHemistichs(trimmed);
    return {
      type: 'bridge_poetry',
      query: trimmed,
      firstHemistich: first,
      secondHemistich: second,
    };
  }

  // 6. Unknown prose sentence
  return { type: 'bridge_prose', query: trimmed };
}

export function inferEntryKind(text: string, modeHint: RouterModeHint = 'auto'): EntryKind {
  if (modeHint !== 'auto') return modeHint;
  if (hasHemistichSeparator(text)) return 'poetry';
  if (tokenizeArabic(text).length === 1) return 'single_word';
  return 'prose';
}
