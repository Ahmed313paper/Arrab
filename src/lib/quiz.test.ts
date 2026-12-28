import test from 'node:test';
import assert from 'node:assert/strict';
import { VERIFIED_CORPUS_SEED } from '../data/corpusSeed';
import {
  createInitialQuizStats,
  generateQuizOptions,
  getAccuracyPercent,
  recordQuizAnswer,
} from './quiz';

test('generates 4 unique quiz options containing the exact correct role', () => {
  const entry = VERIFIED_CORPUS_SEED.find((e) => e.id === 'q_1_2')!;
  const word = entry.words[0]; // الحمد -> nominative
  const options = generateQuizOptions(entry, word);
  assert.equal(options.length, 4);
  const uniqueRoles = new Set(options.map((o) => o.role));
  assert.equal(uniqueRoles.size, 4);
  const correctOptions = options.filter((o) => o.isCorrect);
  assert.equal(correctOptions.length, 1);
  assert.equal(correctOptions[0].role, 'nominative');
});

test('tracks score, streak, bestStreak, and missedWordIds queue', () => {
  let stats = createInitialQuizStats('q_1_2', '2026-01-01T00:00:00.000Z');
  stats = recordQuizAnswer(stats, 'q_1_2_w1', true);
  stats = recordQuizAnswer(stats, 'q_1_2_w2', true);
  stats = recordQuizAnswer(stats, 'q_1_2_w3', false);
  assert.equal(stats.answered, 3);
  assert.equal(stats.correct, 2);
  assert.equal(stats.streak, 0);
  assert.equal(stats.bestStreak, 2);
  assert.deepEqual(stats.missedWordIds, ['q_1_2_w3']);
  assert.equal(getAccuracyPercent(stats), 67);

  // Answering missed word correctly clears it from queue
  stats = recordQuizAnswer(stats, 'q_1_2_w3', true);
  assert.deepEqual(stats.missedWordIds, []);
  assert.equal(stats.streak, 1);
});
