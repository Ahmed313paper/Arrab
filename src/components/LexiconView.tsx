import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Sparkles,
  Globe,
  ChevronLeft,
  ChevronRight,
  X,
  Copy,
  BookOpen,
  PenLine,
} from 'lucide-react';
import type { LangMode, LexiconSeedItem } from '../types/arrab';
import { normalizeRoot } from '../lib/arabicNormalize';
import {
  CLOSED_CLASS_ENTRIES,
  OPEN_LEXICON_ENTRIES,
  type ClosedClassEntry,
  type OpenLexiconEntry,
} from '../lib/engine/lexiconTables';
import {
  loadExpandedLexicon,
  mapExpandedLexiconToItems,
  openOnlineSearch,
} from '../lib/corpusLoader';
import { analyzeLexiconFallback, rankLexiconSearch } from '../lib/lexiconMorphFallback';
import {
  buildLexiconDetailFromFallback,
  buildLexiconDetailFromItem,
  type LexiconDetailPayload,
} from '../lib/lexiconDetail';
import { useStrings } from '../lib/i18n';
import { SourceBadge } from './SourceBadge';

interface LexiconViewProps {
  items: LexiconSeedItem[];
  lang: LangMode;
  keyboardOpen?: boolean;
  showOnlineSearch?: boolean;
  onCopy?: (text: string) => void;
  onOpenGrammarLesson?: (lessonId: string) => void;
  onParseInHome?: (word: string) => void;
  onDetailOpenChange?: (open: boolean) => void;
  closeDetailSignal?: number;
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
  showOnlineSearch = true,
  onCopy,
  onOpenGrammarLesson,
  onParseInHome,
  onDetailOpenChange,
  closeDetailSignal = 0,
}) => {
  const s = useStrings(lang);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'indeclinable' | 'declinable'>('all');
  const [expandedItems, setExpandedItems] = useState<LexiconSeedItem[]>([]);
  const [visibleLimit, setVisibleLimit] = useState(120);
  const [activeDetail, setActiveDetail] = useState<LexiconDetailPayload | null>(null);

  // Sync detail open state with parent back-guard
  useEffect(() => {
    onDetailOpenChange?.(Boolean(activeDetail));
  }, [activeDetail, onDetailOpenChange]);

  useEffect(() => {
    if (closeDetailSignal > 0) {
      setActiveDetail(null);
    }
  }, [closeDetailSignal]);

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
  const { mergedItems } = useMemo(() => {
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
    return { mergedItems: Array.from(map.values()) };
  }, [expandedItems, items]);

  const filtered = useMemo(
    () => rankLexiconSearch(mergedItems, search, kindFilter),
    [kindFilter, mergedItems, search]
  );

  const morphologicalFallback = useMemo(() => {
    const q = search.trim();
    if (!q || filtered.length > 0) return null;
    if (!/[\u0621-\u064A]/.test(q)) return null;
    return analyzeLexiconFallback(q);
  }, [filtered.length, search]);

  const isFiltered = search.trim().length > 0 || kindFilter !== 'all';

  const visibleItems = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit]
  );

  const Chevron = lang === 'ar' ? ChevronLeft : ChevronRight;

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden gap-4">
      {/* Pinned search header (never scrolls off-screen when keyboard opens) */}
      <div className="shrink-0 space-y-3" style={{ backgroundColor: 'var(--bg)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold">{s.lexicon.title}</h1>
          <span
            className="text-xs font-medium tabular-nums"
            style={{ color: 'var(--ink-secondary)' }}
          >
            {isFiltered
              ? lang === 'ar'
                ? `${filtered.length} من ${mergedItems.length}`
                : `${filtered.length} of ${mergedItems.length}`
              : lang === 'ar'
              ? `${mergedItems.length} كلمة`
              : `${mergedItems.length} words`}
          </span>
        </div>

        <div
          className="flex items-center gap-2 rounded-xl border px-3 py-2"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          <Search
            className="h-4 w-4 shrink-0"
            style={{ color: 'var(--ink-secondary)' }}
            aria-hidden="true"
          />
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

      {/* Scrollable results list (scroll position preserved while detail sheet opens/closes) */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto overflow-x-clip no-scrollbar ${
          keyboardOpen ? 'pb-3' : 'pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-8'
        }`}
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {filtered.length === 0 ? (
          morphologicalFallback ? (
            /* Clickable Estimated Morphology Card (opens full detail sheet) */
            <button
              type="button"
              onClick={() =>
                setActiveDetail(
                  buildLexiconDetailFromFallback(morphologicalFallback, mergedItems)
                )
              }
              className="w-full min-h-[56px] rounded-xl border p-5 space-y-3 text-start transition-opacity hover:opacity-90"
              style={{
                borderColor: 'var(--brand-soft-border)',
                backgroundColor: 'var(--surface)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-reading text-2xl font-bold">
                  {morphologicalFallback.surface}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'ar' ? 'تحليل تقديري' : 'Estimated'}</span>
                  </span>
                  <Chevron
                    className="h-4 w-4"
                    style={{ color: 'var(--ink-muted)' }}
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <div style={{ color: 'var(--ink-secondary)' }}>{s.reader.wordClass}</div>
                  <div className="mt-0.5 font-semibold">
                    {s.reader.wordClassNames[morphologicalFallback.wordClass]}
                  </div>
                </div>
                <div>
                  <div style={{ color: 'var(--ink-secondary)' }}>
                    {lang === 'ar' ? 'الجذع' : 'Stem'}
                  </div>
                  <div className="mt-0.5 font-reading text-base font-bold">
                    {morphologicalFallback.displayStem}
                  </div>
                </div>
                {morphologicalFallback.root && (
                  <div>
                    <div style={{ color: 'var(--ink-secondary)' }}>{s.reader.root}</div>
                    <div className="mt-0.5 font-reading text-base font-bold">
                      {morphologicalFallback.root}
                    </div>
                  </div>
                )}
                {morphologicalFallback.pattern && (
                  <div>
                    <div style={{ color: 'var(--ink-secondary)' }}>{s.reader.pattern}</div>
                    <div className="mt-0.5 font-reading text-base font-bold">
                      {morphologicalFallback.pattern}
                    </div>
                  </div>
                )}
              </div>

              <div className="text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                {lang === 'ar' ? 'اضغط لعرض التفاصيل والبحث' : 'Tap for details & actions'}
              </div>
            </button>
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
                  onClick={() =>
                    setActiveDetail(buildLexiconDetailFromItem(item, mergedItems))
                  }
                  className="flex min-h-[56px] flex-col items-start gap-2 rounded-xl border p-4 text-start transition-opacity hover:opacity-90"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--surface)',
                  }}
                >
                  <div className="w-full flex items-start justify-between gap-2">
                    <span className="font-reading text-2xl font-bold leading-snug">
                      {item.surface}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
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
                      <Chevron
                        className="h-4 w-4"
                        style={{ color: 'var(--ink-muted)' }}
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div
                    className="flex flex-wrap items-center gap-2 text-xs"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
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

                  <p
                    className="text-xs leading-relaxed line-clamp-2"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {item.contextualMeaning}
                  </p>
                </button>
              ))}
            </div>

            {filtered.length > visibleLimit && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((v) => v + 120)}
                  className="min-h-[40px] rounded-xl border px-5 py-2 text-xs font-semibold hover:opacity-85"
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

      {/* Unified Lexicon Detail Sheet (supports curated, corpus, AND estimated fallback cards) */}
      {activeDetail && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center sm:justify-center">
          <div
            className="absolute inset-0 bg-black/55 animate-fade-in"
            onClick={() => setActiveDetail(null)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeDetail.surface}
            className="relative w-full sm:max-w-lg max-h-[85dvh] rounded-t-2xl sm:rounded-2xl border-t sm:border p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 flex flex-col min-h-0 contain-scroll z-[110] shadow-2xl animate-sheet-in"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="mx-auto mb-3 h-1 w-10 rounded-full shrink-0 sm:hidden"
              style={{ backgroundColor: 'var(--border-strong)' }}
              aria-hidden="true"
            />

            {/* Header */}
            <div
              className="flex items-start justify-between gap-3 border-b pb-3 shrink-0"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <h2 className="font-reading text-3xl font-normal tracking-normal leading-[1.9]">
                    {activeDetail.surface}
                  </h2>
                  {activeDetail.kind === 'estimated' ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--brand-soft)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'تحليل تقديري' : 'Estimated'}</span>
                    </span>
                  ) : (
                    <span
                      className="rounded-md px-2 py-0.5 text-xs font-semibold"
                      style={{
                        color: activeDetail.isIndeclinable
                          ? 'var(--role-indeclinable)'
                          : 'var(--role-nominative)',
                        backgroundColor: activeDetail.isIndeclinable
                          ? 'var(--role-indeclinable-soft)'
                          : 'var(--role-nominative-soft)',
                      }}
                    >
                      {activeDetail.isIndeclinable
                        ? s.lexicon.indeclinableBadge
                        : s.lexicon.declinableBadge}
                    </span>
                  )}
                </div>
                <div
                  className="mt-1 flex flex-wrap items-center gap-2 text-xs"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {activeDetail.source && <SourceBadge source={activeDetail.source} lang={lang} />}
                  <span>{activeDetail.shortTag}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {onCopy && (
                  <button
                    type="button"
                    onClick={() =>
                      onCopy(
                        `${activeDetail.surface} — ${activeDetail.shortTag}\n${activeDetail.meaning}`
                      )
                    }
                    aria-label={s.reader.copyIrab}
                    className="flex h-10 w-10 items-center justify-center rounded-full border hover:opacity-80"
                    style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveDetail(null)}
                  aria-label={s.common.close}
                  className="flex h-10 w-10 items-center justify-center rounded-full border hover:opacity-80"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div
              className="mt-4 flex-1 min-h-0 overflow-y-auto contain-scroll no-scrollbar space-y-4 pb-2"
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
              {/* Fixed rule or Meaning */}
              {activeDetail.fixedRule && (
                <div
                  className="rounded-xl p-3.5 space-y-1"
                  style={{ backgroundColor: 'var(--role-indeclinable-soft)' }}
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--role-indeclinable)' }}>
                    {s.lexicon.fixedRuleTitle}
                  </div>
                  <p className="text-sm font-medium leading-relaxed">{activeDetail.fixedRule}</p>
                </div>
              )}

              <section className="space-y-1">
                <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  {s.reader.contextualMeaning}
                </div>
                <p className="text-sm font-semibold leading-relaxed selectable-text">
                  {activeDetail.meaning}
                </p>
              </section>

              {/* Metadata Grid */}
              <div
                className="grid grid-cols-2 sm:grid-cols-3 gap-3 border-t pt-3.5"
                style={{ borderColor: 'var(--border)' }}
              >
                <div>
                  <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    {s.reader.wordClass}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold">
                    {s.reader.wordClassNames[activeDetail.wordClass]}
                  </div>
                </div>
                {activeDetail.displayStem && (
                  <div>
                    <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {lang === 'ar' ? 'الجذع المستخلص' : 'Stem'}
                    </div>
                    <div className="mt-0.5 font-reading text-lg font-bold">
                      {activeDetail.displayStem}
                    </div>
                  </div>
                )}
                {activeDetail.root && (
                  <div>
                    <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {s.reader.root}
                    </div>
                    <div className="mt-0.5 font-reading text-lg font-bold">{activeDetail.root}</div>
                  </div>
                )}
                {activeDetail.pattern && (
                  <div>
                    <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {s.reader.pattern}
                    </div>
                    <div className="mt-0.5 font-reading text-lg font-bold">
                      {activeDetail.pattern}
                    </div>
                  </div>
                )}
                {activeDetail.numberOrPlural && (
                  <div className="col-span-2">
                    <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {s.reader.pluralOrForm}
                    </div>
                    <div className="mt-0.5 text-sm font-semibold">
                      {activeDetail.numberOrPlural}
                    </div>
                  </div>
                )}
              </div>

              {(activeDetail.feminineTaNote ||
                (activeDetail.proclitics && activeDetail.proclitics.length > 0) ||
                (activeDetail.enclitics && activeDetail.enclitics.length > 0) ||
                activeDetail.extraNote) && (
                <div
                  className="border-t pt-3 text-xs space-y-1.5"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                >
                  {activeDetail.feminineTaNote && <div>{activeDetail.feminineTaNote}</div>}
                  {activeDetail.proclitics && activeDetail.proclitics.length > 0 && (
                    <div>
                      {lang === 'ar' ? 'السوابق: ' : 'Prefixes: '}
                      {activeDetail.proclitics.join(' · ')}
                    </div>
                  )}
                  {activeDetail.enclitics && activeDetail.enclitics.length > 0 && (
                    <div>
                      {lang === 'ar' ? 'اللواحق: ' : 'Suffixes: '}
                      {activeDetail.enclitics.join(' · ')}
                    </div>
                  )}
                  {activeDetail.extraNote && <div>{activeDetail.extraNote}</div>}
                </div>
              )}

              {/* Examples */}
              {activeDetail.examples && activeDetail.examples.length > 0 && (
                <section className="border-t pt-3.5 space-y-2" style={{ borderColor: 'var(--border)' }}>
                  <h3 className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                    {s.lexicon.examplesTitle}
                  </h3>
                  <div className="space-y-2">
                    {activeDetail.examples.map((ex, idx) => (
                      <div
                        key={`${ex.caseLabel}-${idx}`}
                        className="rounded-lg border p-3"
                        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-reading text-lg font-bold">{ex.sentence}</span>
                          <span
                            className="text-xs font-semibold"
                            style={{ color: 'var(--accent-text)' }}
                          >
                            {ex.caseLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                          {ex.roleNote}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Clickable Same-Root Siblings */}
              {activeDetail.siblings.length > 0 && (
                <section className="border-t pt-3.5 space-y-2" style={{ borderColor: 'var(--border)' }}>
                  <h3 className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                    {lang === 'ar' ? 'كلمات من نفس الجذر' : 'Same-Root Family'}
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {activeDetail.siblings.map((sib) => (
                      <button
                        key={sib.id}
                        type="button"
                        onClick={() =>
                          setActiveDetail(buildLexiconDetailFromItem(sib, mergedItems))
                        }
                        className="min-h-[34px] rounded-full border px-3 py-1 font-reading text-base font-bold transition-opacity hover:opacity-85"
                        style={{
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--bg)',
                          color: 'var(--ink)',
                        }}
                      >
                        {sib.surface}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Action Buttons Row */}
              <div
                className="flex flex-wrap items-center gap-2 border-t pt-4"
                style={{ borderColor: 'var(--border)' }}
              >
                {activeDetail.lessonId && onOpenGrammarLesson && (
                  <button
                    type="button"
                    onClick={() => {
                      const id = activeDetail.lessonId!;
                      setActiveDetail(null);
                      onOpenGrammarLesson(id);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-85"
                    style={{
                      borderColor: 'var(--brand-soft-border)',
                      backgroundColor: 'var(--brand-soft)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'ar' ? 'افهم القاعدة ←' : 'Learn the Rule →'}</span>
                  </button>
                )}

                {onParseInHome && (
                  <button
                    type="button"
                    onClick={() => {
                      const w = activeDetail.surface;
                      setActiveDetail(null);
                      onParseInHome(w);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-85"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg)',
                      color: 'var(--ink)',
                    }}
                  >
                    <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'ar' ? 'أعربها في جملة' : 'Use in Sentence'}</span>
                  </button>
                )}

                {showOnlineSearch && (
                  <button
                    type="button"
                    onClick={() => openOnlineSearch(`معنى وجذر ${activeDetail.surface}`, 'irab')}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-85"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg)',
                      color: 'var(--ink)',
                    }}
                  >
                    <Globe
                      className="h-3.5 w-3.5"
                      style={{ color: 'var(--accent-text)' }}
                      aria-hidden="true"
                    />
                    <span>
                      {lang === 'ar' ? 'بحث عن المعنى والجذر في الإنترنت' : 'Search Online'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
