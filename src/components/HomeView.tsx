import React, { useRef, useEffect } from 'react';
import {
  Search,
  ClipboardPaste,
  X,
  BookOpen,
  Feather,
  Clock,
  Trash2,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import type { GrammarEntry, HistoryItem, LangMode } from '../types/arrab';
import type { RouterModeHint } from '../lib/router';
import { BRAND_ASSETS } from '../lib/constants';
import { useStrings } from '../lib/i18n';
import { BlueprintCircles } from './BlueprintBackdrop';
import { SourceBadge } from './SourceBadge';

interface HomeViewProps {
  query: string;
  modeHint: RouterModeHint;
  lang: LangMode;
  corpusEntries: GrammarEntry[];
  history: HistoryItem[];
  onQueryChange: (val: string) => void;
  onModeChange: (mode: RouterModeHint) => void;
  onAnalyze: (textOverride?: string, modeOverride?: RouterModeHint) => void;
  onOpenEntry: (entry: GrammarEntry) => void;
  onClearHistory: () => void;
  onSelectHistory: (item: HistoryItem) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  query,
  modeHint,
  lang,
  corpusEntries,
  history,
  onQueryChange,
  onModeChange,
  onAnalyze,
  onOpenEntry,
  onClearHistory,
  onSelectHistory,
}) => {
  const s = useStrings(lang);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Desktop shortcut: Ctrl/Cmd+K or "/" focuses analyzer input
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) onQueryChange(text);
    } catch {
      inputRef.current?.focus();
    }
  };

  const modes: Array<{ id: RouterModeHint; label: string }> = [
    { id: 'auto', label: s.home.modeAuto },
    { id: 'quran', label: s.home.modeQuran },
    { id: 'poetry', label: s.home.modePoetry },
    { id: 'prose', label: s.home.modeProse },
  ];

  // Featured starter cards
  const starters = [
    corpusEntries.find((e) => e.id === 'q_1_2'),
    corpusEntries.find((e) => e.id === 'q_108_1'),
    corpusEntries.find((e) => e.id === 'q_112_1'),
    corpusEntries.find((e) => e.id === 'p_mutanabbi_azm'),
    corpusEntries.find((e) => e.id === 'p_imru_qais'),
    corpusEntries.find((e) => e.id === 'p_abu_atahiya'),
  ].filter(Boolean) as GrammarEntry[];

  const quickExamples = [
    'الحمد لله رب العالمين',
    'كتاب',
    'هذا',
    'على قدر أهل العزم تأتي العزائم',
  ];

  const ArrowIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-8">
      {/* Blueprint Hero + Smart Analyzer Input (NO <form> tag per MIRVA Rule 12) */}
      <section
        className="relative overflow-hidden rounded-2xl border p-5 sm:p-7 blueprint-grid"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <BlueprintCircles className="hidden sm:block absolute -top-6 end-0 w-[380px] h-[200px] text-[#9D174D] dark:text-[#F472B6]" />

        <div className="relative z-10 max-w-3xl space-y-5">
          <div className="flex items-center gap-3">
            <img
              src={BRAND_ASSETS.arrabIcon}
              alt={`${s.appName} icon`}
              width={44}
              height={44}
              className="h-11 w-11 rounded-xl object-cover shrink-0 border"
              style={{ borderColor: 'var(--border)' }}
            />
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold leading-snug text-balance">
                {s.home.heroTitle}
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {s.home.heroDesc}
              </p>
            </div>
          </div>

          {/* Mode segmented selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            {modes.map((m) => {
              const active = modeHint === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onModeChange(m.id)}
                  aria-pressed={active}
                  className="min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-opacity whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--brand)' : 'var(--surface-subtle)',
                    color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                  }}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Smart Input (NO <form>, autoComplete="off", onPaste enabled) */}
          <div className="space-y-2.5">
            <label htmlFor="arrab-smart-input" className="sr-only">
              {s.home.inputLabel}
            </label>
            <div
              className="rounded-xl border p-3 transition-colors"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg)',
              }}
            >
              <textarea
                id="arrab-smart-input"
                ref={inputRef}
                rows={2}
                autoComplete="off"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    onAnalyze();
                  }
                }}
                placeholder={s.home.inputPlaceholder}
                className="w-full resize-none bg-transparent text-base sm:text-lg leading-relaxed focus:outline-none selectable-text"
                style={{ color: 'var(--ink)' }}
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePaste}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium hover:opacity-80"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{s.home.pasteBtn}</span>
                  </button>
                  {query && (
                    <button
                      type="button"
                      onClick={() => onQueryChange('')}
                      aria-label={s.home.clearBtn}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium hover:opacity-80"
                      style={{
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--surface)',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{s.home.clearBtn}</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onAnalyze()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap"
                  style={{ backgroundColor: 'var(--brand)' }}
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>{s.home.analyzeBtn}</span>
                </button>
              </div>
            </div>

            {/* Quick try samples */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span style={{ color: 'var(--ink-secondary)' }}>{s.home.tryExamples}</span>
              {quickExamples.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => {
                    onQueryChange(ex);
                    onAnalyze(ex, 'auto');
                  }}
                  className="underline decoration-dotted underline-offset-4 hover:opacity-80 font-medium"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Verified Starter Texts Grid */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">{s.home.quickStarters}</h2>
          <span className="text-xs tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
            {corpusEntries.length} {lang === 'ar' ? 'نصاً موثّقاً' : 'verified items'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {starters.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onOpenEntry(entry)}
              className="group flex flex-col items-start justify-between gap-3 rounded-xl border p-4 text-start transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
            >
              <div className="w-full space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    {entry.kind === 'quran' ? (
                      <BookOpen className="h-3.5 w-3.5" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                    ) : (
                      <Feather className="h-3.5 w-3.5" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                    )}
                    <span>{entry.title}</span>
                  </span>
                </div>
                <p className="font-reading text-xl leading-[1.9] line-clamp-2" style={{ color: 'var(--ink)' }}>
                  {entry.vocalizedText}
                </p>
              </div>
              <div className="w-full flex items-center justify-between gap-2 pt-2 border-t text-xs" style={{ borderColor: 'var(--border)' }}>
                <SourceBadge source={entry.source} lang={lang} />
                <span className="inline-flex items-center gap-1 font-medium tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                  <span>{entry.words.length}</span>
                  <ArrowIcon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent History */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold inline-flex items-center gap-2">
            <Clock className="h-4 w-4" style={{ color: 'var(--ink-secondary)' }} aria-hidden="true" />
            <span>{s.home.recentTitle}</span>
          </h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 text-xs font-medium hover:opacity-80"
              style={{ color: 'var(--danger)' }}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{s.home.clearHistory}</span>
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div
            className="rounded-xl border p-5 text-sm"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--surface)',
              color: 'var(--ink-secondary)',
            }}
          >
            {s.home.noHistory}
          </div>
        ) : (
          <div
            className="rounded-xl border divide-y overflow-hidden"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          >
            {history.slice(0, 8).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectHistory(item)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start hover:opacity-85"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{item.query}</div>
                  <div className="mt-0.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    {new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA' : 'en-US', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(item.timestamp))}
                  </div>
                </div>
                {item.source && <SourceBadge source={item.source} lang={lang} />}
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
