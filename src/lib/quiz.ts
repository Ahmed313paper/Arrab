import type { GrammarEntry, GrammarRole, QuizSessionStats, WordAnalysis } from '../types/arrab';
import { ROLE_META } from './constants';

export interface QuizOption {
  role: GrammarRole;
  labelAr: string;
  labelEn: string;
  isCorrect: boolean;
}

const ALL_ROLES: GrammarRole[] = [
  'nominative',
  'accusative',
  'genitive',
  'verb_particle',
  'indeclinable',
];

/**
 * Deterministic option generator for a target word inside a GrammarEntry.
 * Uses the entry's real grammatical roles first so distractors stay realistic,
 * without leaking the answer position.
 */
export function generateQuizOptions(
  entry: GrammarEntry,
  targetWord: WordAnalysis
): QuizOption[] {
  const presentRoles = Array.from(new Set(entry.words.map((w) => w.role)));
  const pool: GrammarRole[] = [targetWord.role];

  for (const r of presentRoles) {
    if (!pool.includes(r) && pool.length < 4) {
      pool.push(r);
    }
  }
  for (const r of ALL_ROLES) {
    if (!pool.includes(r) && pool.length < 4) {
      pool.push(r);
    }
  }

  // Deterministic rotation seeded by word id & entry id so position varies cleanly
  const seed = `${entry.id}:${targetWord.id}`
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const rotated = [...pool].sort((a, b) => {
    const ha = (ALL_ROLES.indexOf(a) * 7 + seed) % 11;
    const hb = (ALL_ROLES.indexOf(b) * 7 + seed) % 11;
    return ha - hb;
  });

  return rotated.map((role) => ({
    role,
    labelAr: ROLE_META[role].ar,
    labelEn: ROLE_META[role].en,
    isCorrect: role === targetWord.role,
  }));
}

export function createInitialQuizStats(entryId: string, nowIso?: string): QuizSessionStats {
  return {
    id: `quiz_${entryId}`,
    entryId,
    answered: 0,
    correct: 0,
    streak: 0,
    bestStreak: 0,
    missedWordIds: [],
    updatedAt: nowIso || new Date().toISOString(),
  };
}

export function recordQuizAnswer(
  current: QuizSessionStats,
  wordId: string,
  isCorrect: boolean,
  nowIso?: string
): QuizSessionStats {
  const nextStreak = isCorrect ? current.streak + 1 : 0;
  const nextMissed = isCorrect
    ? current.missedWordIds.filter((id) => id !== wordId)
    : Array.from(new Set([...current.missedWordIds, wordId]));

  return {
    ...current,
    answered: current.answered + 1,
    correct: current.correct + (isCorrect ? 1 : 0),
    streak: nextStreak,
    bestStreak: Math.max(current.bestStreak, nextStreak),
    missedWordIds: nextMissed,
    updatedAt: nowIso || new Date().toISOString(),
  };
}

export function getAccuracyPercent(stats: Pick<QuizSessionStats, 'answered' | 'correct'>): number {
  if (stats.answered <= 0) return 0;
  return Math.round((stats.correct / stats.answered) * 100);
}
