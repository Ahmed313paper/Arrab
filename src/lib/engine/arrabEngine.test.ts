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

test('P2-8. parses الليل والخيل والبيداء تعرفني with العطف chain, نون الوقاية split, implied هي, and verbal predicate clause', () => {
  const res = analyzeWithLocalEngine('الليل والخيل والبيداء تعرفني');
  const [layl, khayl, baydaa, taarifni] = res.entry.words;

  assert.equal(layl.role, 'nominative');
  assert.match(layl.shortTag, /مبتدأ مرفوع/);

  assert.equal(khayl.role, 'nominative');
  assert.match(khayl.shortTag, /اسم معطوف مرفوع/);
  assert.doesNotMatch(khayl.shortTag, /خبر/);
  assert.ok(khayl.morphemes.some((m) => m.segment === 'و' && /عطف/.test(m.role)));
  assert.match(khayl.examSummary, /اسم معطوف على «الليل» مرفوع/);

  assert.equal(baydaa.role, 'nominative');
  assert.match(baydaa.shortTag, /اسم معطوف مرفوع/);
  assert.doesNotMatch(baydaa.shortTag, /اسم في الجملة/);
  assert.ok(baydaa.morphemes.some((m) => m.segment === 'و' && /عطف/.test(m.role)));
  assert.match(baydaa.examSummary, /اسم معطوف على «الليل» مرفوع/);

  assert.equal(taarifni.role, 'verb_particle');
  assert.match(taarifni.shortTag, /فعل مضارع/);
  assert.ok(taarifni.morphemes.some((m) => m.segment === 'تعرف'));
  assert.ok(taarifni.morphemes.some((m) => m.segment === 'نِ' && /نون الوقاية/.test(m.role)));
  assert.ok(taarifni.morphemes.some((m) => m.segment === 'ي' && /ياء المتكلم/.test(m.role)));
  assert.match(taarifni.examSummary, /النون للوقاية/);
  assert.match(taarifni.examSummary, /في محل نصب مفعول به/);
  assert.match(taarifni.elidedOrImplied || '', /«هي»/);
  assert.match(taarifni.reasoning, /في محل رفع خبر المبتدأ/);

  const predClause = res.entry.sentences.find((c) => c.segment === 'تعرفني');
  assert.ok(predClause);
  assert.equal(predClause.hasPlace, true);
  assert.match(predClause.iRab, /جملة فعلية في محل رفع خبر المبتدأ/);
});

test('P2-9. parses العلم والعمل مفيدان and الطالب يكتب الدرس accurately', () => {
  const dualPred = analyzeWithLocalEngine('العلم والعمل مفيدان');
  assert.equal(dualPred.confidence, 'high');
  assert.match(dualPred.entry.words[0].shortTag, /مبتدأ مرفوع/);
  assert.match(dualPred.entry.words[1].shortTag, /اسم معطوف مرفوع/);
  assert.doesNotMatch(dualPred.entry.words[1].shortTag, /خبر/);
  assert.match(dualPred.entry.words[2].shortTag, /خبر مرفوع/);
  assert.match(dualPred.entry.words[2].examSummary, /الألف لأنه مثنى/);

  const verbPred = analyzeWithLocalEngine('الطالب يكتب الدرس');
  assert.equal(verbPred.confidence, 'high');
  assert.match(verbPred.entry.words[0].shortTag, /مبتدأ مرفوع/);
  assert.equal(verbPred.entry.words[1].role, 'verb_particle');
  assert.match(verbPred.entry.words[1].elidedOrImplied || '', /«هو»/);
  assert.equal(verbPred.entry.words[2].role, 'accusative');
  assert.match(verbPred.entry.words[2].shortTag, /مفعول به منصوب/);

  const nested = verbPred.entry.sentences.find((c) => c.segment === 'يكتب الدرس');
  assert.ok(nested);
  assert.equal(nested.hasPlace, true);
  assert.match(nested.iRab, /جملة فعلية في محل رفع خبر المبتدأ/);
});

// ── PHASE 3 TESTS ───────────────────────────────────────────

test('P3-1. no blind nominal fallback: اشريت كتاب returns fragment and low confidence', () => {
  const res = analyzeWithLocalEngine('اشريت كتاب');
  assert.equal(res.confidence, 'low');
  assert.equal(res.entry.words[0].shortTag, 'غير معروف');
  assert.doesNotMatch(res.entry.words[0].shortTag, /مبتدأ/);
  assert.doesNotMatch(res.entry.words[0].examSummary, /مبتدأ/);
  assert.ok(res.ambiguities.some((a) => a.includes('اشريت')));
});

test('P3-2. weak-final restoration on verb suffix stripping and protected ت-ending nouns', () => {
  const ishtara = analyzeWithLocalEngine('اشتريت كتابا');
  assert.equal(ishtara.confidence, 'high');
  assert.equal(ishtara.entry.words[0].morphemes[0]?.segment, 'اشْتَرَى');
  assert.match(ishtara.entry.words[0].examSummary, /تاء الفاعل/);
  assert.equal(ishtara.entry.words[1].role, 'accusative');

  const masha = analyzeWithLocalEngine('مشيت إلى السوق');
  assert.equal(masha.confidence, 'high');
  assert.equal(masha.entry.words[0].morphemes[0]?.segment, 'مَشَى');
  assert.equal(masha.entry.words[1].morphemes[0]?.segment, 'إِلَى');
  assert.equal(masha.entry.words[2].role, 'genitive');

  const daa = analyzeWithLocalEngine('دعوت الله');
  assert.equal(daa.confidence, 'high');
  assert.equal(daa.entry.words[0].morphemes[0]?.segment, 'دَعَا');
  assert.equal(daa.entry.words[1].role, 'accusative');

  for (const w of ['بيت', 'بنت', 'وقت', 'أخت', 'صوت', 'موت', 'زيت', 'توت', 'حوت', 'نبات']) {
    const m = analyzeMorphology(w);
    assert.equal(m.enclitics.some((e) => e.normalized === 'ت'), false, `${w} should not strip final ت`);
  }
});

test('P3-3. demonstrative بدل مطابق vs خبر', () => {
  const badalNom = analyzeWithLocalEngine('هذا الكتاب مفيد');
  assert.equal(badalNom.confidence, 'high');
  assert.match(badalNom.entry.words[1].shortTag, /بدل مطابق مرفوع/);
  assert.match(badalNom.entry.words[2].shortTag, /خبر مرفوع/);

  const badalAcc = analyzeWithLocalEngine('قرأت هذا الكتاب');
  assert.equal(badalAcc.confidence, 'high');
  assert.match(badalAcc.entry.words[1].examSummary, /في محل نصب مفعول به/);
  assert.match(badalAcc.entry.words[2].shortTag, /بدل مطابق منصوب/);

  const badalGen = analyzeWithLocalEngine('في هذا البيت');
  assert.match(badalGen.entry.words[1].examSummary, /في محل جر اسم مجرور/);
  assert.match(badalGen.entry.words[2].shortTag, /بدل مطابق مجرور/);

  const khabar = analyzeWithLocalEngine('هذا كتاب مفيد');
  assert.equal(khabar.confidence, 'high');
  assert.match(khabar.entry.words[1].shortTag, /خبر مرفوع/);
  assert.match(khabar.entry.words[2].shortTag, /نعت مرفوع/);
});

test('P3-4. idafa and nested idafa chains', () => {
  const simple = analyzeWithLocalEngine('باب المدرسة مفتوح');
  assert.equal(simple.confidence, 'high');
  assert.match(simple.entry.words[0].shortTag, /مبتدأ مرفوع/);
  assert.match(simple.entry.words[0].examSummary, /وهو مضاف/);
  assert.match(simple.entry.words[1].shortTag, /مضاف إليه مجرور/);
  assert.match(simple.entry.words[2].shortTag, /خبر مرفوع/);

  const chain = analyzeWithLocalEngine('باب غرفة الصف مفتوح');
  assert.equal(chain.confidence, 'high');
  assert.match(chain.entry.words[0].examSummary, /وهو مضاف/);
  assert.match(chain.entry.words[1].shortTag, /مضاف إليه مجرور/);
  assert.match(chain.entry.words[1].examSummary, /وهو مضاف/);
  assert.match(chain.entry.words[2].shortTag, /مضاف إليه مجرور/);
  assert.match(chain.entry.words[3].shortTag, /خبر مرفوع/);
});

test('P3-5. gender-checked نعت after idafa and ambiguity note', () => {
  const clear = analyzeWithLocalEngine('قرأت كتاب المدرسة المفيد');
  assert.equal(clear.confidence, 'high');
  assert.equal(clear.entry.words[3].role, 'accusative');
  assert.match(clear.entry.words[3].shortTag, /نعت منصوب/);

  const ambig = analyzeWithLocalEngine('قرأت كتاب النحو المفيد');
  assert.equal(ambig.confidence, 'medium');
  assert.match(ambig.entry.words[3].shortTag, /نعت منصوب/);
  assert.ok(ambig.ambiguities.some((a) => /النعت/.test(a)));
});

test('P3-6. possessive pronoun معرّف بالإضافة splits into 2 morphemes', () => {
  const kitabi = analyzeWithLocalEngine('كتابي جديد');
  assert.equal(kitabi.confidence, 'high');
  assert.match(kitabi.entry.words[0].examSummary, /وهو مضاف/);
  assert.match(kitabi.entry.words[0].examSummary, /في محل جر مضاف إليه/);
  assert.equal(kitabi.entry.words[0].morphemes.length, 2);
  assert.match(kitabi.entry.words[1].shortTag, /خبر مرفوع/);

  const madrasa = analyzeWithLocalEngine('مدرستنا كبيرة');
  assert.equal(madrasa.confidence, 'high');
  assert.match(madrasa.entry.words[0].examSummary, /وهو مضاف/);
  assert.match(madrasa.entry.words[0].examSummary, /في محل جر مضاف إليه/);
  assert.equal(madrasa.entry.words[0].morphemes.length, 2);
  assert.match(madrasa.entry.words[1].shortTag, /خبر مرفوع/);
});

test('P3-7. relative pronouns and independent جملة الصلة with outer predicate recovery', () => {
  const r1 = analyzeWithLocalEngine('أحترم الطالب الذي يكتب الدرس');
  assert.equal(r1.confidence, 'high');
  assert.match(r1.entry.words[0].shortTag, /فعل مضارع/);
  assert.match(r1.entry.words[0].elidedOrImplied || '', /«أنا»/);
  assert.equal(r1.entry.words[1].role, 'accusative');
  assert.match(r1.entry.words[1].shortTag, /مفعول به منصوب/);
  assert.match(r1.entry.words[2].examSummary, /في محل نصب نعت/);
  const sila1 = r1.entry.sentences.find((c) => c.segment === 'يكتب الدرس');
  assert.ok(sila1);
  assert.equal(sila1.hasPlace, false);
  assert.match(sila1.iRab, /صلة الموصول لا محل لها من الإعراب/);

  const r2 = analyzeWithLocalEngine('الطالب الذي يدرس ناجح');
  assert.equal(r2.confidence, 'high');
  assert.match(r2.entry.words[0].shortTag, /مبتدأ مرفوع/);
  assert.match(r2.entry.words[1].examSummary, /في محل رفع نعت/);
  assert.match(r2.entry.words[3].shortTag, /خبر مرفوع/);
  const sila2 = r2.entry.sentences.find((c) => c.segment === 'يدرس');
  assert.ok(sila2);
  assert.equal(sila2.hasPlace, false);
  assert.match(sila2.iRab, /صلة الموصول لا محل لها من الإعراب/);
});

test('P3-8. simple الحال المفردة', () => {
  const res = analyzeWithLocalEngine('عاد الطالب مسرورا');
  assert.equal(res.confidence, 'high');
  assert.equal(res.entry.words[2].role, 'accusative');
  assert.match(res.entry.words[2].shortTag, /حال منصوبة/);
});

test('P3-9. nominal جملة الحال with واو الحال', () => {
  const res = analyzeWithLocalEngine('خرج الطالب وهو مبتسم');
  assert.equal(res.confidence, 'high');
  assert.match(res.entry.words[2].shortTag, /واو الحال/);
  assert.match(res.entry.words[3].shortTag, /خبر مرفوع/);
  const halClause = res.entry.sentences.find((c) => c.segment === 'وهو مبتسم');
  assert.ok(halClause);
  assert.equal(halClause.hasPlace, true);
  assert.match(halClause.iRab, /جملة اسمية في محل نصب حال/);
});

test('P3-10. contextual تاء التأنيث الساكنة vs تاء الفاعل', () => {
  const femTa = analyzeWithLocalEngine('كتبت البنت الدرس');
  assert.equal(femTa.confidence, 'high');
  assert.match(femTa.entry.words[0].examSummary, /للتأنيث الساكنة/);
  assert.match(femTa.entry.words[1].shortTag, /فاعل مرفوع/);
  assert.match(femTa.entry.words[2].shortTag, /مفعول به منصوب/);

  const subjTa = analyzeWithLocalEngine('كتبت الدرس');
  assert.equal(subjTa.confidence, 'high');
  assert.match(subjTa.entry.words[0].examSummary, /بتاء الفاعل/);
  assert.match(subjTa.entry.words[1].shortTag, /مفعول به منصوب/);
});

test('P3-11. coordinated verbs with clean morpheme split and de-duplicated clauses', () => {
  const res = analyzeWithLocalEngine('الطالب يكتب ويقرأ');
  assert.equal(res.confidence, 'high');
  assert.match(res.entry.words[0].shortTag, /مبتدأ مرفوع/);
  assert.match(res.entry.words[1].shortTag, /فعل مضارع/);
  assert.match(res.entry.words[2].shortTag, /فعل مضارع/);
  assert.deepEqual(
    res.entry.words[2].morphemes.map((m) => m.segment),
    ['و', 'يقرأ']
  );
  const keys = res.entry.sentences.map((c) => `${c.segment}|${c.iRab}`);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(res.entry.sentences.some((c) => c.segment === 'ويقرأ' && /معطوفة/.test(c.iRab)));
});



