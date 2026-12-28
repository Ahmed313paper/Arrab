import Dexie, { type Table } from 'dexie';
import type {
  Bookmark,
  CachedApiEntry,
  CorpusPackMeta,
  GrammarEntry,
  HistoryItem,
  LexiconSeedItem,
  QuizSessionStats,
} from '../types/arrab';
import { VERIFIED_CORPUS_SEED } from '../data/corpusSeed';
import { LEXICON_SEED } from '../data/lexiconSeed';

export interface AppMetaRecord {
  key: string;
  value: string;
}

class ArrabDatabase extends Dexie {
  corpusEntries!: Table<GrammarEntry, string>;
  userEntries!: Table<GrammarEntry, string>;
  lexiconSeed!: Table<LexiconSeedItem, string>;
  bookmarks!: Table<Bookmark, string>;
  history!: Table<HistoryItem, string>;
  quizStats!: Table<QuizSessionStats, string>;
  corpusPacks!: Table<CorpusPackMeta, string>;
  apiCache!: Table<CachedApiEntry, string>;
  appMeta!: Table<AppMetaRecord, string>;

  constructor() {
    super('arrab_mirva_v1');
    this.version(1).stores({
      corpusEntries: 'id, kind, normalizedText, surahNumber, ayahNumber',
      userEntries: 'id, kind, normalizedText, source, updatedAt',
      lexiconSeed: 'id, normalized, normalizedRoot, wordClass, isIndeclinable',
      bookmarks: 'id, entryId, wordId, kind, createdAt',
      history: 'id, entryId, normalizedQuery, kind, timestamp',
      quizStats: 'id, entryId, updatedAt',
      corpusPacks: 'id, kind, importedAt',
      apiCache: 'cacheKey, entryId, provider, createdAt',
      appMeta: 'key',
    });
  }
}

export const db = new ArrabDatabase();

const SEED_VERSION = 'v1.0.0-verified-seed-1';

export async function ensureSeeded(): Promise<void> {
  try {
    const marker = await db.appMeta.get('seedVersion');
    const corpusCount = await db.corpusEntries.count();
    const lexCount = await db.lexiconSeed.count();

    if (marker?.value !== SEED_VERSION || corpusCount === 0) {
      await db.corpusEntries.bulkPut(VERIFIED_CORPUS_SEED);
    }
    if (marker?.value !== SEED_VERSION || lexCount === 0) {
      await db.lexiconSeed.bulkPut(LEXICON_SEED);
    }
    if (marker?.value !== SEED_VERSION) {
      await db.appMeta.put({ key: 'seedVersion', value: SEED_VERSION });
    }
  } catch (err) {
    console.warn('IndexedDB seeding skipped or unavailable:', err);
  }
}
