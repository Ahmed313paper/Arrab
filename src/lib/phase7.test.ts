import test from 'node:test';
import assert from 'node:assert/strict';
import { ENGINE_VERSION, analyzeWithLocalEngine } from './engine/arrabEngine';
import { WordPieceTokenizer } from './neural/wordpieceTokenizer';
import { validateNeuralManifest } from './neural/modelSchema';
import { adjudicateHybridAnalysis } from './neural/hybridAdjudicator';
import type { NeuralTokenPrediction } from './neural/onnxRunner';
import { VERIFIED_CORPUS_SEED } from '../data/corpusSeed';
import { LEXICON_SEED } from '../data/lexiconSeed';
import { routeInput } from './router';

test('Phase 7: ENGINE_VERSION is 7.0.0', () => {
  assert.equal(ENGINE_VERSION, '7.0.0');
});

test('Phase 7: semantic disambiguation — وقفَ الجنديُّ احتراماً (مفعول لأجله) vs وقفَ الجنديُّ شامخاً (حال)', () => {
  const purpose = analyzeWithLocalEngine('وقفَ الجنديُّ احتراماً');
  const wPurpose = purpose.entry.words[2];
  assert.ok(wPurpose);
  assert.equal(wPurpose.role, 'accusative');
  assert.ok(wPurpose.shortTag.includes('مفعول لأجله'), `Expected مفعول لأجله, got ${wPurpose.shortTag}`);

  const hal = analyzeWithLocalEngine('وقفَ الجنديُّ شامخاً');
  const wHal = hal.entry.words[2];
  assert.ok(wHal);
  assert.equal(wHal.role, 'accusative');
  assert.ok(wHal.shortTag.includes('حال'), `Expected حال منصوبة, got ${wHal.shortTag}`);
});

test('Phase 7: ditransitive verbs assign مفعول به أول + مفعول به ثانٍ', () => {
  const r1 = analyzeWithLocalEngine('أعطى المعلمُ الطالبَ كتاباً');
  assert.ok(r1.entry.words[2].shortTag.includes('مفعول به أول'), `Got ${r1.entry.words[2].shortTag}`);
  assert.ok(r1.entry.words[3].shortTag.includes('مفعول به ثان'), `Got ${r1.entry.words[3].shortTag}`);
  assert.equal(r1.entry.words[3].role, 'accusative');

  const r2 = analyzeWithLocalEngine('ظنَّ الولدُ الاختبارَ سهلاً');
  assert.ok(r2.entry.words[2].shortTag.includes('مفعول به أول'), `Got ${r2.entry.words[2].shortTag}`);
  assert.ok(r2.entry.words[3].shortTag.includes('مفعول به ثان'), `Got ${r2.entry.words[3].shortTag}`);
  assert.equal(r2.entry.words[3].role, 'accusative');
});

test('Phase 7: WordPieceTokenizer aligns multi-subword Arabic words without dropping indices', () => {
  const miniVocab = [
    '[PAD]',
    '[UNK]',
    '[CLS]',
    '[SEP]',
    'سفح',
    '##ك',
    'ف',
    '##حي',
    '##يني',
    'عن',
    'بعد',
  ].join('\n');

  const tok = new WordPieceTokenizer(miniVocab);
  const words = ['سَفْحَكِ', 'عَنْ', 'بُعْدٍ', 'فَحَيِّينِي'];
  const enc = tok.encodeWords(words, 64);

  assert.equal(enc.wordToFirstSubwordIndex.length, words.length);
  // [CLS]=0, سفح=1, ##ك=2, عن=3, بعد=4, ف=5, ##حي=6, ##يني=7, [SEP]=8
  assert.deepEqual(enc.wordToFirstSubwordIndex, [1, 3, 4, 5]);
  assert.equal(enc.pieces[0], '[CLS]');
  assert.equal(enc.pieces[enc.pieces.length - 1], '[SEP]');
  assert.equal(enc.inputIds.length, enc.pieces.length);
});

test('Phase 7: modelSchema validator accepts valid manifest and rejects non-HTTPS or bad SHA-256', () => {
  const validBase = {
    modelId: 'arrab-camelbert-int8',
    version: '1.0.0',
    displayName: 'ARRAB CAMeLBERT INT8',
    license: 'MIT',
    attribution: 'CAMeL Lab',
    sizeBytes: 105000000,
    sha256: 'a'.repeat(64),
    modelUrl: 'https://example.com/model_int8.onnx',
    vocabUrl: 'https://example.com/vocab.txt',
    labelsUrl: 'https://example.com/labels.json',
    maxSeqLen: 128,
    inputNames: { inputIds: 'input_ids', attentionMask: 'attention_mask' },
    posLabels: ['NOUN', 'VERB'],
    caseLabels: ['NOM', 'ACC', 'GEN', 'INDEC', 'VERB'],
    depLabels: ['root', 'nsubj', 'obj'],
    architecture: 'bert-wordpiece-token-head',
  };

  assert.equal(validateNeuralManifest(validBase).ok, true);
  assert.equal(validateNeuralManifest({ ...validBase, modelUrl: 'http://insecure.example/m.onnx' }).ok, false);
  assert.equal(validateNeuralManifest({ ...validBase, sha256: 'not-a-sha256' }).ok, false);
  assert.equal(validateNeuralManifest({ ...validBase, maxSeqLen: 9999 }).ok, false);
});

test('Phase 7: hybridAdjudicator enforces hard grammar guards over bad neural tags & upgrades valid refinements', () => {
  // 1. Hard Grammar Guard: simulated neural model wrongly tags بُعْدٍ after عَنْ as advmod (ظرف زمان)
  const ruleRes = analyzeWithLocalEngine('سافرت عن بُعْدٍ');
  const badNeuralPreds: NeuralTokenPrediction[] = [
    {
      wordIndex: 2,
      surface: 'بُعْدٍ',
      posLabel: 'ADV',
      caseLabel: 'ACC',
      depLabel: 'advmod',
      headIndex: 0,
      confidence: 0.96,
    },
  ];
  const guarded = adjudicateHybridAnalysis(ruleRes, badNeuralPreds);
  assert.equal(guarded.entry.words[2].role, 'genitive');
  assert.ok(!guarded.entry.words[2].shortTag.includes('ظرف'), 'Hard guard must reject neural advmod after عن');

  // 2. Valid refinement on medium-confidence generic token upgrades source to neural_hybrid
  const medRule = analyzeWithLocalEngine('قرأ الطالب الدرس السريع');
  medRule.confidence = 'medium';
  medRule.entry.words[3].shortTag = 'اسم في الجملة';
  const goodPreds: NeuralTokenPrediction[] = [
    {
      wordIndex: 3,
      surface: 'السريع',
      posLabel: 'ADJ',
      caseLabel: 'ACC',
      depLabel: 'amod',
      headIndex: 2,
      confidence: 0.91,
    },
  ];
  const hybrid = adjudicateHybridAnalysis(medRule, goodPreds);
  assert.equal(hybrid.entry.source, 'neural_hybrid');
  assert.equal(hybrid.entry.words[3].shortTag, 'نعت منصوب');
});

test('Phase 7: strict 0-call guard — stored Quran & Poetry never invoke arrabEngine or neural adjudicator', () => {
  const qRoute = routeInput({
    text: 'يا نار كون بردا وسلام',
    modeHint: 'quran',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(qRoute.type, 'quran_not_bundled');

  const qSeedOutcome = {
    entry: VERIFIED_CORPUS_SEED[0],
    confidence: 'high' as const,
    ambiguities: [],
    recognizedWords: [],
  };
  const untouched = adjudicateHybridAnalysis(qSeedOutcome, [
    { wordIndex: 0, surface: 'الْحَمْدُ', posLabel: 'VERB', caseLabel: 'ACC', depLabel: 'obj', headIndex: 0, confidence: 0.99 },
  ]);
  assert.equal(untouched.entry.source, 'verified_local');
});
