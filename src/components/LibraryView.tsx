import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  BookOpen,
  Feather,
  FileText,
  Trash2,
  Bookmark,
  RotateCcw,
} from 'lucide-react';
import type { Bookmark as BookmarkType, GrammarEntry, LangMode } from '../types/arrab';
import { normalizeArabic } from '../lib/arabicNormalize';
import {
  loadPoetryIndex,
  loadQuranIndex,
  searchPoetryIndex,
  searchQuranIndex,
  type PoetryIndexPayload,
  type PoetrySearchHit,
  type QuranIndexPayload,
  type QuranSearchHit,
} from '../lib/corpusLoader';
import { useStrings } from '../lib/i18n';
import { ROLE_META } from '../lib/constants';
import type { WeakSpotItem } from '../lib/phase6Tools';
import { SourceBadge } from './SourceBadge';

type LibraryFilter = 'all' | 'quran' | 'poetry' | 'prose' | 'saved' | 'review';

interface LibraryViewProps {
  entries: GrammarEntry[];
  bookmarks: BookmarkType[];
  weakSpots?: WeakSpotItem[];
  lang: LangMode;
  onOpenEntry: (entry: GrammarEntry, wordId?: string) => void;
  onOpenQuranHit?: (hit: QuranSearchHit) => void;
  onOpenPoetryHit?: (hit: PoetrySearchHit) => void;
  onRemoveBookmark: (bookmark: BookmarkType) => void;
  onOpenDataPacks: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  entries,
  bookmarks,
  weakSpots = [],
  lang,
  onOpenEntry,
  onOpenQuranHit,
  onOpenPoetryHit,
  onRemoveBookmark,
  onOpenDataPacks,
}) => {
  const s = useStrings(lang);
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [search, setSearch] = useState('');
  const [quranIndex, setQuranIndex] = useState<QuranIndexPayload | null>(null);
  const [poetryIndex, setPoetryIndex] = useState<PoetryIndexPayload | null>(null);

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

  const savedEntryIds = useMemo(
    () => new Set(bookmarks.filter((b) => b.kind === 'saved').map((b) => b.entryId)),
    [bookmarks]
  );

  const normSearch = normalizeArabic(search);

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (filter === 'quran' && e.kind !== 'quran') return false;
      if (filter === 'poetry' && e.kind !== 'poetry') return false;
      if (filter === 'prose' && e.kind !== 'prose') return false;
      if (filter === 'saved' && !savedEntryIds.has(e.id)) return false;
      if (normSearch) {
        return (
          e.normalizedText.includes(normSearch) ||
          normalizeArabic(e.title).includes(normSearch) ||
          (e.poet ? normalizeArabic(e.poet).includes(normSearch) : false)
        );
      }
      return true;
    });
  }, [entries, filter, normSearch, savedEntryIds]);

  const reviewItems = useMemo(() => {
    return bookmarks.filter((b) => {
      if (b.kind !== 'review') return false;
      if (normSearch) return normalizeArabic(b.label).includes(normSearch);
      return true;
    });
  }, [bookmarks, normSearch]);

  const filters: Array<{ id: LibraryFilter; label: string }> = [
    { id: 'all', label: s.library.filterAll },
    { id: 'quran', label: s.library.filterQuran },
    { id: 'poetry', label: s.library.filterPoetry },
    { id: 'prose', label: s.library.filterProse },
    { id: 'saved', label: s.library.filterSaved },
    { id: 'review', label: s.library.filterReview },
  ];

  const extraQuranHits = useMemo(() => {
    if (!quranIndex || !normSearch || normSearch.length < 3) return [];
    if (filter !== 'all' && filter !== 'quran') return [];
    const existingIds = new Set(entries.map((e) => e.id));
    return searchQuranIndex(quranIndex, search, 12).filter(
      (h) => !existingIds.has(`q_${h.surah}_${h.ayah}`)
    );
  }, [entries, filter, normSearch, quranIndex, search]);

  const extraPoetryHits = useMemo(() => {
    if (!poetryIndex) return [];
    if (filter !== 'all' && filter !== 'poetry') return [];
    if (normSearch.length >= 2) {
      return searchPoetryIndex(poetryIndex, search, 12);
    }
    if (filter === 'poetry') {
      return poetryIndex.poems.slice(0, 15).map((p) => ({
        poemId: p.id,
        poet: p.poet,
        title: p.title,
        meter: p.meter,
        era: p.era,
        firstHemistich: p.verses[0][0],
        secondHemistich: p.verses[0][1],
        combined: p.verses[0][3],
        normalized: p.verses[0][2],
      }));
    }
    return [];
  }, [filter, normSearch, poetryIndex, search]);

  const getKindIcon = (kind: GrammarEntry['kind']) =>
    kind === 'quran' ? BookOpen : kind === 'poetry' ? Feather : FileText;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold truncate">{s.library.title}</h1>
        <button
          type="button"
          onClick={onOpenDataPacks}
          className="inline-flex min-h-[34px] items-center rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-85"
          style={{
            borderColor: 'var(--brand-soft-border)',
            backgroundColor: 'var(--brand-soft)',
            color: 'var(--accent-text)',
          }}
        >
          {s.bridge.goToPacksBtn}
        </button>
      </div>

      {/* Slim local weak-spot tracker — appears ONLY after completing at least 1 quiz */}
      {weakSpots.length > 0 && (
        <div
          className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-xs"
          style={{
            borderColor: 'var(--brand-soft-border)',
            backgroundColor: 'var(--brand-soft)',
          }}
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

      {/* Search + filter bar */}
      <div className="space-y-3">
        <div
          className="flex items-center gap-2 rounded-xl border px-3 py-2"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-secondary)' }} aria-hidden="true" />
          <label htmlFor="library-search" className="sr-only">
            {s.library.searchPlaceholder}
          </label>
          <input
            id="library-search"
            type="search"
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={s.library.searchPlaceholder}
            className="w-full min-h-[32px] bg-transparent text-sm focus:outline-none selectable-text"
            style={{ color: 'var(--ink)' }}
          />
        </div>

        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar">
          {filters.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f.id)}
                className="min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity"
                style={{
                  backgroundColor: active ? 'var(--brand)' : 'var(--surface-subtle)',
                  color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Review queue */}
      {filter === 'review' ? (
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
                  className="cv-auto flex items-center justify-between gap-3 px-4 py-3.5"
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
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border hover:opacity-80"
                    style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )
      ) : filteredEntries.length === 0 ? (
        <div
          className="rounded-xl border p-6 text-center text-sm space-y-2"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--surface)',
            color: 'var(--ink-secondary)',
          }}
        >
          <Bookmark className="h-6 w-6 mx-auto opacity-60" aria-hidden="true" />
          <p>{filter === 'saved' ? s.library.emptySaved : s.lexicon.empty}</p>
        </div>
      ) : (
        <div
          className="rounded-xl border divide-y overflow-clip"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          {filteredEntries.map((entry) => {
            const Icon = getKindIcon(entry.kind);
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onOpenEntry(entry)}
                className="cv-auto flex w-full flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-4 text-start transition-opacity hover:opacity-85"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                    <span className="truncate font-medium">{entry.title}</span>
                  </div>
                  <p className="font-reading text-xl leading-relaxed truncate">
                    {entry.vocalizedText}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <SourceBadge source={entry.source} lang={lang} />
                  <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                    {lang === 'ar' ? `${entry.words.length} كلمة` : `${entry.words.length} words`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {extraQuranHits.length > 0 && onOpenQuranHit && (
        <div className="space-y-2">
          <div className="text-xs font-bold" style={{ color: 'var(--ink-secondary)' }}>
            {lang === 'ar' ? 'نتائج القرآن الكريم (كامل المصحف)' : 'Full Quran Corpus Matches'}
          </div>
          <div
            className="rounded-xl border divide-y overflow-clip"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          >
            {extraQuranHits.map((hit) => (
              <button
                key={`qh_${hit.surah}_${hit.ayah}`}
                type="button"
                onClick={() => onOpenQuranHit(hit)}
                className="flex w-full flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3.5 text-start transition-opacity hover:opacity-85"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    <BookOpen className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                    <span className="font-medium">{hit.surahName} — الآية {hit.ayah}</span>
                  </div>
                  <p className="font-reading text-xl leading-relaxed truncate">{hit.text}</p>
                </div>
                <SourceBadge source="verified_local" lang={lang} />
              </button>
            ))}
          </div>
        </div>
      )}

      {extraPoetryHits.length > 0 && onOpenPoetryHit && (
        <div className="space-y-2">
          <div className="text-xs font-bold" style={{ color: 'var(--ink-secondary)' }}>
            {lang === 'ar' ? 'أرشيف الشعر العربي الكلاسيكي' : 'Classical Arabic Poetry Archive'}
          </div>
          <div
            className="rounded-xl border divide-y overflow-clip"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          >
            {extraPoetryHits.map((hit, idx) => (
              <button
                key={`ph_${hit.poemId}_${idx}`}
                type="button"
                onClick={() => onOpenPoetryHit(hit)}
                className="flex w-full flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3.5 text-start transition-opacity hover:opacity-85"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    <Feather className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                    <span className="truncate font-medium">
                      {hit.poet} — {hit.title}
                    </span>
                  </div>
                  <p className="font-reading text-lg leading-relaxed truncate">{hit.combined}</p>
                </div>
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-md whitespace-nowrap shrink-0"
                  style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                >
                  {s.bridge.poetryArchiveBadge}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

    </div>
  );
};
