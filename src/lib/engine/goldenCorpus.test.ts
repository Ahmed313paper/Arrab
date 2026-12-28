import assert from 'node:assert/strict';
import test from 'node:test';
import { VERIFIED_CORPUS_SEED } from '../../data/corpusSeed';
import { LEXICON_SEED } from '../../data/lexiconSeed';
import { routeInput } from '../router';
import {
  analyzeWithLocalEngine,
  buildLocalReviewSummary,
  clearEngineCache,
  ENGINE_VERSION,
  getEngineCacheSize,
} from './arrabEngine';
import { LEXICON_STATS, lookupByRoot, searchCuratedLexicon } from './lexiconTables';
import { analyzeSentenceSyntax } from './syntaxRules';
import { levenshteinDistance, suggestSentenceCorrection } from './typoSuggest';

test('Phase 4 Lexicon stats & root lookup work cleanly', () => {
  assert.ok(LEXICON_STATS.closedClassCount >= 55);
  assert.ok(LEXICON_STATS.verbsCount >= 140);
  assert.ok(LEXICON_STATS.nounsCount >= 160);
  assert.ok(LEXICON_STATS.totalCount >= 350);

  const ktbHits = lookupByRoot('ك-ت-ب');
  assert.ok(ktbHits.length >= 2);
  assert.ok(ktbHits.some((e) => e.normalized === 'كتب' || e.normalized === 'كتاب'));

  const searchHits = searchCuratedLexicon('درس');
  assert.ok(searchHits.length >= 2);
});

test('Phase 4 bounded LRU cache stores and clears cleanly', () => {
  clearEngineCache();
  assert.equal(getEngineCacheSize(), 0);

  const first = analyzeWithLocalEngine('قرأ الطالب الدرس', 'prose');
  assert.equal(getEngineCacheSize(), 1);
  const second = analyzeWithLocalEngine('قرأ الطالب الدرس', 'prose');
  assert.strictEqual(first, second);

  // Fill beyond MAX_ENGINE_CACHE (100) to confirm bounded eviction
  for (let i = 0; i < 105; i++) {
    analyzeWithLocalEngine(`قرأ الطالب الدرس`, `mode_${i}`);
  }
  assert.ok(getEngineCacheSize() <= 100);

  clearEngineCache();
  assert.equal(getEngineCacheSize(), 0);
});

test('Golden Benchmark: Phase 1 & 2 core prose rules', () => {
  const cases: Array<{ input: string; check: (r: ReturnType<typeof analyzeSentenceSyntax>) => void }> = [
    {
      input: 'كتب الطالب الدرس',
      check: (r) => {
        assert.equal(r.sentenceType, 'verbal');
        assert.equal(r.tokens[0].shortTag, 'فعل ماضٍ');
        assert.equal(r.tokens[1].shortTag, 'فاعل مرفوع');
        assert.equal(r.tokens[2].shortTag, 'مفعول به منصوب');
      },
    },
    {
      input: 'اشترى الولد التفاح',
      check: (r) => {
        assert.equal(r.sentenceType, 'verbal');
        assert.match(r.tokens[0].examSummary, /الفتح المقدّر/);
        assert.equal(r.tokens[1].shortTag, 'فاعل مرفوع');
        assert.equal(r.tokens[2].shortTag, 'مفعول به منصوب');
      },
    },
    {
      input: 'اشترت البنت الكتاب',
      check: (r) => {
        assert.match(r.tokens[0].examSummary, /تاء التأنيث الساكنة|للتأنيث الساكنة/);
        assert.equal(r.tokens[1].shortTag, 'فاعل مرفوع');
        assert.equal(r.tokens[2].shortTag, 'مفعول به منصوب');
      },
    },
    {
      input: 'أكل التفاحة محمد',
      check: (r) => {
        assert.equal(r.tokens[1].shortTag, 'مفعول به مقدّم منصوب');
        assert.equal(r.tokens[2].shortTag, 'فاعل مؤخّر مرفوع');
      },
    },
    {
      input: 'إن العلم نور',
      check: (r) => {
        assert.equal(r.sentenceType, 'nominal');
        assert.equal(r.tokens[1].shortTag, 'اسم إنّ منصوب');
        assert.equal(r.tokens[2].shortTag, 'خبر إنّ مرفوع');
      },
    },
    {
      input: 'كان الجو جميلا',
      check: (r) => {
        assert.equal(r.sentenceType, 'nominal');
        assert.equal(r.tokens[1].shortTag, 'اسم كان مرفوع');
        assert.equal(r.tokens[2].shortTag, 'خبر كان منصوب');
      },
    },
    {
      input: 'لن يذهب خالد',
      check: (r) => {
        assert.equal(r.sentenceType, 'verbal');
        assert.equal(r.tokens[1].shortTag, 'فعل مضارع منصوب');
        assert.equal(r.tokens[2].shortTag, 'فاعل مرفوع');
      },
    },
    {
      input: 'لم يمش الولد',
      check: (r) => {
        assert.equal(r.tokens[1].shortTag, 'فعل مضارع مجزوم');
        assert.match(r.tokens[1].examSummary, /حذف حرف العلة/);
      },
    },
    {
      input: 'سلمت على أحمد',
      check: (r) => {
        assert.equal(r.tokens[2].role, 'genitive');
        assert.match(r.tokens[2].examSummary, /الفتحة نيابةً عن الكسرة/);
      },
    },
    {
      input: 'جاء أبوك مبكرا',
      check: (r) => {
        assert.equal(r.tokens[1].shortTag, 'فاعل مرفوع');
        assert.match(r.tokens[1].examSummary, /الواو لأنه من الأسماء الخمسة/);
      },
    },
    {
      input: 'ذهب المعلمون إلى المدرسة',
      check: (r) => {
        assert.equal(r.tokens[1].shortTag, 'فاعل مرفوع');
        assert.match(r.tokens[1].examSummary, /الواو لأنه جمع مذكر سالم/);
        assert.equal(r.tokens[3].shortTag, 'اسم مجرور');
      },
    },
    {
      input: 'قرأ الطالبان كتابين',
      check: (r) => {
        assert.match(r.tokens[1].examSummary, /الألف لأنه مثنى/);
        assert.match(r.tokens[2].examSummary, /الياء لأنه مثنى/);
      },
    },
    {
      input: 'رأيتُ الطالبات',
      check: (r) => {
        assert.equal(r.tokens[1].shortTag, 'مفعول به منصوب');
        assert.match(r.tokens[1].examSummary, /الكسرة نيابةً عن الفتحة/);
      },
    },
  ];

  for (const tc of cases) {
    const res = analyzeSentenceSyntax(tc.input);
    tc.check(res);
  }
});

test('Golden Benchmark: Phase 3 syntactic relationships & clause analysis', () => {
  const cases: Array<{ input: string; check: (r: ReturnType<typeof analyzeSentenceSyntax>) => void }> = [
    {
      input: 'الليل والخيل والبيداء تعرفني',
      check: (r) => {
        assert.equal(r.tokens[0].shortTag, 'مبتدأ مرفوع');
        assert.equal(r.tokens[1].shortTag, 'اسم معطوف مرفوع');
        assert.equal(r.tokens[2].shortTag, 'اسم معطوف مرفوع');
        assert.equal(r.tokens[3].shortTag, 'فعل مضارع');
        assert.match(r.tokens[3].examSummary, /للوقاية/);
        assert.ok(r.clauses.some((c) => c.iRab.includes('خبر المبتدأ')));
      },
    },
    {
      input: 'باب غرفة الصف مفتوح',
      check: (r) => {
        assert.equal(r.tokens[0].shortTag, 'مبتدأ مرفوع');
        assert.equal(r.tokens[1].shortTag, 'مضاف إليه مجرور');
        assert.equal(r.tokens[2].shortTag, 'مضاف إليه مجرور');
        assert.equal(r.tokens[3].shortTag, 'خبر مرفوع');
      },
    },
    {
      input: 'هذا الكتاب مفيد',
      check: (r) => {
        assert.equal(r.tokens[0].shortTag, 'اسم إشارة (مبتدأ)');
        assert.equal(r.tokens[1].shortTag, 'بدل مطابق مرفوع');
        assert.equal(r.tokens[2].shortTag, 'خبر مرفوع');
      },
    },
    {
      input: 'هذا كتاب مفيد',
      check: (r) => {
        assert.equal(r.tokens[0].shortTag, 'اسم إشارة (مبتدأ)');
        assert.equal(r.tokens[1].shortTag, 'خبر مرفوع');
        assert.equal(r.tokens[2].shortTag, 'نعت مرفوع');
      },
    },
    {
      input: 'أحترم الطالب الذي يكتب الدرس',
      check: (r) => {
        assert.equal(r.tokens[0].shortTag, 'فعل مضارع');
        assert.match(r.tokens[0].elidedOrImplied || '', /أنا/);
        assert.equal(r.tokens[2].shortTag, 'اسم موصول (نعت)');
        assert.ok(r.clauses.some((c) => c.iRab.includes('صلة الموصول')));
      },
    },
    {
      input: 'عاد الطالب مسرورا',
      check: (r) => {
        assert.equal(r.tokens[1].shortTag, 'فاعل مرفوع');
        assert.equal(r.tokens[2].shortTag, 'حال منصوبة');
      },
    },
    {
      input: 'عاد الطالب وهو مبتسم',
      check: (r) => {
        assert.ok(r.clauses.some((c) => c.iRab.includes('محل نصب حال')));
      },
    },
    {
      input: 'الطالب الذي يدرس ناجح',
      check: (r) => {
        assert.equal(r.tokens[0].shortTag, 'مبتدأ مرفوع');
        assert.equal(r.tokens[3].shortTag, 'خبر مرفوع');
        assert.ok(r.clauses.some((c) => c.iRab.includes('صلة الموصول')));
      },
    },
    {
      input: 'نقرأ الكتاب ونكتب الدرس',
      check: (r) => {
        assert.match(r.tokens[0].elidedOrImplied || '', /نحن/);
        assert.equal(r.tokens[2].isVerb, true);
      },
    },
    {
      input: 'ما زال الجو باردا',
      check: (r) => {
        assert.equal(r.tokens[2].shortTag, 'اسم كان مرفوع');
        assert.equal(r.tokens[3].shortTag, 'خبر كان منصوب');
      },
    },
  ];

  for (const tc of cases) {
    const res = analyzeSentenceSyntax(tc.input);
    tc.check(res);
  }
});

test('Golden Benchmark: Phase 4 adverbs, vocative, interrogative, passive, cognate, purpose, exception, diptote', () => {
  // 1. Spatial adverb + idafa
  const adv1 = analyzeSentenceSyntax('وقف الطالب أمام السبورة');
  assert.equal(adv1.tokens[2].shortTag, 'ظرف مكان');
  assert.equal(adv1.tokens[3].shortTag, 'مضاف إليه مجرور');

  // 2. Indeclinable temporal adverb
  const adv2 = analyzeSentenceSyntax('سافر الطالب أمسِ');
  assert.equal(adv2.tokens[2].shortTag, 'ظرف زمان مبني');
  assert.match(adv2.tokens[2].examSummary, /مبني على الكسر/);

  // 3. Regular noun after preposition (NOT mis-tagged as adverb!)
  const advGuard = analyzeSentenceSyntax('ذهب الطالب في الصباحِ');
  assert.equal(advGuard.tokens[3].shortTag, 'اسم مجرور');

  // 4. Temporal adverb مساءً inside verbal clause
  const advMasaa = analyzeSentenceSyntax('عاد الطالب مساءً');
  assert.equal(advMasaa.tokens[2].shortTag, 'ظرف زمان');

  // 5. Vocative proper singular + independent imperative command
  const voc1 = analyzeSentenceSyntax('يا أحمد اجتهد');
  assert.equal(voc1.tokens[0].shortTag, 'حرف نداء');
  assert.equal(voc1.tokens[1].shortTag, 'منادى علم مفرد');
  assert.match(voc1.tokens[1].examSummary, /مبني على الضم في محل نصب/);
  assert.equal(voc1.tokens[2].shortTag, 'فعل أمر');
  assert.match(voc1.tokens[2].elidedOrImplied || '', /أنتَ/);

  // 6. Vocative mudaf + idafa + independent imperative
  const voc2 = analyzeSentenceSyntax('يا طالبَ العلمِ اجتهد');
  assert.equal(voc2.tokens[1].shortTag, 'منادى مضاف منصوب');
  assert.equal(voc2.tokens[2].shortTag, 'مضاف إليه مجرور');
  assert.equal(voc2.tokens[3].shortTag, 'فعل أمر');

  // 7. Vocative bare indefinite (honest medium note)
  const voc3 = analyzeSentenceSyntax('يا طالب اجتهد');
  assert.equal(voc3.confidence, 'medium');
  assert.ok(voc3.ambiguities.some((a) => a.includes('نكرة مقصودة')));

  // 8. Interrogative هل + verb
  const q1 = analyzeSentenceSyntax('هل ذهب الطالب؟');
  assert.equal(q1.sentenceType, 'verbal');
  assert.equal(q1.tokens[0].shortTag, 'حرف استفهام');
  assert.equal(q1.tokens[1].shortTag, 'فعل ماضٍ');
  assert.equal(q1.tokens[2].shortTag, 'فاعل مرفوع');

  // 9. Interrogative أين + nominal
  const q2 = analyzeSentenceSyntax('أين الكتاب؟');
  assert.equal(q2.sentenceType, 'nominal');
  assert.equal(q2.tokens[0].shortTag, 'اسم استفهام');
  assert.equal(q2.tokens[1].shortTag, 'مبتدأ مؤخّر مرفوع');

  // 10. Ambiguous interrogative مَن/ما => medium confidence
  const q3 = analyzeSentenceSyntax('من في البيت؟');
  assert.equal(q3.confidence, 'medium');
  assert.equal(q3.tokens[0].shortTag, 'اسم استفهام');

  // 11. Vocalized-only passive voice (past)
  const pass1 = analyzeSentenceSyntax('كُتِبَ الدرسُ');
  assert.equal(pass1.tokens[0].shortTag, 'فعل ماضٍ مبني للمجهول');
  assert.equal(pass1.tokens[1].shortTag, 'نائب فاعل مرفوع');

  // 12. Vocalized-only passive voice (present)
  const pass2 = analyzeSentenceSyntax('يُقْرَأُ الكتابُ');
  assert.equal(pass2.tokens[0].shortTag, 'فعل مضارع مبني للمجهول');
  assert.equal(pass2.tokens[1].shortTag, 'نائب فاعل مرفوع');

  // 13. Unvocalized verb MUST NEVER be guessed passive
  const activeGuard = analyzeSentenceSyntax('كتب الدرس');
  assert.equal(activeGuard.tokens[0].shortTag, 'فعل ماضٍ');
  assert.notEqual(activeGuard.tokens[1].shortTag, 'نائب فاعل مرفوع');

  // 14. Cognate object (المفعول المطلق)
  const cog1 = analyzeSentenceSyntax('قرأ الطالب قراءةً مفيدةً');
  assert.equal(cog1.tokens[2].shortTag, 'مفعول مطلق منصوب');
  assert.match(cog1.tokens[2].examSummary, /مبيّن للنوع/);
  assert.equal(cog1.tokens[3].shortTag, 'نعت منصوب');

  const cog2 = analyzeSentenceSyntax('نجح الطالب نجاحاً باهراً');
  assert.equal(cog2.tokens[2].shortTag, 'مفعول مطلق منصوب');
  assert.equal(cog2.tokens[3].shortTag, 'نعت منصوب');

  // 15. Purpose object (المفعول لأجله)
  const purp = analyzeSentenceSyntax('قرأ الطالب رغبةً في العلم');
  assert.equal(purp.tokens[2].shortTag, 'مفعول لأجله منصوب');

  // 16. Complete-positive exception with إلا
  const exc1 = analyzeSentenceSyntax('حضر الطلابُ إلا زيداً');
  assert.equal(exc1.tokens[2].shortTag, 'أداة استثناء');
  assert.equal(exc1.tokens[3].shortTag, 'مستثنى منصوب');

  const exc2 = analyzeSentenceSyntax('قرأتُ الكتبَ إلا كتاباً');
  assert.equal(exc2.tokens[3].shortTag, 'مستثنى منصوب');

  // 17. Negated exception => honest medium note, NOT forced accusative
  const excNeg = analyzeSentenceSyntax('ما حضر إلا زيدٌ');
  assert.equal(excNeg.confidence, 'medium');
  assert.ok(excNeg.ambiguities.some((a) => a.includes('استثناء')));
  assert.equal(excNeg.tokens[3].shortTag, 'فاعل مرفوع');

  // 18. Diptote agreement check (مدارس + واسعة)
  const dip = analyzeSentenceSyntax('مررت بمدارس واسعة');
  assert.equal(dip.tokens[1].role, 'genitive');
  assert.match(dip.tokens[1].examSummary, /الفتحة نيابةً عن الكسرة/);
  assert.equal(dip.tokens[2].shortTag, 'نعت مجرور');
  assert.match(dip.tokens[2].examSummary, /الكسرة الظاهرة/);
});

test('Noun guards: protected ت-nouns, maqsur, and diptotes never mis-classified as verbs', () => {
  for (const sent of [
    'البيت كبير',
    'البنت مجتهدة',
    'الوقت قصير',
    'المستشفى كبير',
    'رمضان كريم',
    'النعت واضح',
  ]) {
    const res = analyzeSentenceSyntax(sent);
    assert.equal(res.sentenceType, 'nominal', sent);
    assert.equal(res.tokens[0].isVerb, false, sent);
    assert.equal(res.tokens[0].shortTag, 'مبتدأ مرفوع', sent);
    assert.equal(res.tokens[1].shortTag, 'خبر مرفوع', sent);
  }
});

test('Typo guard & Levenshtein-1 suggester work cleanly', () => {
  assert.equal(levenshteinDistance('اشريت', 'اشتريت'), 1);
  assert.equal(suggestSentenceCorrection('اشريت كتاب'), 'اشتريت كتاب');

  const lowOutcome = analyzeWithLocalEngine('اشريت كتاب');
  assert.equal(lowOutcome.confidence, 'low');
  assert.equal(lowOutcome.suggestion, 'اشتريت كتاب');

  // Gibberish returns low confidence and NO suggestion
  const gib = analyzeWithLocalEngine('فقلبنتر زمنقشط كلبصت');
  assert.equal(gib.confidence, 'low');
  assert.equal(gib.suggestion, undefined);

  // Review summary format
  const summary = buildLocalReviewSummary(analyzeWithLocalEngine('وقف الطالب أمام السبورة').entry);
  assert.match(summary, new RegExp(ENGINE_VERSION));
  assert.match(summary, /ظرف مكان/);
});

test('Strict routing guards: stored Quran, stored Poetry, userEntries cache, and unknown poetry', () => {
  const quranSample = VERIFIED_CORPUS_SEED.find((e) => e.kind === 'quran')!;
  const poetrySample = VERIFIED_CORPUS_SEED.find((e) => e.kind === 'poetry')!;

  // Stored Quran vocalized hit
  const q1 = routeInput({
    text: quranSample.vocalizedText,
    modeHint: 'quran',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(q1.type, 'entry_hit');
  assert.equal(q1.entry.id, quranSample.id);

  // Stored Quran unvocalized hit
  const q2 = routeInput({
    text: quranSample.normalizedText,
    modeHint: 'auto',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(q2.type, 'entry_hit');

  // Unknown Quran stays guarded
  const qUnknown = routeInput({
    text: 'آية قرآنية غير موجودة في الحزمة المحلية',
    modeHint: 'quran',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(qUnknown.type, 'quran_not_bundled');

  // Stored Poetry hit
  const p1 = routeInput({
    text: poetrySample.vocalizedText,
    modeHint: 'poetry',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(p1.type, 'entry_hit');

  // Unknown Poetry stays on simplified prompt (never runs prose engine)
  const pUnknown = routeInput({
    text: 'شطر أول غير محفوظ ... شطر ثانٍ غير محفوظ',
    modeHint: 'auto',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(pUnknown.type, 'not_found_poetry');

  // userEntries cache beats arrabEngine
  const cachedEntry = { ...VERIFIED_CORPUS_SEED[0], id: 'user_cache_1', normalizedText: 'كتب الولد الرساله' };
  const cHit = routeInput({
    text: 'كتب الولد الرسالة',
    modeHint: 'prose',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [cachedEntry],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(cHit.type, 'entry_hit');
  assert.equal(cHit.entry.id, 'user_cache_1');
});
