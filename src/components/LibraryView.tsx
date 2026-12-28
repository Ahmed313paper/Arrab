import React, { useMemo, useState } from 'react';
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
import { useStrings } from '../lib/i18n';
import { SourceBadge } from './SourceBadge';

type LibraryFilter = 'all' | 'quran' | 'poetry' | 'prose' | 'saved' | 'review';

interface LibraryViewProps {
  entries: GrammarEntry[];
  bookmarks: BookmarkType[];
  lang: LangMode;
  onOpenEntry: (entry: GrammarEntry, wordId?: string) => void;
  onRemoveBookmark: (bookmark: BookmarkType) => void;
  onOpenDataPacks: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  entries,
  bookmarks,
  lang,
  onOpenEntry,
  onRemoveBookmark,
  onOpenDataPacks,
}) => {
  const s = useStrings(lang);
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [search, setSearch] = useState('');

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

      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
        {s.library.packNotice}
      </p>
    </div>
  );
};
