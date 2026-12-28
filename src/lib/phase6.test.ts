import test from 'node:test';
import assert from 'node:assert/strict';
import { ENGINE_VERSION, analyzeWithLocalEngine } from './engine/arrabEngine';
import { normalizeArabic } from './arabicNormalize';
import {
  applyAutoTashkeelEndings,
  computeQuizWeakSpots,
  getEntryDependencies,
} from './phase6Tools';
import { VERIFIED_CORPUS_SEED } from '../data/corpusSeed';
import { LEXICON_SEED } from '../data/lexiconSeed';
import { routeInput } from './router';

test('Phase 6: ENGINE_VERSION is at least 6.0.0', () => {
  assert.ok(Number(ENGINE_VERSION.split('.')[0]) >= 6);
});

test('Phase 6 Regression Guard: examSummary NEVER duplicates attached pronoun rulings across verbs, nouns, and Nawasikh', () => {
  const sentences = [
    'حَيَّيْتُ سَفْحَكِ عَنْ بُعْدٍ فَحَيِّينِي',
    'كَتَبْتُ الدَّرْسَ',
    'ذَهَبْنَا إِلَى المَدْرَسَةِ',
    'كَتَبُوا الدَّرْسَ',
    'اللَّيْلُ تَعْرِفُنِي',
    'كِتَابِي جَدِيدٌ',
    'إِنَّهُ مُجْتَهِدٌ',
    'كُنْتُ سَعِيداً',
    'لَسْنَا مُقَصِّرِينَ',
  ];

  for (const s of sentences) {
    const res = analyzeWithLocalEngine(s);
    for (const w of res.entry.words) {
      const pronounMentions = (w.examSummary.match(/ضمير متصل/g) || []).length;
      const expectedPronounCount = Math.max(
        1,
        w.morphemes.filter(
          (m) =>
            m.role.includes('ضمير متصل') ||
            m.role.includes('ياء المخاطبة') ||
            m.role.includes('ياء المتكلم')
        ).length
      );
      assert.ok(
        pronounMentions <= expectedPronounCount,
        `Duplicate pronoun detected in "${w.surface}": ${w.examSummary}`
      );
    }
  }
});

test('Phase 6 Regression Guard: morpheme chip consonant skeletons preserve every consonant (zero truncated stems)', () => {
  const cases: Array<{ sentence: string; wordIdx: number; expectedStemSubstr: string }> = [
    { sentence: 'حَيَّيْتُ سَفْحَكِ عَنْ بُعْدٍ', wordIdx: 0, expectedStemSubstr: 'حَيَّي' },
    { sentence: 'مَشَيْتُ في الطريق', wordIdx: 0, expectedStemSubstr: 'مَشَيْ' },
    { sentence: 'دَعَوْتُ الله', wordIdx: 0, expectedStemSubstr: 'دَعَوْ' },
  ];

  for (const c of cases) {
    const res = analyzeWithLocalEngine(c.sentence);
    const w = res.entry.words[c.wordIdx];
    assert.ok(w);
    const stemChip = w.morphemes[0];
    assert.ok(
      stemChip.segment.includes(c.expectedStemSubstr),
      `Expected stem chip of "${w.surface}" to contain "${c.expectedStemSubstr}", got "${stemChip.segment}"`
    );
    const joinedConsonants = normalizeArabic(w.morphemes.map((m) => m.segment).join(''));
    assert.equal(joinedConsonants, normalizeArabic(w.surface));
  }
});

test('Phase 6: Nawasikh with attached pronouns (إنَّهُ، لَيْتَنِي، كُنْتُ، كَانُوا)', () => {
  const r1 = analyzeWithLocalEngine('إِنَّهُ مُجْتَهِدٌ');
  assert.ok(r1.entry.words[0].examSummary.includes('اسم'));
  assert.ok(r1.entry.words[1].shortTag.includes('خبر'));
  assert.equal(r1.entry.words[1].role, 'nominative');

  const r2 = analyzeWithLocalEngine('لَيْتَنِي نَاجِحٌ');
  assert.ok(r2.entry.words[0].examSummary.includes('اسم'));
  assert.equal(r2.entry.words[1].role, 'nominative');

  const r3 = analyzeWithLocalEngine('كُنْتُ سَعِيداً');
  assert.ok(r3.entry.words[0].examSummary.includes('اسم'));
  assert.equal(r3.entry.words[1].role, 'accusative');

  const r4 = analyzeWithLocalEngine('كَانُوا مُجْتَهِدِينَ');
  assert.ok(r4.entry.words[0].examSummary.includes('اسم'));
  assert.equal(r4.entry.words[1].role, 'accusative');
});

test('Phase 6: Five Nouns (أَبُوكَ / أَبَاكَ / أَبِيكَ / ذُو العِلْمِ) and ياء المتكلم guard (أَبِي كَرِيمٌ)', () => {
  const nom = analyzeWithLocalEngine('أَبُوكَ كَرِيمٌ');
  assert.ok(nom.entry.words[0].examSummary.includes('الأسماء الخمسة'));
  assert.ok(nom.entry.words[0].examSummary.includes('الواو'));

  const acc = analyzeWithLocalEngine('رَأَيْتُ أَبَاكَ');
  assert.ok(acc.entry.words[1].examSummary.includes('الأسماء الخمسة'));
  assert.ok(acc.entry.words[1].examSummary.includes('الألف'));

  const gen = analyzeWithLocalEngine('سَلَّمْتُ عَلَى أَبِيكَ');
  assert.ok(gen.entry.words[2].examSummary.includes('الأسماء الخمسة'));
  assert.ok(gen.entry.words[2].examSummary.includes('الياء'));

  const dhu = analyzeWithLocalEngine('جَاءَ ذُو العِلْمِ');
  assert.ok(dhu.entry.words[1].examSummary.includes('الأسماء الخمسة'));

  // Guard: أَبِي ("my father") uses estimated vowels, NOT Five Nouns
  const myFather = analyzeWithLocalEngine('أَبِي كَرِيمٌ');
  assert.ok(myFather.entry.words[0].examSummary.includes('المقدّرة'));
  assert.ok(!myFather.entry.words[0].examSummary.includes('الواو لأنه من الأسماء الخمسة'));
});

test('Phase 6: Simple Moral Emphasis (التوكيد المعنوي: نفسُه، كلُّه)', () => {
  const r1 = analyzeWithLocalEngine('حَضَرَ الطَّالِبُ نَفْسُهُ');
  assert.ok(r1.entry.words[2].shortTag.includes('توكيد معنوي'));
  assert.equal(r1.entry.words[2].role, 'nominative');

  const r2 = analyzeWithLocalEngine('قَرَأْتُ الكِتَابَ كُلَّهُ');
  assert.ok(r2.entry.words[2].shortTag.includes('توكيد معنوي'));
  assert.equal(r2.entry.words[2].role, 'accusative');
});

test('Phase 6: Direct speech clause (جملة مقول القول) and basic conditional (إنْ تَدْرُسْ تَنْجَحْ)', () => {
  const say = analyzeWithLocalEngine('قَالَ المُعَلِّمُ: العِلْمُ نُورٌ');
  assert.ok(
    say.entry.sentences.some((s) => s.iRab.includes('جملة مقول القول') && s.hasPlace),
    'Expected جملة مقول القول in sentences'
  );

  const cond = analyzeWithLocalEngine('إِنْ تَدْرُسْ تَنْجَحْ');
  assert.ok(
    cond.entry.sentences.some((s) => s.iRab.includes('فعل الشرط')),
    'Expected فعل الشرط clause'
  );
  assert.ok(
    cond.entry.sentences.some((s) => s.iRab.includes('جواب الشرط')),
    'Expected جواب الشرط clause'
  );
});

test('Phase 6: dependencies graph, auto-tashkeel endings, quiz weak-spots, and strict Quran 0-call guard', () => {
  const verbal = analyzeWithLocalEngine('ذهب الولد إلى المدرسة');
  const deps = getEntryDependencies(verbal.entry);
  assert.ok(deps.length >= 2, 'Expected dependency links for verbal sentence');

  const vocalized = applyAutoTashkeelEndings(verbal.entry);
  assert.ok(vocalized.includes('الولدُ') || vocalized.includes('المدرسةِ'));

  // Never mutates stored Quran text
  const quranSeed = VERIFIED_CORPUS_SEED[0];
  assert.equal(applyAutoTashkeelEndings(quranSeed), quranSeed.vocalizedText);

  // Quiz weak-spot tracker: empty on 0 answered, populated after misses
  assert.deepEqual(computeQuizWeakSpots([], [verbal.entry]), []);
  const spots = computeQuizWeakSpots(
    [
      {
        id: 'qs_1',
        entryId: verbal.entry.id,
        answered: 2,
        correct: 1,
        streak: 0,
        bestStreak: 1,
        missedWordIds: [verbal.entry.words[1].id],
        updatedAt: new Date().toISOString(),
      },
    ],
    [verbal.entry]
  );
  assert.equal(spots.length, 1);
  assert.equal(spots[0].role, 'nominative');

  // Strict Quran routing guard
  const qRoute = routeInput({
    text: 'يا نار كون بردا وسلام',
    modeHint: 'quran',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(qRoute.type, 'quran_not_bundled');
});
