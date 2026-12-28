import React, { useEffect, useMemo, useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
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
import { analyzeMorphology } from '../lib/engine/morphology';
import { loadExpandedLexicon, mapExpandedLexiconToItems } from '../lib/corpusLoader';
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
  const [expandedItems, setExpandedItems] = useState<LexiconSeedItem[]>([]);
  const [visibleLimit, setVisibleLimit] = useState(120);

  // Lazy-load expanded Quran morphology lexicon (4,448+ verified entries, outside main JS bundle)
  useEffect(() => {
    let active = true;
    void loadExpandedLexicon().then((payload) => {
      if (active && payload) {
        setExpandedItems(mapExpandedLexiconToItems(payload));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Merge Dexie lexiconSeed & curated entries FIRST (richer school explanations win), then expanded entries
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
    for (const exp of expandedItems) {
      if (!map.has(exp.normalized)) {
        map.set(exp.normalized, exp);
      }
    }
    return { mergedItems: Array.from(map.values()), byNormalized: map };
  }, [expandedItems, items]);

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

  const morphologicalFallback = useMemo(() => {
    const q = search.trim();
    if (!q || filtered.length > 0) return null;
    if (!/[\u0621-\u064A]/.test(q)) return null;
    const m = analyzeMorphology(q);
    return {
      surface: q,
      stem: m.stem,
      root: m.lexicon?.root || (m.stem.length === 3 ? m.stem.split('').join('-') : undefined),
      pattern: m.lexicon?.pattern || m.inferredPatternLabel,
      wordClass:
        m.lexicon?.wordClass ||
        m.inferredWordClass ||
        (m.isInferredPresentVerb || m.isImperativeVerb ? 'verb' : 'noun'),
      proclitics: m.proclitics.map((p) => `${p.text} (${p.label})`),
      enclitics: m.enclitics.map((e) => `${e.text} (${e.label})`),
    };
  }, [filtered.length, search]);

  const visibleItems = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit]
  );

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
            const morphologicalFallback = useMemo(() => {
    const q = search.trim();
    if (!q || filtered.length > 0) return null;
    if (!/[\u0621-\u064A]/.test(q)) return null;
    const m = analyzeMorphology(q);
    return {
      surface: q,
      stem: m.stem,
      root: m.lexicon?.root || (m.stem.length === 3 ? m.stem.split('').join('-') : undefined),
      pattern: m.lexicon?.pattern || m.inferredPatternLabel,
      wordClass:
        m.lexicon?.wordClass ||
        m.inferredWordClass ||
        (m.isInferredPresentVerb || m.isImperativeVerb ? 'verb' : 'noun'),
      proclitics: m.proclitics.map((p) => `${p.text} (${p.label})`),
      enclitics: m.enclitics.map((e) => `${e.text} (${e.label})`),
    };
  }, [filtered.length, search]);

  const visibleItems = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit]
  );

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
        morphologicalFallback ? (
          <div
            className="rounded-xl border p-5 space-y-3"
            style={{
              borderColor: 'var(--brand-soft-border)',
              backgroundColor: 'var(--surface)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-reading text-2xl font-bold">{morphologicalFallback.surface}</span>
              <span
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold"
                style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'تحليل صرفي تقديري' : 'Estimated Morphology'}</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div style={{ color: 'var(--ink-secondary)' }}>{s.reader.wordClass}</div>
                <div className="mt-0.5 font-semibold">
                  {s.reader.wordClassNames[morphologicalFallback.wordClass]}
                </div>
              </div>
              <div>
                <div style={{ color: 'var(--ink-secondary)' }}>
                  {lang === 'ar' ? 'الجذع المستخلص' : 'Stem'}
                </div>
                <div className="mt-0.5 font-reading text-base font-bold">{morphologicalFallback.stem}</div>
              </div>
              {morphologicalFallback.root && (
                <div>
                  <div style={{ color: 'var(--ink-secondary)' }}>{s.reader.root}</div>
                  <div className="mt-0.5 font-reading text-base font-bold">{morphologicalFallback.root}</div>
                </div>
              )}
              {morphologicalFallback.pattern && (
                <div>
                  <div style={{ color: 'var(--ink-secondary)' }}>{s.reader.pattern}</div>
                  <div className="mt-0.5 font-semibold">{morphologicalFallback.pattern}</div>
                </div>
              )}
            </div>
            {(morphologicalFallback.proclitics.length > 0 || morphologicalFallback.enclitics.length > 0) && (
              <div className="border-t pt-2.5 text-xs space-y-1" style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}>
                {morphologicalFallback.proclitics.length > 0 && (
                  <div>{lang === 'ar' ? 'السوابق: ' : 'Prefixes: '}{morphologicalFallback.proclitics.join(' · ')}</div>
                )}
                {morphologicalFallback.enclitics.length > 0 && (
                  <div>{lang === 'ar' ? 'اللواحق: ' : 'Suffixes: '}{morphologicalFallback.enclitics.join(' · ')}</div>
                )}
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
            {s.lexicon.empty}
          </div>
        )
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleItems.map((item) => (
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
          {filtered.length > visibleLimit && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleLimit((v) => v + 120)}
                className="min-h-[40px] rounded-lg border px-5 py-2 text-xs font-semibold hover:opacity-85"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--accent-text)',
                }}
              >
                {lang === 'ar'
                  ? `عرض المزيد (${filtered.length - visibleLimit} متبقية)`
                  : `Show more (${filtered.length - visibleLimit} remaining)`}
              </button>
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
};
