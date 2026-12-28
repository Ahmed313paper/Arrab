import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ENGINE_VERSION,
  analyzeWithLocalEngine,
  extractRecognizedWords,
} from './engine/arrabEngine';
import { analyzeMorphology } from './engine/morphology';
import {
  formatSurahSubtitle,
  mapExpandedLexiconToItems,
  type ExpandedLexiconPayload,
} from './corpusLoader';

test('Phase 5: ENGINE_VERSION is at least 5.0.0', () => {
  assert.ok(Number(ENGINE_VERSION.split('.')[0]) >= 5);
});

test('Phase 5: عَنْ بُعْدٍ parses بُعْدٍ as اسم مجرور (never ظرف زمان), while بَعْدَ is ظرف زمان and مِنْ بَعْدُ is مبني على الضم', () => {
  const res1 = analyzeWithLocalEngine('سافرت عن بُعْدٍ');
  const bud = res1.entry.words.find((w) => w.normalized === 'بعد');
  assert.ok(bud);
  assert.equal(bud.role, 'genitive');
  assert.ok(!bud.shortTag.includes('ظرف'), `Expected genitive noun, got ${bud.shortTag}`);

  const res2 = analyzeWithLocalEngine('عدت بَعْدَ الغروب');
  const baad = res2.entry.words.find((w) => w.normalized === 'بعد');
  assert.ok(baad);
  assert.ok(baad.shortTag.includes('ظرف'), `Expected adverb for بَعْدَ, got ${baad.shortTag}`);

  const res3 = analyzeWithLocalEngine('جاء مِنْ بَعْدُ');
  const minBaadu = res3.entry.words.find((w) => w.normalized === 'بعد');
  assert.ok(minBaadu);
  assert.equal(minBaadu.role, 'genitive');
  assert.ok(minBaadu.examSummary.includes('مبني على الضم'));
});

test('Phase 5: حَيَّيْتُ سَفْحَكِ عَنْ بُعْدٍ فَحَيِّينِي decomposes all 5 words cleanly with zero ظرف زمان error', () => {
  const verse = 'حَيَّيْتُ سَفْحَكِ عَنْ بُعْدٍ فَحَيِّينِي';
  const res = analyzeWithLocalEngine(verse);
  assert.equal(res.entry.words.length, 5);

  const [w1, w2, w3, w4, w5] = res.entry.words;
  // حَيَّيْتُ
  assert.equal(w1.lexicon.wordClass, 'verb');
  assert.ok(w1.morphemes.some((m) => m.segment.includes('حَيَّ')));
  assert.ok(w1.morphemes.some((m) => m.segment === 'تُ'));
  // سَفْحَكِ
  assert.ok(w2.morphemes.some((m) => m.segment === 'كِ'));
  assert.ok(w2.examSummary.includes('الكسر') || w2.morphemes.some((m) => m.role.includes('الكسر')));
  // عَنْ + بُعْدٍ
  assert.equal(w3.shortTag, 'حرف جر');
  assert.equal(w4.role, 'genitive');
  assert.ok(!w4.shortTag.includes('ظرف'), `بُعْدٍ must never be ظرف زمان, got ${w4.shortTag}`);
  // فَحَيِّينِي
  assert.equal(w5.shortTag, 'فعل أمر');
  assert.ok(w5.morphemes.some((m) => m.segment === 'فـ'));
  assert.ok(w5.morphemes.some((m) => m.segment === 'حَيِّ'));
  assert.ok(w5.morphemes.some((m) => m.role.includes('ياء المخاطبة')));
  assert.ok(w5.morphemes.some((m) => m.role.includes('نون الوقاية')));
  assert.ok(w5.morphemes.some((m) => m.role.includes('ياء المتكلم')));

  // Also verify recognized word chips never misclassify بُعْدٍ
  const chips = extractRecognizedWords(verse);
  const budChip = chips.find((c) => c.normalized === 'بعد');
  assert.ok(budChip);
  assert.equal(budChip.shortTag, 'اسم مجرور');
});

test('Phase 5: diacritic-first homograph discrimination (مِنْ vs مَنْ, عِلْم vs عَلَم, إِلَى vs إِلَّا)', () => {
  const min = analyzeMorphology('مِنْ');
  const man = analyzeMorphology('مَنْ');
  assert.equal(min.closedClass?.category, 'preposition');
  assert.equal(man.closedClass?.category, 'interrogative');

  const ilm = analyzeMorphology('عِلْم');
  const alam = analyzeMorphology('عَلَم');
  assert.equal(ilm.lexicon?.surface, 'عِلْم');
  assert.equal(alam.lexicon?.surface, 'عَلَم');

  const ila = analyzeMorphology('إِلَى');
  const illa = analyzeMorphology('إِلَّا');
  assert.equal(ila.closedClass?.category, 'preposition');
  assert.equal(illa.closedClass?.category, 'exception');
});

test('Phase 5: scored multi-hypothesis parser attaches alternateAnalysis on genuinely ambiguous phrase', () => {
  const res = analyzeWithLocalEngine('كتبت الدرس');
  assert.ok(res.entry.alternateAnalysis, 'Expected alternateAnalysis for unvocalized كتبت الدرس');
  assert.ok(res.entry.alternateAnalysis.summary.includes('كتبت'));
});

test('Phase 5: expanded offline lexicon has >630 unique entries, >500 roots, and zero duplicate normalized keys', () => {
  const lexPath = path.resolve(process.cwd(), 'public', 'data', 'lexicon', 'index.json');
  const payload = JSON.parse(fs.readFileSync(lexPath, 'utf8')) as ExpandedLexiconPayload;
  assert.ok(payload.entryCount > 630, `Expected >630 entries, got ${payload.entryCount}`);
  assert.ok(payload.rootCount > 500, `Expected >500 roots, got ${payload.rootCount}`);

  const items = mapExpandedLexiconToItems(payload);
  const normSet = new Set(items.map((i) => i.normalized));
  assert.equal(normSet.size, items.length, 'Expected zero duplicate normalized entries');
  assert.ok(items.some((i) => i.normalizedRoot === 'كتب'), 'Expected root كتب in expanded lexicon');
});

test('Phase 5: formatSurahSubtitle deduplicates سورة cleanly', () => {
  assert.equal(
    formatSurahSubtitle('سُورَةُ الأَنْبِيَاءِ', 69, 'ar'),
    'سُورَةُ الأَنْبِيَاءِ · آية 69'
  );
  assert.equal(formatSurahSubtitle('الفاتحة', 1, 'ar'), 'سورة الفاتحة · آية 1');
});
