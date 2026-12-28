import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { analyzeWithLocalEngine } from './engine/arrabEngine';
import { analyzeLexiconFallback, rankLexiconSearch } from './lexiconMorphFallback';
import { LEXICON_SEED } from '../data/lexiconSeed';
import type { ExpandedLexiconPayload } from './corpusLoader';

test('Part A: اغمضتها كي لا تفيض فامطرت parses locally with Form IV verb, لا النافية, subjunctive تفيض, and فامطرت', () => {
  const res = analyzeWithLocalEngine('اغمضتها كي لا تفيض فامطرت');
  assert.notEqual(res.confidence, 'low', 'Must parse locally, not fall back to low confidence');
  assert.equal(res.entry.words.length, 5);

  const [w1, w2, w3, w4, w5] = res.entry.words;
  assert.equal(w1.lexicon.wordClass, 'verb');
  assert.ok(w1.examSummary.includes('تاء الفاعل'));
  assert.ok(w1.examSummary.includes('مفعول به'));
  assert.ok(w2.shortTag.includes('حرف نصب'), `Expected نصب particle, got ${w2.shortTag}`);
  assert.equal(w3.shortTag, 'لا النافية');
  assert.ok(w4.shortTag.includes('فعل مضارع منصوب'), `Expected subjunctive verb, got ${w4.shortTag}`);
  assert.equal(w5.lexicon.wordClass, 'verb');
  assert.ok(res.entry.sentences.some((s) => s.iRab.includes('المصدر المؤول')));
});

test('Part A: vocalized أَغْمَضْتُهَا كَيْ لَا تَفِيضَ فَأَمْطَرَتْ & analogous unseen verbs', () => {
  const v = analyzeWithLocalEngine('أَغْمَضْتُهَا كَيْ لَا تَفِيضَ فَأَمْطَرَتْ');
  assert.notEqual(v.confidence, 'low');
  assert.equal(v.entry.words[2].shortTag, 'لا النافية');
  assert.ok(v.entry.words[3].shortTag.includes('منصوب'));

  const s2 = analyzeWithLocalEngine('اخبرته كي لا يتاخر فانطلق');
  assert.notEqual(s2.confidence, 'low');
  assert.equal(s2.entry.words[0].lexicon.wordClass, 'verb');
  assert.equal(s2.entry.words[2].shortTag, 'لا النافية');

  const s3 = analyzeWithLocalEngine('ارسلتها صباحا');
  assert.equal(s3.entry.words[0].lexicon.wordClass, 'verb');
});

test('Part A Noun Guards: مدرستها, رسالتها, مكتبتها, حياتها stay nouns (never verbs)', () => {
  for (const [sent, nounIdx] of [
    ['دخلت مدرستها', 1],
    ['قرأت رسالتها', 1],
    ['في مكتبتها', 1],
    ['حياتها جميلة', 0],
  ] as const) {
    const res = analyzeWithLocalEngine(sent);
    assert.equal(
      res.entry.words[nounIdx].lexicon.wordClass,
      'noun',
      `Expected noun in "${sent}", got ${res.entry.words[nounIdx].lexicon.wordClass}`
    );
  }
});

test('Part B Fallback: وئيدة, وئيد, وئي, سائل, فؤاد preserve ة and medial hamza roots/patterns', () => {
  const waeeda = analyzeLexiconFallback('وئيدة');
  assert.equal(waeeda.displayStem, 'وئيد');
  assert.ok(!waeeda.displayStem.includes('ه'), 'Must never leak ة->ه into displayStem');
  assert.equal(waeeda.root, 'و-أ-د');
  assert.equal(waeeda.pattern, 'فَعِيلَة');

  const waeed = analyzeLexiconFallback('وئيد');
  assert.equal(waeed.root, 'و-أ-د');
  assert.equal(waeed.pattern, 'فَعِيل');

  const waee = analyzeLexiconFallback('وئي');
  assert.ok(waee.root && !waee.root.includes('ي-ي'), `Must normalize hamza ئ->ء, got ${waee.root}`);

  const sail = analyzeLexiconFallback('سائل');
  assert.equal(sail.root, 'س-أ-ل');
  assert.equal(sail.pattern, 'فَاعِل');

  const fuad = analyzeLexiconFallback('فؤاد');
  assert.equal(fuad.root, 'ف-أ-د');
});

test('Part B Search Ranking: querying "و" or "وي" does NOT return عَلَى', () => {
  const hitsW = rankLexiconSearch(LEXICON_SEED, 'و', 'all');
  assert.ok(!hitsW.some((i) => i.normalized === 'علي'), 'Query "و" must not match عَلَى via description');

  const hitsWy = rankLexiconSearch(LEXICON_SEED, 'وي', 'all');
  assert.ok(!hitsWy.some((i) => i.normalized === 'علي'), 'Query "وي" must not match عَلَى via description');
});

test('Part B Data Integrity: no ب-initial root has its initial ب mistakenly truncated into يَتُّ', () => {
  const lexPath = path.resolve(process.cwd(), 'public', 'data', 'lexicon', 'index.json');
  const payload = JSON.parse(fs.readFileSync(lexPath, 'utf8')) as ExpandedLexiconPayload;
  const badB = payload.entries.filter(
    (e) => e[2] && e[2].startsWith('ب-') && !e[1].includes('ب') && e[1].length <= 3
  );
  assert.equal(badB.length, 0, `Unexpected truncated ب-root entries: ${JSON.stringify(badB)}`);
});
