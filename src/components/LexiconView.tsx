import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { LangMode, LexiconSeedItem } from '../types/arrab';
import { normalizeArabic, normalizeRoot } from '../lib/arabicNormalize';
import { useStrings } from '../lib/i18n';

interface LexiconViewProps {
  items: LexiconSeedItem[];
  lang: LangMode;
  onSelectItem: (item: LexiconSeedItem) => void;
}

export const LexiconView: React.FC<LexiconViewProps> = ({
  items,
  lang,
  onSelectItem,
}) => {
  const s = useStrings(lang);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'indeclinable' | 'declinable'>('all');

  const filtered = useMemo(() => {
    const qNorm = normalizeArabic(search);
    const rNorm = normalizeRoot(search);

    return items.filter((item) => {
      if (kindFilter === 'indeclinable' && !item.isIndeclinable) return false;
      if (kindFilter === 'declinable' && item.isIndeclinable) return false;
      if (!qNorm) return true;
      return (
        item.normalized.includes(qNorm) ||
        (item.normalizedRoot ? item.normalizedRoot.includes(rNorm) : false) ||
        normalizeArabic(item.contextualMeaning).includes(qNorm)
      );
    });
  }, [items, kindFilter, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">{s.lexicon.title}</h1>
        <span className="text-xs tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
          {filtered.length} / {items.length}
        </span>
      </div>

      {/* Search & filter controls */}
      <div className="space-y-3">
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

        <div className="flex flex-wrap items-center gap-1.5">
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
                className="min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-opacity"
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
              className="cv-auto flex flex-col items-start gap-2 rounded-xl border p-4 text-start transition-opacity hover:opacity-90"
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
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
