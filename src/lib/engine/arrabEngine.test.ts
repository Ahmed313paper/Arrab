import test from 'node:test';
import assert from 'node:assert/strict';
import { VERIFIED_CORPUS_SEED } from '../../data/corpusSeed';
import { LEXICON_SEED } from '../../data/lexiconSeed';
import { routeInput } from '../router';
import { analyzeMorphology } from './morphology';
import { analyzeWithLocalEngine, buildSimpleAiQuestion } from './arrabEngine';

test('1. zero-call guard: stored Quran (vocalized/unvocalized) and Poetry return verified_local', () => {
  const qVocalized = routeInput({
    text: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
    modeHint: 'auto',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(qVocalized.type, 'entry_hit');
  if (qVocalized.type === 'entry_hit') {
    assert.equal(qVocalized.entry.source, 'verified_local');
  }

  const qUnvocalized = routeInput({
    text: 'الحمد لله رب العالمين',
    modeHint: 'quran',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(qUnvocalized.type, 'entry_hit');
  if (qUnvocalized.type === 'entry_hit') {
    assert.equal(qUnvocalized.entry.source, 'verified_local');
  }

  const poetryHit = routeInput({
    text: 'على قدر اهل العزم تاتي العزائم',
    modeHint: 'poetry',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(poetryHit.type, 'entry_hit');
  if (poetryHit.type === 'entry_hit') {
    assert.equal(poetryHit.entry.source, 'verified_local');
  }
});

test('2. parses ذهب أحمد إلى المدرسة with diptote note and accurate exam i\'rab', () => {
  const result = analyzeWithLocalEngine('ذهب أحمد إلى المدرسة');
  assert.equal(result.confidence, 'high');
  assert.equal(result.entry.source, 'local_engine');
  assert.equal(result.entry.words.length, 4);

  const [dhahaba, ahmad, ila, madrasa] = result.entry.words;
  assert.match(dhahaba.examSummary, /فعل ماضٍ مبني على الفتح/);
  assert.match(ahmad.examSummary, /فاعل مرفوع/);
  assert.match(ahmad.examSummary, /الضمة الظاهرة/);
  assert.match(ahmad.examSummary, /ممنوع من الصرف/);
  assert.match(ila.examSummary, /حرف جر مبني على السكون/);
  assert.match(madrasa.examSummary, /اسم مجرور/);
  assert.match(madrasa.examSummary, /الكسرة الظاهرة/);
  assert.match(madrasa.elidedOrImplied || '', /شبه الجملة/);
});

test('3. parses قرأ الطالب الكتاب في المكتبة accurately', () => {
  const result = analyzeWithLocalEngine('قرأ الطالب الكتاب في المكتبة');
  assert.equal(result.confidence, 'high');
  assert.equal(result.entry.words.length, 5);

  const [qara, talib, kitab, fi, maktaba] = result.entry.words;
  assert.match(qara.examSummary, /فعل ماضٍ/);
  assert.equal(talib.role, 'nominative');
  assert.match(talib.examSummary, /فاعل مرفوع/);
  assert.equal(kitab.role, 'accusative');
  assert.match(kitab.examSummary, /مفعول به منصوب/);
  assert.match(fi.examSummary, /حرف جر/);
  assert.equal(maktaba.role, 'genitive');
  assert.match(maktaba.examSummary, /اسم مجرور/);
});

test('4. parses nominal sentence العلم نور accurately', () => {
  const result = analyzeWithLocalEngine('العلم نور');
  assert.equal(result.confidence, 'high');
  assert.equal(result.entry.words.length, 2);

  const [ilm, nur] = result.entry.words;
  assert.equal(ilm.role, 'nominative');
  assert.match(ilm.examSummary, /مبتدأ مرفوع/);
  assert.equal(nur.role, 'nominative');
  assert.match(nur.examSummary, /خبر مرفوع/);
});

test('5. parses demonstrative nominal sentence هذا كتاب مفيد accurately', () => {
  const result = analyzeWithLocalEngine('هذا كتاب مفيد');
  assert.equal(result.confidence, 'high');
  assert.equal(result.entry.words.length, 3);

  const [hadha, kitab, mufid] = result.entry.words;
  assert.equal(hadha.role, 'indeclinable');
  assert.match(hadha.examSummary, /اسم إشارة/);
  assert.match(hadha.examSummary, /مبتدأ/);
  assert.equal(kitab.role, 'nominative');
  assert.match(kitab.examSummary, /خبر مرفوع/);
  assert.equal(mufid.role, 'nominative');
  assert.match(mufid.examSummary, /نعت مرفوع/);
});

test('6. morphology splits proclitics and attached pronouns safely (بالمدرسة, كتابه, يكتبها, والطالب)', () => {
  const bilMadrasa = analyzeMorphology('بالمدرسة');
  assert.equal(bilMadrasa.hasPrepositionPrefix, true);
  assert.equal(bilMadrasa.hasDefiniteAl, true);
  assert.equal(bilMadrasa.lexicon?.normalized, 'مدرسه');

  const kitabuhu = analyzeMorphology('كتابه');
  assert.equal(kitabuhu.lexicon?.normalized, 'كتاب');
  assert.equal(kitabuhu.enclitics[0]?.normalized, 'ه');

  const yaktubuha = analyzeMorphology('يكتبها');
  assert.equal(yaktubuha.isInferredPresentVerb, true);
  assert.equal(yaktubuha.lexicon?.normalized, 'كتب');
  assert.equal(yaktubuha.enclitics[0]?.normalized, 'ها');

  const walTalib = analyzeMorphology('والطالب');
  assert.equal(walTalib.hasConjunctionPrefix, true);
  assert.equal(walTalib.hasDefiniteAl, true);
  assert.equal(walTalib.lexicon?.normalized, 'طالب');

  // Guard: root letters must NOT be stripped from known words
  const bayt = analyzeMorphology('بيت');
  assert.equal(bayt.hasPrepositionPrefix, false);
  assert.equal(bayt.lexicon?.normalized, 'بيت');
});

test('7. returns low confidence for unknown/ambiguous prose and builds plain Arabic AI question without JSON', () => {
  const unknown = analyzeWithLocalEngine('استنفر الجهابذة العباقرة السمندل');
  assert.equal(unknown.confidence, 'low');
  assert.ok(unknown.ambiguities.length > 0);

  const ambiguous = analyzeWithLocalEngine('ضرب سقراط بطليموس');
  assert.equal(ambiguous.confidence, 'low');
  assert.ok(ambiguous.ambiguities.length > 0);

  const routedLow = routeInput({
    text: 'ضرب سقراط بطليموس',
    modeHint: 'prose',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(routedLow.type, 'local_engine_low');

  const question = buildSimpleAiQuestion('ضرب سقراط بطليموس', false);
  assert.ok(question.includes('ضرب سقراط بطليموس'));
  assert.ok(!question.includes('JSON'));
  assert.ok(!question.includes('```'));
});

test('8. poetry guard never runs prose engine for unknown poetry verses', () => {
  const res = routeInput({
    text: 'الخيل والليل والبيداء تعرفني … والسيف والرمح والقرطاس والقلم',
    modeHint: 'auto',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(res.type, 'not_found_poetry');
  if (res.type === 'not_found_poetry') {
    assert.ok(Array.isArray(res.recognizedWords));
    assert.ok(res.recognizedWords.some((w) => w.surface === 'والقلم' || w.normalized.includes('قلم')));
  }
});

test('9. distinguishes bare verb درس from definite noun الدرس', () => {
  const verbal = analyzeWithLocalEngine('درس أحمد الدرس');
  assert.equal(verbal.entry.words[0].role, 'verb_particle');
  assert.match(verbal.entry.words[0].examSummary, /فعل ماضٍ/);
  assert.equal(verbal.entry.words[2].role, 'accusative');
  assert.match(verbal.entry.words[2].examSummary, /مفعول به/);
});
