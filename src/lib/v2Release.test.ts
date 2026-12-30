import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  APP_VERSION,
  resolveVisualRole,
  shouldShowReaderSubtitle,
} from './constants';
import { analyzeWithLocalEngine } from './engine/arrabEngine';
import {
  GRAMMAR_LESSONS,
  GRAMMAR_LESSON_MAP,
  GRAMMAR_TRACKS,
  roleToLessonId,
} from '../data/grammarGuide';
import {
  buildLexiconDetailFromFallback,
  buildLexiconDetailFromItem,
} from './lexiconDetail';
import { analyzeLexiconFallback } from './lexiconMorphFallback';
import { LEXICON_SEED } from '../data/lexiconSeed';
import {
  mapExpandedLexiconToItems,
  type ExpandedLexiconPayload,
  type PoetryIndexPayload,
  type QuranIndexPayload,
} from './corpusLoader';
import { resolveBackStep } from './navigationBack';
import { routeInput } from './router';
import { VERIFIED_CORPUS_SEED } from '../data/corpusSeed';

import { compareSemver, isUpdateNewer } from './updateCheck';

test('v2.6.1: APP_VERSION is 2.6.1 and distinct verb vs particle visual roles work', () => {
  assert.equal(APP_VERSION, '2.6.1');
  const res = analyzeWithLocalEngine('اغمضتها كي لا تفيض فامطرت');
  const [w1, w2, w3, w4, w5] = res.entry.words;
  assert.equal(resolveVisualRole(w1), 'verb');
  assert.equal(resolveVisualRole(w2), 'particle');
  assert.equal(resolveVisualRole(w3), 'particle');
  assert.equal(resolveVisualRole(w4), 'verb');
  assert.equal(resolveVisualRole(w5), 'verb');
});

test('v2.0: Reader subtitle suppression hides duplicate prose titles and keeps distinct references', () => {
  assert.equal(
    shouldShowReaderSubtitle('اغمضتها كي لا تفيض فامطرت', 'اغمضتها كي لا تفيض فامطرت'),
    false
  );
  assert.equal(
    shouldShowReaderSubtitle('اغمضتها كي لا تفيض فامطرت', 'أَغْمَضْتُهَا كَيْ لَا تَفِيضَ فَأَمْطَرَتْ'),
    false
  );
  assert.equal(
    shouldShowReaderSubtitle('سُورَةُ الأَنْبِيَاءِ — الآية 69', 'سُورَةُ الأَنْبِيَاءِ · آية 69'),
    true
  );
  assert.equal(shouldShowReaderSubtitle('العلم نور', undefined), false);
});

test('v2.0: Every Lexicon entry type (curated, expanded corpus, estimated fallback) builds a valid clickable detail payload', () => {
  const lexPath = path.resolve(process.cwd(), 'public/data/lexicon/index.json');
  const payload = JSON.parse(fs.readFileSync(lexPath, 'utf8')) as ExpandedLexiconPayload;
  const expanded = mapExpandedLexiconToItems(payload);
  const all = [...LEXICON_SEED, ...expanded.slice(0, 200)];

  // 1. Curated item
  const curatedDetail = buildLexiconDetailFromItem(LEXICON_SEED[0], all);
  assert.equal(curatedDetail.kind, 'curated');
  assert.ok(curatedDetail.surface.length > 0);
  assert.ok(curatedDetail.meaning.length > 0);

  // 2. Expanded Quran corpus item
  const corpusDetail = buildLexiconDetailFromItem(expanded[0], all);
  assert.equal(corpusDetail.kind, 'corpus');
  assert.ok(corpusDetail.surface.length > 0);
  assert.ok(corpusDetail.meaning.length > 0);

  // 3. Estimated fallback card (وئيدة)
  const fb = analyzeLexiconFallback('وئيدة');
  const estDetail = buildLexiconDetailFromFallback(fb, all);
  assert.equal(estDetail.kind, 'estimated');
  assert.equal(estDetail.surface, 'وئيدة');
  assert.equal(estDetail.displayStem, 'وئيد');
  assert.equal(estDetail.root, 'و-أ-د');
  assert.equal(estDetail.pattern, 'فَعِيلَة');
  assert.ok(estDetail.meaning.length > 0);
});

test('v2.0: Grammar Guide has unique IDs, all 6 tracks populated, all examples parse locally, and all roleToLessonId links resolve', () => {
  assert.equal(GRAMMAR_TRACKS.length, 6);
  const ids = new Set<string>();
  for (const l of GRAMMAR_LESSONS) {
    assert.ok(!ids.has(l.id), `Duplicate lesson ID: ${l.id}`);
    ids.add(l.id);
    assert.ok(l.examples.length > 0, `Lesson ${l.id} has no examples`);
    for (const ex of l.examples) {
      const parsed = analyzeWithLocalEngine(ex.sentence);
      assert.notEqual(
        parsed.confidence,
        'low',
        `Grammar example failed local parse: "${ex.sentence}" (lesson ${l.id})`
      );
      assert.ok(parsed.entry.words.length > 0);
    }
  }

  for (const track of GRAMMAR_TRACKS) {
    const count = GRAMMAR_LESSONS.filter((l) => l.trackId === track.id).length;
    assert.ok(count >= 3, `Track ${track.id} should have >= 3 lessons, got ${count}`);
  }

  // Test roleToLessonId across representative roles
  const sampleTags = [
    'فاعل مرفوع',
    'نائب فاعل مرفوع',
    'مفعول به منصوب',
    'مفعول به ثانٍ منصوب',
    'مفعول مطلق منصوب',
    'مفعول لأجله منصوب',
    'حال مفردة منصوبة',
    'ظرف زمان منصوب',
    'نعت مرفوع',
    'بدل مطابق مجرور',
    'توكيد معنوي مرفوع',
    'مضاف إليه مجرور',
    'اسم مجرور',
    'منادى مبني',
    'اسم كان مرفوع',
    'خبر إنّ مرفوع',
    'اسم موصول',
    'مستثنى منصوب',
    'اسم معطوف مرفوع',
    'لا النافية',
  ];
  for (const shortTag of sampleTags) {
    const lessonId = roleToLessonId({
      shortTag,
      examSummary: shortTag,
      role: 'nominative',
      lexicon: { contextualMeaning: '', wordClass: 'noun' },
    });
    assert.ok(lessonId && GRAMMAR_LESSON_MAP[lessonId], `Unmapped role tag: ${shortTag}`);
  }
});

test('v2.0: Library index integrity (114 Surahs = 6,236 Ayahs; 491 Poems = 3,932 Verses) & 0-call Quran routing guard', () => {
  const qPath = path.resolve(process.cwd(), 'public/data/quran/index.json');
  const qData = JSON.parse(fs.readFileSync(qPath, 'utf8')) as QuranIndexPayload;
  assert.equal(qData.surahs.length, 114);
  const sumAyahs = qData.surahs.reduce((acc, s) => acc + s.count, 0);
  assert.equal(sumAyahs, 6236);
  assert.equal(qData.ayahs.length, 6236);

  const pPath = path.resolve(process.cwd(), 'public/data/poetry/index.json');
  const pData = JSON.parse(fs.readFileSync(pPath, 'utf8')) as PoetryIndexPayload;
  assert.equal(pData.poems.length, 491);
  const sumVerses = pData.poems.reduce((acc, p) => acc + p.verses.length, 0);
  assert.equal(sumVerses, 3932);

  // Strict 0-call guard: routing a stored Quran ayah returns entry_hit with verified_local
  const routed = routeInput({
    text: 'الحمد لله رب العالمين',
    modeHint: 'quran',
    corpusEntries: VERIFIED_CORPUS_SEED,
    userEntries: [],
    lexiconItems: LEXICON_SEED,
  });
  assert.equal(routed.type, 'entry_hit');
  if (routed.type === 'entry_hit') {
    assert.equal(routed.entry.source, 'verified_local');
  }
});

test('v2.0: Hierarchical back-stack unwinds Settings, Grammar Lesson, Surah, and Lexicon Detail cleanly', () => {
  const base = {
    hasConfirm: false,
    hasDownload: false,
    hasMobileSheet: false,
    overlayType: 'none' as const,
    quizMode: false,
    quizRevealed: false,
    settingsOpen: false,
    settingsSub: 'root' as const,
    tab: 'home' as const,
    hasActiveGrammarLesson: false,
    hasActiveLibrarySub: false,
    hasActiveLexiconDetail: false,
  };

  // Settings sub -> Settings root -> prior tab
  assert.equal(
    resolveBackStep({ ...base, tab: 'library', settingsOpen: true, settingsSub: 'general' }),
    'settings_to_root'
  );
  assert.equal(
    resolveBackStep({ ...base, tab: 'library', settingsOpen: true, settingsSub: 'root' }),
    'close_settings'
  );

  // Grammar lesson -> Grammar list -> Home
  assert.equal(
    resolveBackStep({ ...base, tab: 'grammar', hasActiveGrammarLesson: true }),
    'close_grammar_lesson'
  );
  assert.equal(
    resolveBackStep({ ...base, tab: 'grammar', hasActiveGrammarLesson: false }),
    'go_home'
  );

  // Surah/Poem -> Library index
  assert.equal(
    resolveBackStep({ ...base, tab: 'library', hasActiveLibrarySub: true }),
    'close_library_sub'
  );

  // Lexicon detail -> Lexicon list
  assert.equal(
    resolveBackStep({ ...base, tab: 'lexicon', hasActiveLexiconDetail: true }),
    'close_lexicon_detail'
  );
});

test('v2.6.1: update semver comparison detects newer releases and clears stale updates', () => {
  assert.equal(compareSemver('2.7.0', '2.6.1') > 0, true);
  assert.equal(isUpdateNewer('2.7.0', '2.6.1'), true);
  assert.equal(isUpdateNewer('2.6.1', '2.6.1'), false);
  assert.equal(isUpdateNewer('2.6.0', '2.6.1'), false);
  // Simulate clearing stale availableUpdate once installed version catches up
  const stale = { version: '2.6.1' };
  const cleared = isUpdateNewer(stale.version, '2.6.1') ? stale : null;
  assert.equal(cleared, null);
});
