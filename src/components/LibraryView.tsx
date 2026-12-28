import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  BookOpen,
  Feather,
  Trash2,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { Bookmark as BookmarkType, GrammarEntry, LangMode } from '../types/arrab';
import { normalizeArabic } from '../lib/arabicNormalize';
import {
  loadPoetryIndex,
  loadQuranIndex,
  normalizeQuranSearchText,
  searchPoetryIndex,
  searchQuranIndex,
  type PoetryIndexPayload,
  type PoetryPoemRecord,
  type PoetrySearchHit,
  type QuranIndexPayload,
  type QuranSearchHit,
  type QuranSurahMeta,
} from '../lib/corpusLoader';
import { useStrings } from '../lib/i18n';
import { ROLE_META } from '../lib/constants';
import type { WeakSpotItem } from '../lib/phase6Tools';

export type LibrarySubView =
  | { type: 'index' }
  | { type: 'surah'; surah: QuranSurahMeta }
  | { type: 'poem'; poem: PoetryPoemRecord };

type LibrarySegment = 'quran' | 'poetry' | 'review';

interface LibraryViewProps {
  entries: GrammarEntry[];
  bookmarks: BookmarkType[];
  weakSpots?: WeakSpotItem[];
  lang: LangMode;
  keyboardOpen?: boolean;
  subView: LibrarySubView;
  onChangeSubView: (next: LibrarySubView) => void;
  onOpenEntry: (entry: GrammarEntry, wordId?: string) => void;
  onOpenQuranHit?: (hit: QuranSearchHit) => void;
  onOpenPoetryHit?: (hit: PoetrySearchHit) => void;
  onRemoveBookmark: (bookmark: BookmarkType) => void;
}

function formatAyahCount(count: number, lang: LangMode): string {
  if (lang === 'en') return `${count} ayahs`;
  if (count >= 3 && count <= 10) return `${count} آيات`;
  return `${count} آية`;
}

function formatVerseCount(count: number, lang: LangMode): string {
  if (lang === 'en') return `${count} verses`;
  if (count === 1) return 'بيت واحد';
  if (count === 2) return 'بيتان';
  if (count >= 3 && count <= 10) return `${count} أبيات`;
  return `${count} بيتاً`;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  entries,
  bookmarks,
  weakSpots = [],
  lang,
  keyboardOpen = false,
  subView,
  onChangeSubView,
  onOpenEntry,
  onOpenQuranHit,
  onOpenPoetryHit,
  onRemoveBookmark,
}) => {
  const s = useStrings(lang);
  const [segment, setSegment] = useState<LibrarySegment>('quran');
  const [search, setSearch] = useState('');
  const [selectedPoet, setSelectedPoet] = useState<string>('all');
  const [quranIndex, setQuranIndex] = useState<QuranIndexPayload | null>(null);
  const [poetryIndex, setPoetryIndex] = useState<PoetryIndexPayload | null>(null);
  const [poemVisibleLimit, setPoemVisibleLimit] = useState(60);

  useEffect(() => {
    let active = true;
    void loadQuranIndex().then((q) => {
      if (active && q) setQuranIndex(q);
    });
    void loadPoetryIndex().then((p) => {
      if (active && p) setPoetryIndex(p);
    });
    return () => {
      active = false;
    };
  }, []);

  const entryMap = useMemo(() => {
    const map = new Map<string, GrammarEntry>();
    for (const e of entries) map.set(e.id, e);
    return map;
  }, [entries]);

  const reviewItems = useMemo(() => {
    const norm = normalizeArabic(search);
    return bookmarks.filter((b) => {
      if (b.kind !== 'review') return false;
      if (norm) return normalizeArabic(b.label).includes(norm);
      return true;
    });
  }, [bookmarks, search]);

  const hasReviewItems = bookmarks.some((b) => b.kind === 'review');
  const normSearch = normalizeQuranSearchText(search);
  const Chevron = lang === 'ar' ? ChevronLeft : ChevronRight;

  // Filtered Surahs
  const filteredSurahs = useMemo(() => {
    if (!quranIndex) return [];
    if (!normSearch) return quranIndex.surahs;
    return quranIndex.surahs.filter(
      (su) =>
        normalizeQuranSearchText(su.ar).includes(normSearch) ||
        su.en.toLowerCase().includes(search.trim().toLowerCase()) ||
        String(su.n) === search.trim()
    );
  }, [normSearch, quranIndex, search]);

  // Direct full-text / fuzzy Ayah hits when user types a phrase (>= 3 chars)
  const quranAyahHits = useMemo(() => {
    if (!quranIndex || !normSearch || normSearch.length < 3) return [];
    return searchQuranIndex(quranIndex, search, 12);
  }, [normSearch, quranIndex, search]);

  // Top poets list for clean filtering
  const poets = useMemo(() => {
    if (!poetryIndex) return [];
    const counts = new Map<string, number>();
    for (const p of poetryIndex.poems) {
      counts.set(p.poet, (counts.get(p.poet) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([name, count]) => ({ name, count }));
  }, [poetryIndex]);

  const filteredPoems = useMemo(() => {
    if (!poetryIndex) return [];
    return poetryIndex.poems.filter((p) => {
      if (selectedPoet !== 'all' && p.poet !== selectedPoet) return false;
      if (!normSearch) return true;
      return (
        normalizeQuranSearchText(p.title).includes(normSearch) ||
        normalizeQuranSearchText(p.poet).includes(normSearch) ||
        p.verses.some((v) => v[2].includes(normSearch))
      );
    });
  }, [normSearch, poetryIndex, selectedPoet]);

  const directPoetryVerseHits = useMemo(() => {
    if (!poetryIndex || !normSearch || normSearch.length < 3) return [];
    return searchPoetryIndex(poetryIndex, search, 10);
  }, [normSearch, poetryIndex, search]);

  const openSurahAyah = (surah: QuranSurahMeta, ayahNum: number, text: string, norm: string) => {
    const existing = entryMap.get(`q_${surah.n}_${ayahNum}`);
    if (existing) {
      onOpenEntry(existing);
      return;
    }
    onOpenQuranHit?.({
      surah: surah.n,
      ayah: ayahNum,
      surahName: surah.ar,
      text,
      normalized: norm,
      score: 2,
      fuzzy: false,
    });
  };

  // =========================================================================
  // Sub-view 1: Surah Ayah Reader List (header rendered cleanly by App.tsx)
  // =========================================================================
  if (subView.type === 'surah') {
    const surah = subView.surah;
    const surahAyahs = quranIndex
      ? quranIndex.ayahs.filter((a) => a[0] === surah.n)
      : [];

    return (
      <div className="space-y-3 pb-6">
        <div className="flex items-center justify-between text-xs px-1" style={{ color: 'var(--ink-secondary)' }}>
          <span>{formatAyahCount(surah.count, lang)}</span>
          <span className="font-mono-ltr tabular-nums" translate="no">
            #{surah.n}
          </span>
        </div>

        <div
          className="rounded-xl border divide-y overflow-clip"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          {surahAyahs.map(([sNum, aNum, text, norm]) => (
            <button
              key={`${sNum}_${aNum}`}
              type="button"
              onClick={() => openSurahAyah(surah, aNum, text, norm)}
              className="flex min-h-[58px] w-full items-start justify-between gap-3 px-4 py-3.5 text-start transition-opacity hover:opacity-85"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <span
                  className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums"
                  style={{
                    backgroundColor: 'var(--brand-soft)',
                    color: 'var(--accent-text)',
                  }}
                >
                  {aNum}
                </span>
                <p className="font-reading text-xl leading-[1.95] flex-1" dir="rtl">
                  {text}
                </p>
              </div>
              <Chevron
                className="h-4 w-4 shrink-0 mt-2.5"
                style={{ color: 'var(--ink-muted)' }}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // Sub-view 2: Poem Verses Reader List (صدر / عجز balanced cleanly)
  // =========================================================================
  if (subView.type === 'poem') {
    const poem = subView.poem;
    return (
      <div className="space-y-3 pb-6">
        <div
          className="flex flex-wrap items-center justify-between gap-2 text-xs px-1"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <span className="font-semibold">{poem.poet}</span>
          <div className="flex items-center gap-2">
            {poem.meter && <span>{poem.meter}</span>}
            {poem.meter && <span aria-hidden="true">·</span>}
            <span className="tabular-nums">{formatVerseCount(poem.verses.length, lang)}</span>
          </div>
        </div>

        <div
          className="rounded-xl border divide-y overflow-clip"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          {poem.verses.map(([h1, h2, vNorm, combined], idx) => (
            <button
              key={`${poem.id}_v${idx}`}
              type="button"
              onClick={() => {
                // Check if bundled verified poetry entry exists first (0-call guard)
                const existing = entries.find(
                  (e) => e.kind === 'poetry' && normalizeQuranSearchText(e.vocalizedText) === vNorm
                );
                if (existing) {
                  onOpenEntry(existing);
                  return;
                }
                onOpenPoetryHit?.({
                  poemId: poem.id,
                  poet: poem.poet,
                  title: poem.title,
                  meter: poem.meter,
                  era: poem.era,
                  firstHemistich: h1,
                  secondHemistich: h2,
                  combined,
                  normalized: vNorm,
                });
              }}
              className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition-opacity hover:opacity-85"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="min-w-0 flex-1 space-y-1 font-reading text-lg sm:text-xl leading-relaxed" dir="rtl">
                <div className="truncate">{h1}</div>
                {h2 && (
                  <div className="truncate text-end opacity-90">{h2}</div>
                )}
              </div>
              <Chevron
                className="h-4 w-4 shrink-0"
                style={{ color: 'var(--ink-muted)' }}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // Root Library Index (Pinned switcher + search, keyboard-safe)
  // =========================================================================
  const surahTotal = quranIndex?.surahCount ?? 114;
  const poemTotal = poetryIndex?.poemCount ?? 491;

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden gap-4">
      <div className="shrink-0 space-y-3" style={{ backgroundColor: 'var(--bg)' }}>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold">{lang === 'ar' ? 'المكتبة' : 'Library'}</h1>
        </div>

        {/* Compact Segmented Switcher: القرآن (114) | الشعر (491) [| للمراجعة if non-empty] */}
        <div
          className={`grid gap-1 rounded-xl p-1 ${
            hasReviewItems ? 'grid-cols-3' : 'grid-cols-2'
          }`}
          style={{ backgroundColor: 'var(--surface-subtle)' }}
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={segment === 'quran'}
            onClick={() => {
              setSegment('quran');
              setSearch('');
            }}
            className="min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap tabular-nums transition-opacity"
            style={{
              backgroundColor: segment === 'quran' ? 'var(--surface)' : 'transparent',
              color: segment === 'quran' ? 'var(--accent-text)' : 'var(--ink-secondary)',
            }}
          >
            {lang === 'ar' ? `القرآن (${surahTotal})` : `Quran (${surahTotal})`}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={segment === 'poetry'}
            onClick={() => {
              setSegment('poetry');
              setSearch('');
            }}
            className="min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap tabular-nums transition-opacity"
            style={{
              backgroundColor: segment === 'poetry' ? 'var(--surface)' : 'transparent',
              color: segment === 'poetry' ? 'var(--accent-text)' : 'var(--ink-secondary)',
            }}
          >
            {lang === 'ar' ? `الشعر (${poemTotal})` : `Poetry (${poemTotal})`}
          </button>

          {hasReviewItems && (
            <button
              type="button"
              role="tab"
              aria-selected={segment === 'review'}
              onClick={() => {
                setSegment('review');
                setSearch('');
              }}
              className="min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap tabular-nums transition-opacity"
              style={{
                backgroundColor: segment === 'review' ? 'var(--surface)' : 'transparent',
                color: segment === 'review' ? 'var(--accent-text)' : 'var(--ink-secondary)',
              }}
            >
              {lang === 'ar'
                ? `للمراجعة (${reviewItems.length})`
                : `Review (${reviewItems.length})`}
            </button>
          )}
        </div>

        {/* Pinned Search Box */}
        <div
          className="flex items-center gap-2 rounded-xl border px-3 py-2"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          <Search
            className="h-4 w-4 shrink-0"
            style={{ color: 'var(--ink-secondary)' }}
            aria-hidden="true"
          />
          <label htmlFor="library-search" className="sr-only">
            {s.library.searchPlaceholder}
          </label>
          <input
            id="library-search"
            type="search"
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              segment === 'quran'
                ? lang === 'ar'
                  ? 'ابحث باسم السورة أو جزء من آية...'
                  : 'Search surah name or ayah phrase...'
                : segment === 'poetry'
                ? lang === 'ar'
                  ? 'ابحث بالشاعر أو مطلع القصيدة...'
                  : 'Search by poet or verse...'
                : s.library.searchPlaceholder
            }
            className="w-full min-h-[34px] bg-transparent text-sm focus:outline-none selectable-text"
            style={{ color: 'var(--ink)' }}
          />
        </div>

        {/* Poet filter strip when in Poetry segment */}
        {segment === 'poetry' && poets.length > 0 && !search.trim() && (
          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              aria-pressed={selectedPoet === 'all'}
              onClick={() => {
                setSelectedPoet('all');
                setPoemVisibleLimit(60);
              }}
              className="min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0"
              style={{
                backgroundColor: selectedPoet === 'all' ? 'var(--brand)' : 'var(--surface-subtle)',
                color: selectedPoet === 'all' ? '#FFFFFF' : 'var(--ink-secondary)',
              }}
            >
              {lang === 'ar' ? 'كل الشعراء' : 'All Poets'}
            </button>
            {poets.map((pt) => {
              const active = selectedPoet === pt.name;
              return (
                <button
                  key={pt.name}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedPoet(pt.name);
                    setPoemVisibleLimit(60);
                  }}
                  className="min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: active ? 'var(--brand)' : 'var(--surface-subtle)',
                    color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                  }}
                >
                  {pt.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Scrollable Body */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto overflow-x-clip no-scrollbar ${
          keyboardOpen ? 'pb-3' : 'pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-8'
        }`}
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {/* Slim weak-spot strip if user completed quizzes */}
        {weakSpots.length > 0 && segment === 'review' && (
          <div
            className="mb-3 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-xs"
            style={{ backgroundColor: 'var(--brand-soft)' }}
          >
            <span className="font-bold" style={{ color: 'var(--accent-text)' }}>
              {lang === 'ar' ? 'نقاط تحتاج مراجعة:' : 'Topics to review:'}
            </span>
            {weakSpots.slice(0, 4).map((ws) => (
              <span
                key={ws.role}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold tabular-nums"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface)',
                  color: ROLE_META[ws.role].colorVar,
                }}
              >
                <span>{lang === 'ar' ? ROLE_META[ws.role].ar : ROLE_META[ws.role].en}</span>
                <span className="opacity-75">({ws.missedCount})</span>
              </span>
            ))}
          </div>
        )}

        {/* Segment 1: Quran 114-Surah Index + Full-Text Ayah Hits */}
        {segment === 'quran' && (
          <div className="space-y-4">
            {quranAyahHits.length > 0 && onOpenQuranHit && (
              <section className="space-y-2">
                <h2 className="text-xs font-bold px-1" style={{ color: 'var(--ink-secondary)' }}>
                  {lang === 'ar' ? 'الآيات المطابقة' : 'Matching Ayahs'}
                </h2>
                <div
                  className="rounded-xl border divide-y overflow-clip"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                >
                  {quranAyahHits.map((hit) => (
                    <button
                      key={`qh_${hit.surah}_${hit.ayah}`}
                      type="button"
                      onClick={() => onOpenQuranHit(hit)}
                      className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition-opacity hover:opacity-85"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--accent-text)' }}>
                          <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="font-semibold">
                            {hit.surahName} · {lang === 'ar' ? `الآية ${hit.ayah}` : `Ayah ${hit.ayah}`}
                          </span>
                        </div>
                        <p className="font-reading text-xl leading-relaxed truncate" dir="rtl">
                          {hit.text}
                        </p>
                      </div>
                      <Chevron
                        className="h-4 w-4 shrink-0"
                        style={{ color: 'var(--ink-muted)' }}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {filteredSurahs.length > 0 ? (
              <div
                className="rounded-xl border divide-y overflow-clip"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
              >
                {filteredSurahs.map((su) => (
                  <button
                    key={su.n}
                    type="button"
                    onClick={() => onChangeSubView({ type: 'surah', surah: su })}
                    className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-start transition-opacity hover:opacity-85"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold tabular-nums"
                        style={{
                          backgroundColor: 'var(--brand-soft)',
                          color: 'var(--accent-text)',
                        }}
                      >
                        {su.n}
                      </span>
                      <div className="min-w-0">
                        <div className="font-reading text-lg font-bold leading-snug truncate">
                          {su.ar}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="text-xs font-medium tabular-nums"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        {formatAyahCount(su.count, lang)}
                      </span>
                      <Chevron
                        className="h-4 w-4"
                        style={{ color: 'var(--ink-muted)' }}
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                ))}
              </div>
            ) : quranAyahHits.length === 0 ? (
              <div
                className="rounded-xl border p-6 text-center text-sm"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--ink-secondary)',
                }}
              >
                {quranIndex
                  ? s.lexicon.empty
                  : lang === 'ar'
                  ? 'جارٍ تحميل فهرس القرآن الكريم...'
                  : 'Loading Quran index...'}
              </div>
            ) : null}
          </div>
        )}

        {/* Segment 2: Poetry Structured Index */}
        {segment === 'poetry' && (
          <div className="space-y-4">
            {directPoetryVerseHits.length > 0 && onOpenPoetryHit && (
              <section className="space-y-2">
                <h2 className="text-xs font-bold px-1" style={{ color: 'var(--ink-secondary)' }}>
                  {lang === 'ar' ? 'أبيات مطابقة' : 'Matching Verses'}
                </h2>
                <div
                  className="rounded-xl border divide-y overflow-clip"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                >
                  {directPoetryVerseHits.map((hit, idx) => (
                    <button
                      key={`pv_${hit.poemId}_${idx}`}
                      type="button"
                      onClick={() => onOpenPoetryHit(hit)}
                      className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition-opacity hover:opacity-85"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--accent-text)' }}>
                          <Feather className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="font-semibold truncate">
                            {hit.poet} · {hit.title}
                          </span>
                        </div>
                        <p className="font-reading text-lg leading-relaxed truncate" dir="rtl">
                          {hit.combined}
                        </p>
                      </div>
                      <Chevron
                        className="h-4 w-4 shrink-0"
                        style={{ color: 'var(--ink-muted)' }}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {filteredPoems.length > 0 ? (
              <div className="space-y-3">
                <div
                  className="rounded-xl border divide-y overflow-clip"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                >
                  {filteredPoems.slice(0, poemVisibleLimit).map((poem) => (
                    <button
                      key={poem.id}
                      type="button"
                      onClick={() => onChangeSubView({ type: 'poem', poem })}
                      className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition-opacity hover:opacity-85"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="font-reading text-lg font-bold leading-snug truncate">
                          {poem.title}
                        </div>
                        <div
                          className="flex flex-wrap items-center gap-2 text-xs"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          <span className="font-medium">{poem.poet}</span>
                          {poem.meter && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{poem.meter}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatVerseCount(poem.verses.length, lang)}
                          </span>
                        </div>
                      </div>
                      <Chevron
                        className="h-4 w-4 shrink-0"
                        style={{ color: 'var(--ink-muted)' }}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>

                {filteredPoems.length > poemVisibleLimit && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => setPoemVisibleLimit((v) => v + 60)}
                      className="min-h-[40px] rounded-xl border px-5 py-2 text-xs font-semibold hover:opacity-85"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--surface)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      {lang === 'ar'
                        ? `عرض المزيد (${filteredPoems.length - poemVisibleLimit} متبقية)`
                        : `Show more (${filteredPoems.length - poemVisibleLimit} more)`}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div
                className="rounded-xl border p-6 text-center text-sm"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--ink-secondary)',
                }}
              >
                {poetryIndex
                  ? s.lexicon.empty
                  : lang === 'ar'
                  ? 'جارٍ تحميل أرشيف الشعر...'
                  : 'Loading poetry archive...'}
              </div>
            )}
          </div>
        )}

        {/* Segment 3: Review Queue (only shown when non-empty) */}
        {segment === 'review' && (
          reviewItems.length === 0 ? (
            <div
              className="rounded-xl border p-6 text-center text-sm space-y-2"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink-secondary)',
              }}
            >
              <RotateCcw className="h-6 w-6 mx-auto opacity-60" aria-hidden="true" />
              <p>{s.library.emptyReview}</p>
            </div>
          ) : (
            <div
              className="rounded-xl border divide-y overflow-clip"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
            >
              {reviewItems.map((bm) => {
                const entry = entryMap.get(bm.entryId);
                return (
                  <div
                    key={bm.id}
                    className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3.5"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <button
                      type="button"
                      disabled={!entry}
                      onClick={() => entry && onOpenEntry(entry, bm.wordId)}
                      className="min-w-0 flex-1 text-start"
                    >
                      <div className="font-reading text-xl font-bold truncate">{bm.label}</div>
                      {bm.sublabel && (
                        <div className="text-xs truncate" style={{ color: 'var(--ink-secondary)' }}>
                          {bm.sublabel}
                        </div>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveBookmark(bm)}
                      aria-label={`${s.library.remove} ${bm.label}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border hover:opacity-80"
                      style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )
        )}
      </div>
    </div>
  );
};
