import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasHemistichSeparator,
  makeCacheKey,
  normalizeArabic,
  normalizeRoot,
  splitHemistichs,
  tokenizeArabic,
} from './arabicNormalize';

test('strips diacritics and tatweel without mutating original variable', () => {
  const uthmani = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
  const result = normalizeArabic(uthmani);
  assert.equal(result, 'بسم الله الرحمن الرحيم');
  // Original vocalized text must remain strictly untouched
  assert.equal(uthmani, 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ');
});

test('normalizes alif variants, ta marbuta, alif maqsura, and tatweel', () => {
  assert.equal(normalizeArabic('أَإِآٱمَدْرَسَـــةٌ عَلَى'), 'اااامدرسه علي');
  assert.equal(normalizeArabic('إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ'), 'انا اعطيناك الكوثر');
});

test('normalizes triliteral root queries with hyphens or spaces', () => {
  assert.equal(normalizeRoot('ك-ت-ب'), 'كتب');
  assert.equal(normalizeRoot('ع ر ب'), 'عرب');
  assert.equal(normalizeRoot('رَ-حِ-مَ'), 'رحم');
});

test('tokenizes Arabic text and detects poetry hemistich separators', () => {
  assert.deepEqual(tokenizeArabic('الْحَمْدُ لِلَّهِ'), ['الحمد', 'لله']);
  assert.equal(hasHemistichSeparator('قِفَا نَبْكِ … بِسِقْطِ اللِّوَى'), true);
  assert.equal(hasHemistichSeparator('الشطر الأول | الشطر الثاني'), true);
  assert.equal(hasHemistichSeparator('الحمد لله رب العالمين'), false);

  const split = splitHemistichs('قفا نبك … بسقط اللوى');
  assert.equal(split.first, 'قفا نبك');
  assert.equal(split.second, 'بسقط اللوى');
});

test('makeCacheKey produces stable keys ignoring diacritics', () => {
  const k1 = makeCacheKey('العِلْمُ نُورٌ', 'prose');
  const k2 = makeCacheKey('العلم نور', 'prose');
  const k3 = makeCacheKey('العلم نور', 'poetry');
  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
});
