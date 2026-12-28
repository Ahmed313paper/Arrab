import test from 'node:test';
import assert from 'node:assert/strict';
import { VERIFIED_CORPUS_SEED } from '../data/corpusSeed';
import { LEXICON_SEED } from '../data/lexiconSeed';
import { routeInput } from './router';
import type { GrammarEntry } from '../types/arrab';

test('routes unvocalized Quran verse to verified local corpus', () => {
  const res = routeInput({
    text: 'الحمد لله رب العالمين',
    modeHint: 'auto',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(res.type, 'entry_hit');
  if (res.type === 'entry_hit') {
    assert.equal(res.entry.id, 'q_1_2');
    assert.equal(res.entry.source, 'verified_local');
    assert.equal(res.matchType, 'exact_corpus');
  }
});

test('prioritizes userEntries cache hits over local corpus', () => {
  const cached: GrammarEntry = {
    ...VERIFIED_CORPUS_SEED[0],
    id: 'user_override_1',
    source: 'imported_json',
  };
  const res = routeInput({
    text: 'بسم الله الرحمن الرحيم',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [cached],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(res.type, 'entry_hit');
  if (res.type === 'entry_hit') {
    assert.equal(res.entry.id, 'user_override_1');
    assert.equal(res.matchType, 'exact_cache');
  }
});

test('matches single indeclinable and declinable words distinctly', () => {
  const indecl = routeInput({
    text: 'هذا',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(indecl.type, 'single_word_hit');
  if (indecl.type === 'single_word_hit') {
    assert.equal(indecl.item.isIndeclinable, true);
  }

  const decl = routeInput({
    text: 'كتاب',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(decl.type, 'single_word_hit');
  if (decl.type === 'single_word_hit') {
    assert.equal(decl.item.isIndeclinable, false);
  }
});

test('enforces Quran safety rule without routing to AI bridge', () => {
  const res = routeInput({
    text: 'تبت يدا أبي لهب وتب',
    modeHint: 'quran',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(res.type, 'quran_not_bundled');
});

test('matches bundled poetry hemistich and routes unknown poetry/prose to bridge', () => {
  const hit = routeInput({
    text: 'على قدر اهل العزم تاتي العزائم',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(hit.type, 'entry_hit');
  if (hit.type === 'entry_hit') {
    assert.equal(hit.entry.id, 'p_mutanabbi_azm');
  }

  const poetryNotFound = routeInput({
    text: 'الخيل والليل والبيداء تعرفني … والسيف والرمح والقرطاس والقلم',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(poetryNotFound.type, 'not_found_poetry');

  const proseLocal = routeInput({
    text: 'قرأ الطالب الكتاب في المكتبة',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(proseLocal.type, 'local_engine_hit');
  if (proseLocal.type === 'local_engine_hit') {
    assert.equal(proseLocal.outcome.entry.source, 'local_engine');
  }
});
