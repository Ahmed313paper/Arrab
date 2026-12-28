import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Copy,
  AlertTriangle,
  PackagePlus,
  Info,
  Globe,
  Feather,
  Sparkles,
} from 'lucide-react';
import type { LangMode } from '../types/arrab';
import {
  buildSimpleAiQuestion,
  type RecognizedWordChip,
} from '../lib/engine/arrabEngine';
import { openOnlineSearch } from '../lib/corpusLoader';
import { useStrings } from '../lib/i18n';

export interface ArchivedPoetryMeta {
  poet: string;
  title: string;
  meter?: string;
  era?: string;
}

interface BridgePanelProps {
  mode: 'poetry' | 'prose' | 'quran_not_bundled';
  query: string;
  lang: LangMode;
  showOnlineSearch?: boolean;
  hasByokKey?: boolean;
  byokLoading?: boolean;
  onAnalyzeWithByok?: () => void;
  poetryMeta?: ArchivedPoetryMeta;
  recognizedWords?: RecognizedWordChip[];
  ambiguities?: string[];
  suggestion?: string;
  onApplySuggestion?: (text: string) => void;
  onBack: () => void;
  onCopy: (text: string) => void;
  onOpenCorpusPacks: () => void;
}

/**
 * Simplified, student-friendly Not Found, Archived Poem, and Quran Safety panel.
 * Developer tools (JSON Bridge & BYOK) live under Settings > أدوات متقدّمة.
 */
export const BridgePanel: React.FC<BridgePanelProps> = ({
  mode,
  query,
  lang,
  showOnlineSearch = true,
  hasByokKey = false,
  byokLoading = false,
  onAnalyzeWithByok,
  poetryMeta,
  recognizedWords = [],
  ambiguities = [],
  suggestion,
  onApplySuggestion,
  onBack,
  onCopy,
  onOpenCorpusPacks,
}) => {
  const s = useStrings(lang);
  const [selectedChip, setSelectedChip] = useState<RecognizedWordChip | null>(null);

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

  if (mode === 'quran_not_bundled') {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          <BackIcon className="h-4 w-4" aria-hidden="true" />
          <span>{s.reader.back}</span>
        </button>

        <div
          className="rounded-xl border p-6 space-y-4"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="h-6 w-6 shrink-0 mt-0.5"
              style={{ color: 'var(--warn)' }}
              aria-hidden="true"
            />
            <div className="space-y-2">
              <h2 className="text-lg font-bold">{s.bridge.quranNotBundledTitle}</h2>
              <p className="font-reading text-2xl leading-relaxed" style={{ color: 'var(--ink)' }}>
                {query}
              </p>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {s.bridge.quranNotBundledDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenCorpusPacks}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--brand)' }}
            >
              <PackagePlus className="h-4 w-4" aria-hidden="true" />
              <span>{s.bridge.goToPacksBtn}</span>
            </button>

            {showOnlineSearch && (
              <>
                <button
                  type="button"
                  onClick={() => openOnlineSearch(query, 'irab')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-85"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg)',
                    color: 'var(--ink)',
                  }}
                >
                  <Globe className="h-4 w-4" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                  <span>{s.bridge.searchIrabOnlineBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openOnlineSearch(query, 'quran')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-85"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--bg)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <Globe className="h-4 w-4" aria-hidden="true" />
                  <span>{s.bridge.searchVerseOnlineBtn}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const isPoetry = mode === 'poetry';
  const plainQuestion = buildSimpleAiQuestion(query, isPoetry);

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
      >
        <BackIcon className="h-4 w-4" aria-hidden="true" />
        <span>{s.reader.back}</span>
      </button>

      <div
        className="rounded-xl border p-5 sm:p-6 space-y-5"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="space-y-2.5">
          {poetryMeta ? (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--brand-soft)',
                    color: 'var(--accent-text)',
                  }}
                >
                  <Feather className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{s.bridge.poetryArchiveBadge}</span>
                </span>
                {poetryMeta.meter && (
                  <span
                    className="text-xs font-medium px-2 py-0.5 rounded-md"
                    style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--ink-secondary)' }}
                  >
                    {s.reader.meter}: {poetryMeta.meter}
                  </span>
                )}
              </div>
              <h2 className="text-lg font-bold">{poetryMeta.title}</h2>
              <div className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                {s.reader.poet}: {poetryMeta.poet}
                {poetryMeta.era ? ` · ${poetryMeta.era}` : ''}
              </div>
            </div>
          ) : (
            <h2 className="text-lg font-bold text-balance">
              {isPoetry ? s.bridge.notFoundPoetryTitle : s.bridge.notFoundTitle}
            </h2>
          )}

          <p
            className="rounded-lg border p-3.5 font-reading text-2xl leading-relaxed selectable-text"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            dir="rtl"
          >
            {query}
          </p>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            {isPoetry ? s.bridge.notFoundPoetryDesc : s.bridge.notFoundDesc}
          </p>
          {suggestion && !isPoetry && onApplySuggestion && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => onApplySuggestion(suggestion)}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3.5 py-1.5 text-sm font-semibold transition-opacity hover:opacity-85"
                style={{
                  borderColor: 'var(--brand)',
                  backgroundColor: 'var(--brand-soft)',
                  color: 'var(--accent-text)',
                }}
              >
                <span>{lang === 'ar' ? 'هل تقصد:' : 'Did you mean:'}</span>
                <span className="font-reading text-lg leading-none" dir="rtl">
                  {suggestion}
                </span>
                <span>{lang === 'ar' ? '؟' : '?'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Ambiguity notes if any */}
        {ambiguities.length > 0 && !isPoetry && (
          <div
            className="rounded-lg border p-3.5 space-y-1.5 text-xs"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--warn-soft)',
              color: 'var(--ink)',
            }}
          >
            <div className="flex items-center gap-1.5 font-bold" style={{ color: 'var(--warn)' }}>
              <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{s.bridge.ambiguitiesTitle}</span>
            </div>
            <ul className="list-disc list-inside space-y-1">
              {ambiguities.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Recognized closed-class / mini-lexicon words as tappable chips */}
        {recognizedWords.length > 0 && (
          <div className="space-y-2.5 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
            <h3 className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              {s.bridge.recognizedChipsTitle}
            </h3>
            <div className="flex flex-wrap gap-2" dir="rtl">
              {recognizedWords.map((chip) => {
                const active = selectedChip?.normalized === chip.normalized;
                return (
                  <button
                    key={chip.normalized}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedChip(active ? null : chip)}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium transition-opacity hover:opacity-85"
                    style={{
                      borderColor: active ? 'var(--brand)' : 'var(--border)',
                      backgroundColor: active ? 'var(--brand-soft)' : 'var(--bg)',
                      color: active ? 'var(--accent-text)' : 'var(--ink)',
                    }}
                  >
                    <span className="font-reading text-lg leading-none">{chip.surface}</span>
                    <span className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                      {chip.shortTag}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedChip && (
              <div
                className="rounded-lg border p-3 text-xs space-y-1"
                style={{
                  borderColor: 'var(--brand-soft-border)',
                  backgroundColor: 'var(--brand-soft)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-reading text-xl font-bold" style={{ color: 'var(--accent-text)' }}>
                    {selectedChip.surface}
                  </span>
                  <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                    {selectedChip.shortTag} ·{' '}
                    {selectedChip.isIndeclinable
                      ? s.lexicon.indeclinableBadge
                      : s.lexicon.declinableBadge}
                  </span>
                </div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--ink)' }}>
                  {selectedChip.meaning}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Primary copy AI question + Privacy-first online search + optional BYOK assistant (only if user configured key) */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          {hasByokKey && onAnalyzeWithByok && (
            <button
              type="button"
              disabled={byokLoading}
              onClick={onAnalyzeWithByok}
              className="inline-flex w-full sm:w-auto min-h-[46px] items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              style={{ backgroundColor: 'var(--brand)' }}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>
                {byokLoading
                  ? lang === 'ar'
                    ? 'جارٍ التحليل عبر المساعد…'
                    : 'Analyzing…'
                  : lang === 'ar'
                  ? 'تحليل عبر المساعد الاختياري'
                  : 'Analyze with Optional Assistant'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onCopy(plainQuestion)}
            className="inline-flex w-full sm:w-auto min-h-[46px] items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
            style={
              hasByokKey
                ? {
                    border: '1px solid var(--border-strong)',
                    backgroundColor: 'var(--bg)',
                    color: 'var(--ink)',
                  }
                : { backgroundColor: 'var(--brand)', color: '#FFFFFF' }
            }
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            <span>{s.bridge.copySimpleQuestionBtn}</span>
          </button>

          {showOnlineSearch && (
            <>
              <button
                type="button"
                onClick={() => openOnlineSearch(query, 'irab')}
                className="inline-flex w-full sm:w-auto min-h-[44px] items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-85"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg)',
                  color: 'var(--ink)',
                }}
              >
                <Globe className="h-4 w-4" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                <span>{s.bridge.searchIrabOnlineBtn}</span>
              </button>
              {isPoetry && (
                <button
                  type="button"
                  onClick={() => openOnlineSearch(query, 'poetry')}
                  className="inline-flex w-full sm:w-auto min-h-[44px] items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-opacity hover:opacity-85"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--bg)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <Globe className="h-4 w-4" aria-hidden="true" />
                  <span>{s.bridge.searchVerseOnlineBtn}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
