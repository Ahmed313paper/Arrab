export type SourceBadge =
  | 'verified_local'
  | 'morphology_local'
  | 'local_engine'
  | 'neural_hybrid'
  | 'imported_json'
  | 'ai_byok';

export type GrammarRole =
  | 'nominative'
  | 'accusative'
  | 'genitive'
  | 'verb_particle'
  | 'indeclinable';

export type EntryKind = 'quran' | 'poetry' | 'prose' | 'single_word';

export type WordClass = 'noun' | 'verb' | 'particle' | 'proper_noun';

export type ThemeMode = 'system' | 'light' | 'dark' | 'oled';
export type LangMode = 'ar' | 'en';
export type ReadingFont = 'amiri' | 'naskh' | 'sans';
export type CardDepth = 'concise' | 'full';
export type RootTab = 'home' | 'library' | 'lexicon' | 'settings';
export type SettingsSubPage =
  | 'root'
  | 'general'
  | 'grammar'
  | 'data'
  | 'advanced'
  | 'byok'
  | 'updates'
  | 'about';

export type ByokProvider = 'gemini' | 'openai_compatible';

export interface Morpheme {
  segment: string;
  role: string;
  note?: string;
}

export interface AlternativeAnalysis {
  label: string;
  summary: string;
  reasoning: string;
}

export interface LexiconInfo {
  contextualMeaning: string;
  root?: string;
  pattern?: string;
  wordClass: WordClass;
  numberOrPlural?: string;
  extraNote?: string;
}

export interface WordAnalysis {
  id: string;
  surface: string;
  normalized: string;
  role: GrammarRole;
  shortTag: string;
  examSummary: string;
  morphemes: Morpheme[];
  reasoning: string;
  elidedOrImplied?: string;
  alternatives: AlternativeAnalysis[];
  lexicon: LexiconInfo;
}

export interface SentenceAnalysis {
  segment: string;
  iRab: string;
  hasPlace: boolean;
}

export interface DependencyLink {
  fromIndex: number;
  toIndex: number;
  label: string;
  role: GrammarRole;
}

export interface GrammarEntry {
  id: string;
  kind: EntryKind;
  title: string;
  vocalizedText: string;
  normalizedText: string;
  source: SourceBadge;
  sourceNote?: string;
  surahNumber?: number;
  surahName?: string;
  ayahNumber?: number;
  poet?: string;
  poemTitle?: string;
  meter?: string;
  firstHemistich?: string;
  secondHemistich?: string;
  proseReorder?: string;
  poeticLicenseNote?: string;
  words: WordAnalysis[];
  sentences: SentenceAnalysis[];
  dependencies?: DependencyLink[];
  alternateAnalysis?: AlternativeAnalysis;
  createdAt: string;
  updatedAt: string;
}

export interface LexiconSeedItem {
  id: string;
  surface: string;
  normalized: string;
  root?: string;
  normalizedRoot?: string;
  pattern?: string;
  wordClass: WordClass;
  isIndeclinable: boolean;
  fixedRule?: string;
  shortTag: string;
  role: GrammarRole;
  contextualMeaning: string;
  numberOrPlural?: string;
  extraNote?: string;
  examples?: {
    caseLabel: string;
    sentence: string;
    roleNote: string;
  }[];
  source: SourceBadge;
}

export interface Bookmark {
  id: string;
  entryId: string;
  wordId?: string;
  kind: 'saved' | 'review';
  label: string;
  sublabel?: string;
  createdAt: string;
}

export interface HistoryItem {
  id: string;
  entryId?: string;
  query: string;
  normalizedQuery: string;
  kind: EntryKind;
  source?: SourceBadge;
  timestamp: string;
}

export interface QuizSessionStats {
  id: string;
  entryId: string;
  answered: number;
  correct: number;
  streak: number;
  bestStreak: number;
  missedWordIds: string[];
  updatedAt: string;
}

export interface CachedApiEntry {
  cacheKey: string;
  entryId: string;
  provider: ByokProvider;
  model: string;
  createdAt: string;
}

export interface CorpusPackMeta {
  id: string;
  name: string;
  kind: EntryKind | 'mixed';
  version: string;
  entryCount: number;
  sourceNote?: string;
  importedAt: string;
}

export interface ByokConfig {
  enabled: boolean;
  provider: ByokProvider;
  baseUrl: string;
  model: string;
  apiKey: string;
}
