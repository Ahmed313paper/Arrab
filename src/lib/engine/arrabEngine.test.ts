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
  const unknown = analyzeWithLocalEngine('غشمر برطيل خنزوان');
  assert.equal(unknown.confidence, 'low');
  assert.ok(unknown.ambiguities.length > 0);

  // Phase 2: unseen استفعل verb + unseen ال-nouns are morphologically inferred (medium confidence with ambiguity note)
  const inferred = analyzeWithLocalEngine('استنفر الجهابذة العباقرة السمندل');
  assert.equal(inferred.confidence, 'medium');
  assert.ok(inferred.ambiguities.length > 0);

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

// ── PHASE 2 TESTS ───────────────────────────────────────────

test('P2-1. parses اشترى الولد التفاح with weak past build rule and high confidence', () => {
  const res = analyzeWithLocalEngine('اشترى الولد التفاح');
  assert.equal(res.confidence, 'high');
  assert.equal(res.entry.words.length, 3);

  const [ishtara, walad, tuffah] = res.entry.words;
  assert.match(ishtara.examSummary, /فعل ماضٍ مبني على الفتح المقدّر على الألف/);
  assert.match(ishtara.examSummary, /التعذّر/);
  assert.equal(walad.role, 'nominative');
  assert.match(walad.examSummary, /فاعل مرفوع/);
  assert.match(walad.examSummary, /الضمة الظاهرة/);
  assert.equal(tuffah.role, 'accusative');
  assert.match(tuffah.examSummary, /مفعول به منصوب/);
  assert.match(tuffah.examSummary, /الفتحة الظاهرة/);
});

test('P2-2. resolves animacy word-order flip in أكل التفاح الولد', () => {
  const res = analyzeWithLocalEngine('أكل التفاح الولد');
  assert.equal(res.confidence, 'high');
  const [akala, tuffah, walad] = res.entry.words;
  assert.match(akala.examSummary, /فعل ماضٍ/);
  assert.equal(tuffah.role, 'accusative');
  assert.match(tuffah.examSummary, /مفعول به مقدّم منصوب/);
  assert.match(tuffah.reasoning, /تقدّم المفعول به/);
  assert.equal(walad.role, 'nominative');
  assert.match(walad.examSummary, /فاعل مؤخّر مرفوع/);
});

test('P2-3. infers unseen verb patterns and unseen ال-nouns without returning low confidence', () => {
  const r1 = analyzeWithLocalEngine('اجتمع المديرون في القاعة');
  assert.ok(r1.confidence === 'high' || r1.confidence === 'medium');
  assert.match(r1.entry.words[0].examSummary, /فعل ماضٍ/);
  assert.match(r1.entry.words[1].examSummary, /الواو لأنه جمع مذكر سالم/);
  assert.match(r1.entry.words[3].examSummary, /اسم مجرور/);

  const r2 = analyzeWithLocalEngine('استخدم المهندس الحاسوب');
  assert.ok(r2.confidence === 'high' || r2.confidence === 'medium');
  assert.match(r2.entry.words[0].examSummary, /فعل ماضٍ/);
  assert.equal(r2.entry.words[1].role, 'nominative');
  assert.equal(r2.entry.words[2].role, 'accusative');

  // Truly unseen افتعل verb + unseen ال noun
  const r3 = analyzeWithLocalEngine('احتشد المتفرجون في الساحة');
  assert.equal(r3.confidence, 'medium');
  assert.match(r3.entry.words[0].examSummary, /فعل ماضٍ/);
  assert.match(r3.entry.words[1].examSummary, /الواو لأنه جمع مذكر سالم/);
  assert.match(r3.entry.words[3].examSummary, /اسم مجرور/);
});

test('P2-4. parses كان وأخواتها and إنّ وأخواتها including ما زال', () => {
  const kana = analyzeWithLocalEngine('كان الجو جميلا');
  assert.equal(kana.confidence, 'high');
  assert.match(kana.entry.words[0].examSummary, /فعل ماضٍ ناقص ناسخ/);
  assert.equal(kana.entry.words[1].role, 'nominative');
  assert.match(kana.entry.words[1].examSummary, /اسم الفعل الناسخ مرفوع/);
  assert.equal(kana.entry.words[2].role, 'accusative');
  assert.match(kana.entry.words[2].examSummary, /خبر الفعل الناسخ منصوب/);

  const inna = analyzeWithLocalEngine('إن العلم نور');
  assert.equal(inna.confidence, 'high');
  assert.match(inna.entry.words[0].examSummary, /حرف توكيد ونصب/);
  assert.equal(inna.entry.words[1].role, 'accusative');
  assert.match(inna.entry.words[1].examSummary, /اسم الحرف الناسخ منصوب/);
  assert.equal(inna.entry.words[2].role, 'nominative');
  assert.match(inna.entry.words[2].examSummary, /خبر الحرف الناسخ مرفوع/);

  const mazala = analyzeWithLocalEngine('ما زال الطالب مجتهدا');
  assert.equal(mazala.entry.words[2].role, 'nominative');
  assert.match(mazala.entry.words[2].examSummary, /اسم الفعل الناسخ مرفوع/);
  assert.equal(mazala.entry.words[3].role, 'accusative');
  assert.match(mazala.entry.words[3].examSummary, /خبر الفعل الناسخ منصوب/);
});

test('P2-5. parses subjunctive and jussive present verbs including weak apocopated jussive', () => {
  const subj = analyzeWithLocalEngine('لن يسافر الطالب غدا');
  assert.match(subj.entry.words[1].examSummary, /فعل مضارع منصوب/);
  assert.match(subj.entry.words[1].examSummary, /الفتحة الظاهرة/);
  assert.equal(subj.entry.words[2].role, 'nominative');

  const juss = analyzeWithLocalEngine('لم يذهب أحمد إلى السوق');
  assert.match(juss.entry.words[1].examSummary, /فعل مضارع مجزوم/);
  assert.match(juss.entry.words[1].examSummary, /السكون/);
  assert.match(juss.entry.words[2].examSummary, /ممنوع من الصرف/);

  const weakJuss = analyzeWithLocalEngine('لم يمشِ الطالب');
  assert.match(weakJuss.entry.words[1].examSummary, /فعل مضارع مجزوم/);
  assert.match(weakJuss.entry.words[1].examSummary, /حذف حرف العلة/);
});

test('P2-6. parses dual (الألف/الياء) and sound feminine plural (الكسرة نيابةً عن الفتحة)', () => {
  const dual = analyzeWithLocalEngine('قرأ الطالبان كتابين');
  assert.equal(dual.entry.words[1].role, 'nominative');
  assert.match(dual.entry.words[1].examSummary, /الألف لأنه مثنى/);
  assert.equal(dual.entry.words[2].role, 'accusative');
  assert.match(dual.entry.words[2].examSummary, /الياء لأنه مثنى/);

  const fem = analyzeWithLocalEngine('رأت المعلمات الطالبات');
  assert.match(fem.entry.words[0].examSummary, /الفتح المقدّر على الألف المحذوفة/);
  assert.match(fem.entry.words[0].examSummary, /تاء/);
  assert.equal(fem.entry.words[1].role, 'nominative');
  assert.match(fem.entry.words[1].examSummary, /الضمة الظاهرة/);
  assert.equal(fem.entry.words[2].role, 'accusative');
  assert.match(fem.entry.words[2].examSummary, /الكسرة نيابةً عن الفتحة لأنه جمع مؤنث سالم/);
});

test('P2-7. handles defective nouns (مقصور/منقوص), Five Nouns, and attached pronouns on verbs', () => {
  const manqus = analyzeWithLocalEngine('حكم القاضي بالعدل');
  assert.match(manqus.entry.words[1].examSummary, /الضمة المقدّرة على الياء للثقل/);

  const maqsur = analyzeWithLocalEngine('دخل الفتى المستشفى');
  assert.match(maqsur.entry.words[1].examSummary, /الضمة المقدّرة على الألف/);
  assert.match(maqsur.entry.words[2].examSummary, /الفتحة المقدّرة على الألف/);

  const objPro = analyzeWithLocalEngine('أكلها الولد');
  assert.match(objPro.entry.words[0].examSummary, /في محل نصب مفعول به/);
});

