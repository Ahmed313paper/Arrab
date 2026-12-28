import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { LangMode, LexiconSeedItem } from '../types/arrab';
import { normalizeArabic, normalizeRoot } from '../lib/arabicNormalize';
import {
  CLOSED_CLASS_ENTRIES,
  LEXICON_STATS,
  OPEN_LEXICON_ENTRIES,
  lookupByRoot,
  searchCuratedLexicon,
  type ClosedClassEntry,
  type OpenLexiconEntry,
} from '../lib/engine/lexiconTables';
import { useStrings } from '../lib/i18n';
import { SourceBadge } from './SourceBadge';

interface LexiconViewProps {
  items: LexiconSeedItem[];
  lang: LangMode;
  keyboardOpen?: boolean;
  onSelectItem: (item: LexiconSeedItem) => void;
}

function closedToSeedItem(cc: ClosedClassEntry, idx: number): LexiconSeedItem {
  const isIndeclinable =
    cc.category !== 'adverb' || Boolean(cc.isIndeclinableAdverb);
  return {
    id: `cur_cc_${cc.normalized}_${idx}`,
    surface: cc.surface,
    normalized: cc.normalized,
    wordClass: cc.wordClass,
    isIndeclinable,
    fixedRule: cc.examSummary,
    shortTag: cc.shortTag,
    role: cc.role,
    contextualMeaning: cc.meaning,
    extraNote: cc.reasoning,
    source: 'verified_local',
  };
}

function openToSeedItem(entry: OpenLexiconEntry, idx: number): LexiconSeedItem {
  const shortTag =
    entry.wordClass === 'verb'
      ? entry.transitivity === 'intransitive'
        ? 'فعل لازم'
        : 'فعل متعدٍ'
      : entry.wordClass === 'proper_noun'
      ? 'اسم علم'
      : entry.isAdjective
      ? 'صفة / اسم'
      : entry.isVerbalNoun
      ? 'مصدر / اسم'
      : 'اسم';

  return {
    id: `cur_op_${entry.normalized}_${entry.wordClass}_${idx}`,
    surface: entry.surface,
    normalized: entry.normalized,
    root: entry.root,
    normalizedRoot: entry.root ? normalizeRoot(entry.root) : undefined,
    pattern: entry.pattern,
    wordClass: entry.wordClass,
    isIndeclinable: false,
    shortTag,
    role: entry.wordClass === 'verb' ? 'verb_particle' : 'nominative',
    contextualMeaning: entry.meaning,
    numberOrPlural: entry.pluralOrForm || entry.presentForm,
    extraNote: entry.diptoteReason,
    source: 'morphology_local',
  };
}

export const LexiconView: React.FC<LexiconViewProps> = ({
  items,
  lang,
  keyboardOpen = false,
  onSelectItem,
}) => {
  const s = useStrings(lang);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'indeclinable' | 'declinable'>('all');

  // Merge Dexie lexiconSeed FIRST so richer existing cards win, then append unique curated entries
  const { mergedItems, byNormalized } = useMemo(() => {
    const map = new Map<string, LexiconSeedItem>();
    for (const item of items) {
      if (!map.has(item.normalized)) {
        map.set(item.normalized, item);
      }
    }
    CLOSED_CLASS_ENTRIES.forEach((cc, idx) => {
      if (!map.has(cc.normalized)) {
        map.set(cc.normalized, closedToSeedItem(cc, idx));
      }
    });
    OPEN_LEXICON_ENTRIES.forEach((entry, idx) => {
      if (!map.has(entry.normalized)) {
        map.set(entry.normalized, openToSeedItem(entry, idx));
      }
    });
    return { mergedItems: Array.from(map.values()), byNormalized: map };
  }, [items]);

  const filtered = useMemo(() => {
    const qNorm = normalizeArabic(search);
    const rNorm = normalizeRoot(search);

    const curatedNormSet = new Set<string>();
    if (qNorm) {
      for (const hit of lookupByRoot(search)) {
        curatedNormSet.add(hit.normalized);
      }
      for (const hit of searchCuratedLexicon(search, LEXICON_STATS.totalCount)) {
        curatedNormSet.add(hit.normalized);
      }
    }

    const matches: LexiconSeedItem[] = [];
    for (const item of mergedItems) {
      if (kindFilter === 'indeclinable' && !item.isIndeclinable) continue;
      if (kindFilter === 'declinable' && item.isIndeclinable) continue;
      if (!qNorm) {
        matches.push(item);
        continue;
      }
      const exactRootHit = Boolean(rNorm && item.normalizedRoot === rNorm);
      if (
        curatedNormSet.has(item.normalized) ||
        exactRootHit ||
        item.normalized.includes(qNorm) ||
        (rNorm && item.normalizedRoot ? item.normalizedRoot.includes(rNorm) : false) ||
        normalizeArabic(item.contextualMeaning).includes(qNorm)
      ) {
        matches.push(item);
      }
    }

    // Ensure root lookup matches remain surfaced even if only in curated index
    if (qNorm) {
      for (const norm of curatedNormSet) {
        const hit = byNormalized.get(norm);
        if (!hit || matches.includes(hit)) continue;
        if (kindFilter === 'indeclinable' && !hit.isIndeclinable) continue;
        if (kindFilter === 'declinable' && hit.isIndeclinable) continue;
        matches.push(hit);
      }
    }

    return matches;
  }, [byNormalized, kindFilter, mergedItems, search]);

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden gap-4">
      {/* Pinned search header (never scrolls off-screen when keyboard opens) */}
      <div className="shrink-0 space-y-3" style={{ backgroundColor: 'var(--bg)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold">{s.lexicon.title}</h1>
          <span
            className="text-xs tabular-nums"
            style={{ color: 'var(--ink-secondary)' }}
            title={`${LEXICON_STATS.totalCount}`}
          >
            {filtered.length} / {mergedItems.length}
          </span>
        </div>

        <div
          className="flex items-center gap-2 rounded-xl border px-3 py-2"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-secondary)' }} aria-hidden="true" />
          <label htmlFor="lexicon-search" className="sr-only">
            {s.lexicon.searchPlaceholder}
          </label>
          <input
            id="lexicon-search"
            type="search"
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={s.lexicon.searchPlaceholder}
            className="w-full min-h-[34px] bg-transparent text-sm focus:outline-none selectable-text"
            style={{ color: 'var(--ink)' }}
          />
        </div>

        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar">
          {([
            ['all', s.lexicon.filterAll],
            ['indeclinable', s.lexicon.filterIndeclinable],
            ['declinable', s.lexicon.filterDeclinable],
          ] as const).map(([id, label]) => {
            const active = kindFilter === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setKindFilter(id)}
                className="min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity"
                style={{
                  backgroundColor: active ? 'var(--brand)' : 'var(--surface-subtle)',
                  color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable results list */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto overflow-x-clip no-scrollbar ${
          keyboardOpen ? 'pb-3' : 'pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-8'
        }`}
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
      {filtered.length === 0 ? (
        <div
          className="rounded-xl border p-6 text-center text-sm"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--surface)',
            color: 'var(--ink-secondary)',
          }}
        >
          {s.lexicon.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectItem(item)}
              className="flex flex-col items-start gap-2 rounded-xl border p-4 text-start transition-opacity hover:opacity-90"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface)',
              }}
            >
              <div className="w-full flex items-start justify-between gap-2">
                <span className="font-reading text-2xl font-bold leading-none">
                  {item.surface}
                </span>
                <span
                  className="text-xs font-semibold px-2 py-0.5 rounded-md whitespace-nowrap"
                  style={{
                    color: item.isIndeclinable
                      ? 'var(--role-indeclinable)'
                      : 'var(--role-nominative)',
                    backgroundColor: item.isIndeclinable
                      ? 'var(--role-indeclinable-soft)'
                      : 'var(--role-nominative-soft)',
                  }}
                >
                  {item.isIndeclinable
                    ? s.lexicon.indeclinableBadge
                    : s.lexicon.declinableBadge}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                <span>{item.shortTag}</span>
                {item.root && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-reading text-sm font-semibold">{item.root}</span>
                  </>
                )}
                {item.pattern && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{item.pattern}</span>
                  </>
                )}
              </div>

              <p className="text-xs leading-relaxed line-clamp-2" style={{ color: 'var(--ink-secondary)' }}>
                {item.contextualMeaning}
              </p>

              <div className="mt-auto pt-1">
                <SourceBadge source={item.source} lang={lang} />
              </div>
            </button>
          ))}
        </div>
      )}
      </div>
    </div>
  );
};
