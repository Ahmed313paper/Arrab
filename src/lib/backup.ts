import {
  BackupPayloadSchema,
  CorpusPackSchema,
  type BackupPayload,
  type CorpusPack,
} from '../schemas/arrabSchema';
import type { Bookmark, GrammarEntry, HistoryItem, QuizSessionStats } from '../types/arrab';
import { formatZodIssues, stripJsonFences } from './jsonBridge';

export function buildBackupPayload(data: {
  userEntries: GrammarEntry[];
  bookmarks: Bookmark[];
  history: HistoryItem[];
  quizStats: QuizSessionStats[];
  exportedAt?: string;
}): BackupPayload {
  return {
    app: 'ARRAB',
    brand: 'MIRVA',
    schemaVersion: 1,
    exportedAt: data.exportedAt || new Date().toISOString(),
    userEntries: data.userEntries,
    bookmarks: data.bookmarks,
    history: data.history,
    quizStats: data.quizStats,
  };
}

export type ValidationOutcome<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; diagnostic: string; messageAr: string; messageEn: string };

export function validateBackupJson(raw: string): ValidationOutcome<BackupPayload> {
  const cleaned = stripJsonFences(raw);
  if (!cleaned) {
    return {
      ok: false,
      code: 'EMPTY_BACKUP',
      diagnostic: 'EMPTY_BACKUP: file content is empty',
      messageAr: 'ملف النسخة الاحتياطية فارغ.',
      messageEn: 'Backup file is empty.',
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    return {
      ok: false,
      code: 'INVALID_JSON',
      diagnostic: err instanceof Error ? err.message : String(err),
      messageAr: 'ملف النسخة الاحتياطية ليس JSON صالحاً.',
      messageEn: 'Backup file is not valid JSON.',
    };
  }
  const result = BackupPayloadSchema.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      code: 'INVALID_BACKUP_SCHEMA',
      diagnostic: formatZodIssues(result.error),
      messageAr: 'بنية ملف النسخة الاحتياطية تالفة أو غير متوافقة.',
      messageEn: 'Backup file structure is corrupted or incompatible.',
    };
  }
  return { ok: true, data: result.data };
}

export function validateCorpusPackJson(raw: string): ValidationOutcome<CorpusPack> {
  const cleaned = stripJsonFences(raw);
  if (!cleaned) {
    return {
      ok: false,
      code: 'EMPTY_PACK',
      diagnostic: 'EMPTY_PACK: file content is empty',
      messageAr: 'حزمة النصوص فارغة.',
      messageEn: 'Corpus pack file is empty.',
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    return {
      ok: false,
      code: 'INVALID_JSON',
      diagnostic: err instanceof Error ? err.message : String(err),
      messageAr: 'حزمة النصوص ليست JSON صالحاً.',
      messageEn: 'Corpus pack file is not valid JSON.',
    };
  }
  const result = CorpusPackSchema.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      code: 'INVALID_PACK_SCHEMA',
      diagnostic: formatZodIssues(result.error),
      messageAr: 'بنية حزمة النصوص غير مطابقة لمخطط عَرّاب.',
      messageEn: 'Corpus pack structure does not match ARRAB schema.',
    };
  }
  return { ok: true, data: result.data };
}
