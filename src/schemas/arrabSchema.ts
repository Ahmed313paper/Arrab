import { z } from 'zod';

export const SourceBadgeSchema = z.enum([
  'verified_local',
  'morphology_local',
  'local_engine',
  'neural_hybrid',
  'imported_json',
  'ai_byok',
]);

export const GrammarRoleSchema = z.enum([
  'nominative',
  'accusative',
  'genitive',
  'verb_particle',
  'indeclinable',
]);

export const EntryKindSchema = z.enum(['quran', 'poetry', 'prose', 'single_word']);

export const WordClassSchema = z.enum(['noun', 'verb', 'particle', 'proper_noun']);

export const MorphemeSchema = z.object({
  segment: z.string().min(1, 'Morpheme segment is required'),
  role: z.string().min(1, 'Morpheme role is required'),
  note: z.string().optional(),
});

export const AlternativeAnalysisSchema = z.object({
  label: z.string().min(1, 'Alternative label is required'),
  summary: z.string().min(1, 'Alternative summary is required'),
  reasoning: z.string().min(1, 'Alternative reasoning is required'),
});

export const LexiconInfoSchema = z.object({
  contextualMeaning: z.string().min(1, 'Contextual meaning is required'),
  root: z.string().optional(),
  pattern: z.string().optional(),
  wordClass: WordClassSchema,
  numberOrPlural: z.string().optional(),
  extraNote: z.string().optional(),
});

export const WordAnalysisSchema = z.object({
  id: z.string().min(1),
  surface: z.string().min(1, 'Word surface is required'),
  normalized: z.string().min(1, 'Normalized key is required'),
  role: GrammarRoleSchema,
  shortTag: z.string().min(1, 'Short tag is required'),
  examSummary: z.string().min(1, 'Exam summary is required'),
  morphemes: z.array(MorphemeSchema).default([]),
  reasoning: z.string().min(1, 'Reasoning is required'),
  elidedOrImplied: z.string().optional(),
  alternatives: z.array(AlternativeAnalysisSchema).default([]),
  lexicon: LexiconInfoSchema,
});

export const SentenceAnalysisSchema = z.object({
  segment: z.string().min(1, 'Sentence segment is required'),
  iRab: z.string().min(1, 'Sentence iRab is required'),
  hasPlace: z.boolean(),
});

export const GrammarEntrySchema = z.object({
  id: z.string().min(1),
  kind: EntryKindSchema,
  title: z.string().min(1, 'Title is required'),
  vocalizedText: z.string().min(1, 'Vocalized text is required'),
  normalizedText: z.string().min(1, 'Normalized text is required'),
  source: SourceBadgeSchema,
  sourceNote: z.string().optional(),
  surahNumber: z.number().int().positive().max(114).optional(),
  surahName: z.string().optional(),
  ayahNumber: z.number().int().positive().optional(),
  poet: z.string().optional(),
  poemTitle: z.string().optional(),
  meter: z.string().optional(),
  firstHemistich: z.string().optional(),
  secondHemistich: z.string().optional(),
  proseReorder: z.string().optional(),
  poeticLicenseNote: z.string().optional(),
  words: z.array(WordAnalysisSchema).min(1, 'At least one analyzed word is required'),
  sentences: z.array(SentenceAnalysisSchema).default([]),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

/**
 * Schema for external JSON Bridge / BYOK responses where metadata fields like
 * id, normalizedText, source, createdAt, updatedAt may be omitted and filled in
 * deterministically by the client.
 */
export const ExternalWordAnalysisSchema = z.object({
  id: z.string().optional(),
  surface: z.string().min(1, 'Required'),
  normalized: z.string().optional(),
  role: GrammarRoleSchema,
  shortTag: z.string().min(1, 'Required'),
  examSummary: z.string().min(1, 'Required'),
  morphemes: z.array(MorphemeSchema).default([]),
  reasoning: z.string().min(1, 'Required'),
  elidedOrImplied: z.string().optional(),
  alternatives: z.array(AlternativeAnalysisSchema).default([]),
  lexicon: LexiconInfoSchema,
});

export const ExternalGrammarEntrySchema = z.object({
  id: z.string().optional(),
  kind: EntryKindSchema.optional(),
  title: z.string().min(1, 'Required'),
  vocalizedText: z.string().min(1, 'Required'),
  sourceNote: z.string().optional(),
  surahNumber: z.number().int().positive().max(114).optional(),
  surahName: z.string().optional(),
  ayahNumber: z.number().int().positive().optional(),
  poet: z.string().optional(),
  poemTitle: z.string().optional(),
  meter: z.string().optional(),
  firstHemistich: z.string().optional(),
  secondHemistich: z.string().optional(),
  proseReorder: z.string().optional(),
  poeticLicenseNote: z.string().optional(),
  words: z.array(ExternalWordAnalysisSchema).min(1, 'At least one word is required'),
  sentences: z.array(SentenceAnalysisSchema).default([]),
});

export const CorpusPackSchema = z.object({
  schemaVersion: z.literal(1),
  packId: z.string().min(1),
  name: z.string().min(1),
  kind: z.union([EntryKindSchema, z.literal('mixed')]).default('mixed'),
  version: z.string().min(1).default('1.0.0'),
  sourceNote: z.string().optional(),
  entries: z.array(GrammarEntrySchema).min(1, 'Corpus pack must contain at least one entry'),
});

export const BookmarkSchema = z.object({
  id: z.string().min(1),
  entryId: z.string().min(1),
  wordId: z.string().optional(),
  kind: z.enum(['saved', 'review']),
  label: z.string().min(1),
  sublabel: z.string().optional(),
  createdAt: z.string().min(1),
});

export const HistoryItemSchema = z.object({
  id: z.string().min(1),
  entryId: z.string().optional(),
  query: z.string().min(1),
  normalizedQuery: z.string().min(1),
  kind: EntryKindSchema,
  source: SourceBadgeSchema.optional(),
  timestamp: z.string().min(1),
});

export const QuizSessionStatsSchema = z.object({
  id: z.string().min(1),
  entryId: z.string().min(1),
  answered: z.number().int().nonnegative(),
  correct: z.number().int().nonnegative(),
  streak: z.number().int().nonnegative(),
  bestStreak: z.number().int().nonnegative(),
  missedWordIds: z.array(z.string()),
  updatedAt: z.string().min(1),
});

export const BackupPayloadSchema = z.object({
  app: z.literal('ARRAB'),
  brand: z.literal('MIRVA'),
  schemaVersion: z.literal(1),
  exportedAt: z.string().min(1),
  userEntries: z.array(GrammarEntrySchema).default([]),
  bookmarks: z.array(BookmarkSchema).default([]),
  history: z.array(HistoryItemSchema).default([]),
  quizStats: z.array(QuizSessionStatsSchema).default([]),
});

export type BackupPayload = z.infer<typeof BackupPayloadSchema>;
export type CorpusPack = z.infer<typeof CorpusPackSchema>;
