import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  searchQuranIndex,
  searchPoetryIndex,
  type QuranIndexPayload,
  type PoetryIndexPayload,
} from './corpusLoader';
import { routeInput } from './router';
import { VERIFIED_CORPUS_SEED } from '../data/corpusSeed';
import { LEXICON_SEED } from '../data/lexiconSeed';

const quranIndexPath = path.resolve(process.cwd(), 'public', 'data', 'quran', 'index.json');
const poetryIndexPath = path.resolve(process.cwd(), 'public', 'data', 'poetry', 'index.json');

test('full offline Quran index contains 114 surahs and 6,236 ayahs', () => {
  const raw = fs.readFileSync(quranIndexPath, 'utf8');
  const index = JSON.parse(raw) as QuranIndexPayload;
  assert.equal(index.surahCount, 114);
  assert.equal(index.ayahCount, 6236);
  assert.equal(index.ayahs.length, 6236);
});

test('fuzzy Quran search matches "يا نار كون بردا وسلام" to Surah 21 Ayah 69', () => {
  const raw = fs.readFileSync(quranIndexPath, 'utf8');
  const index = JSON.parse(raw) as QuranIndexPayload;
  const hits = searchQuranIndex(index, 'يا نار كون بردا وسلام', 5);
  assert.ok(hits.length >= 1, 'Expected at least 1 match for 21:69');
  assert.equal(hits[0].surah, 21);
  assert.equal(hits[0].ayah, 69);
  assert.equal(hits[0].fuzzy, true);
});

test('Quran mode routing guard never invokes arrabEngine for non-starter verses', () => {
  const res = routeInput({
    text: 'يا نار كون بردا وسلام',
    modeHint: 'quran',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(res.type, 'quran_not_bundled');
});

test('offline classical Arabic poetry archive loads and searches cleanly', () => {
  const raw = fs.readFileSync(poetryIndexPath, 'utf8');
  const index = JSON.parse(raw) as PoetryIndexPayload;
  assert.ok(index.poemCount > 100, 'Expected >100 real classical poems');
  assert.ok(index.verseCount > 500, 'Expected >500 real verses');
  const samplePoet = index.poems[0].poet;
  const hits = searchPoetryIndex(index, samplePoet, 5);
  assert.ok(hits.length >= 1);
});
