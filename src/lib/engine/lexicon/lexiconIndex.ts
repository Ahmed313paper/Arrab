/**
 * O(1) Map-based lexicon indexes built once at module load.
 * Also provides root-based lookup helpers for the Lexicon (المُعجَم) tab.
 */

import { normalizeArabic, normalizeRoot } from '../../arabicNormalize';
import { CLOSED_CLASS_ENTRIES, type ClosedClassEntry } from './closedClass';
import {
  DUAL_USE_ENTRIES,
  NOUNS_LEXICON,
  type OpenLexiconEntry,
} from './nounsLexicon';
import { VERBS_LEXICON } from './verbsLexicon';

const verbOpenEntries: OpenLexiconEntry[] = VERBS_LEXICON.map((verb) => ({
  surface: verb.surface,
  normalized: verb.normalized,
  wordClass: 'verb',
  transitivity: verb.transitivity,
  transitive: verb.transitive,
  presentForm: verb.presentForm,
  weakType: verb.weakType,
  imperfectHint: verb.imperfectHint,
  root: verb.root,
  pattern: verb.pattern,
  meaning: verb.meaning,
}));

export const OPEN_LEXICON_ENTRIES: OpenLexiconEntry[] = [
  ...NOUNS_LEXICON,
  ...verbOpenEntries,
  ...DUAL_USE_ENTRIES,
];

// O(1) Map lookup indexes built once at module load
export const LOOKUP_CLOSED_MAP = new Map<string, ClosedClassEntry>();
export const CLOSED_CLASS_MAP: Record<string, ClosedClassEntry> = {};
for (const item of CLOSED_CLASS_ENTRIES) {
  if (!LOOKUP_CLOSED_MAP.has(item.normalized)) {
    LOOKUP_CLOSED_MAP.set(item.normalized, item);
    CLOSED_CLASS_MAP[item.normalized] = item;
  }
}

export const LOOKUP_OPEN_MAP = new Map<string, OpenLexiconEntry>();
export const OPEN_LEXICON_MAP: Record<string, OpenLexiconEntry> = {};
export const ROOT_INDEX_MAP = new Map<string, OpenLexiconEntry[]>();

for (const item of OPEN_LEXICON_ENTRIES) {
  // Precedence: DUAL_USE_ENTRIES > verbOpenEntries > NOUNS_LEXICON
  LOOKUP_OPEN_MAP.set(item.normalized, item);
  OPEN_LEXICON_MAP[item.normalized] = item;

  if (item.root) {
    const rootKey = normalizeRoot(item.root);
    if (rootKey) {
      const bucket = ROOT_INDEX_MAP.get(rootKey);
      if (bucket) {
        if (!bucket.some((e) => e.normalized === item.normalized && e.wordClass === item.wordClass)) {
          bucket.push(item);
        }
      } else {
        ROOT_INDEX_MAP.set(rootKey, [item]);
      }
    }
  }
}

export const LEXICON_STATS = {
  closedClassCount: CLOSED_CLASS_ENTRIES.length,
  verbsCount: VERBS_LEXICON.length,
  nounsCount: NOUNS_LEXICON.length + DUAL_USE_ENTRIES.length,
  totalCount: CLOSED_CLASS_ENTRIES.length + VERBS_LEXICON.length + NOUNS_LEXICON.length + DUAL_USE_ENTRIES.length,
  rootBucketsCount: ROOT_INDEX_MAP.size,
};

/**
 * O(1) root lookup helper for the Lexicon tab.
 */
export function lookupByRoot(rawRoot: string): OpenLexiconEntry[] {
  const key = normalizeRoot(rawRoot);
  if (!key) return [];
  return ROOT_INDEX_MAP.get(key) || [];
}

/**
 * Search curated lexicon entries by exact root or normalized substring.
 */
export function searchCuratedLexicon(query: string, limit = 40): OpenLexiconEntry[] {
  const qNorm = normalizeArabic(query);
  if (!qNorm) return [];
  const rootHits = lookupByRoot(query);
  if (rootHits.length > 0 && qNorm.replace(/-/g, '').length <= 3) {
    return rootHits.slice(0, limit);
  }
  const results: OpenLexiconEntry[] = [...rootHits];
  const seen = new Set(results.map((r) => `${r.normalized}:${r.wordClass}`));
  for (const item of OPEN_LEXICON_ENTRIES) {
    if (results.length >= limit) break;
    const key = `${item.normalized}:${item.wordClass}`;
    if (seen.has(key)) continue;
    if (item.normalized.includes(qNorm) || normalizeArabic(item.meaning).includes(qNorm)) {
      seen.add(key);
      results.push(item);
    }
  }
  return results;
}
