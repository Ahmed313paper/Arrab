import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Copy,
  CheckCircle2,
  Cpu,
  AlertTriangle,
  PackagePlus,
} from 'lucide-react';
import type { ByokConfig, EntryKind, GrammarEntry, LangMode } from '../types/arrab';
import {
  buildPoetryPrompt,
  buildProsePrompt,
  parseBridgeJson,
  type ParseBridgeFailure,
} from '../lib/jsonBridge';
import { analyzeWithByok } from '../lib/byokClient';
import { useStrings } from '../lib/i18n';

interface BridgePanelProps {
  mode: 'poetry' | 'prose' | 'quran_not_bundled';
  query: string;
  lang: LangMode;
  byok: ByokConfig;
  onBack: () => void;
  onSaveEntry: (entry: GrammarEntry, previousVerse?: string) => void;
  onCopy: (text: string) => void;
  onOpenCorpusPacks: () => void;
}

export const BridgePanel: React.FC<BridgePanelProps> = ({
  mode,
  query,
  lang,
  byok,
  onBack,
  onSaveEntry,
  onCopy,
  onOpenCorpusPacks,
}) => {
  const s = useStrings(lang);
  const [previousVerse, setPreviousVerse] = useState('');
  const [rawJson, setRawJson] = useState('');
  const [error, setError] = useState<ParseBridgeFailure | {
    code: string;
    messageAr: string;
    messageEn: string;
    diagnostic: string;
    nextStepAr: string;
    nextStepEn: string;
  } | null>(null);
  const [loadingByok, setLoadingByok] = useState(false);

  if (mode === 'quran_not_bundled') {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          {lang === 'ar' ? (
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{s.reader.back}</span>
        </button>

        <div
          className="rounded-xl border p-6 space-y-4"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-6 w-6 shrink-0 mt-0.5" style={{ color: 'var(--warn)' }} aria-hidden="true" />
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

          <button
            type="button"
            onClick={onOpenCorpusPacks}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--brand)' }}
          >
            <PackagePlus className="h-4 w-4" aria-hidden="true" />
            <span>{s.bridge.goToPacksBtn}</span>
          </button>
        </div>
      </div>
    );
  }

  const promptText =
    mode === 'poetry' ? buildPoetryPrompt(query, previousVerse) : buildProsePrompt(query);

  const handleValidate = () => {
    setError(null);
    const result = parseBridgeJson(rawJson, {
      source: 'imported_json',
      fallbackKind: mode as EntryKind,
    });
    if (!result.ok) {
      setError(result);
      return;
    }
    onSaveEntry(result.entry, mode === 'poetry' ? previousVerse : undefined);
  };

  const handleByok = async () => {
    setError(null);
    setLoadingByok(true);
    try {
      const outcome = await analyzeWithByok(byok, {
        text: query,
        kind: mode,
        previousVerse: mode === 'poetry' ? previousVerse : undefined,
      });
      if (!outcome.ok) {
        setError(outcome);
        return;
      }
      onSaveEntry(outcome.data, mode === 'poetry' ? previousVerse : undefined);
    } finally {
      setLoadingByok(false);
    }
  };

  const byokReady = byok.enabled && byok.apiKey.trim().length > 0 && byok.model.trim().length > 0;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
      >
        {lang === 'ar' ? (
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        ) : (
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{s.reader.back}</span>
      </button>

      <div
        className="rounded-xl border p-5 sm:p-6 space-y-5"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div>
          <h2 className="text-lg font-bold">
            {mode === 'poetry' ? s.bridge.poetryTitle : s.bridge.proseTitle}
          </h2>
          <p
            className="mt-2 rounded-lg border p-3 font-reading text-2xl leading-relaxed selectable-text"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
          >
            {query}
          </p>
        </div>

        {mode === 'poetry' && (
          <div className="space-y-1.5">
            <label htmlFor="prev-verse-input" className="block text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              {s.bridge.previousVerseLabel}
            </label>
            <input
              id="prev-verse-input"
              type="text"
              autoComplete="off"
              value={previousVerse}
              onChange={(e) => setPreviousVerse(e.target.value)}
              placeholder={s.bridge.previousVersePlaceholder}
              className="w-full min-h-[44px] rounded-lg border px-3 py-2 text-sm"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--bg)',
                color: 'var(--ink)',
              }}
            />
          </div>
        )}

        {/* Step 1: Copy strict prompt */}
        <section className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">{s.bridge.step1Title}</h3>
            <button
              type="button"
              onClick={() => onCopy(promptText)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-85"
              style={{
                borderColor: 'var(--brand-soft-border)',
                backgroundColor: 'var(--brand-soft)',
                color: 'var(--accent-text)',
              }}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{s.bridge.copyPromptBtn}</span>
            </button>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            {byokReady ? '' : s.bridge.byokDisabledNote}
          </p>
          {byokReady && (
            <button
              type="button"
              disabled={loadingByok}
              onClick={handleByok}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--brand)' }}
            >
              <Cpu className="h-4 w-4" aria-hidden="true" />
              <span>{loadingByok ? '…' : s.bridge.byokBtn}</span>
            </button>
          )}
        </section>

        {/* Step 2: Paste JSON (onPaste strictly enabled, dir="ltr") */}
        <section className="space-y-2.5 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
          <label htmlFor="json-bridge-textarea" className="block text-sm font-bold">
            {s.bridge.step2Title}
          </label>
          <textarea
            id="json-bridge-textarea"
            dir="ltr"
            spellCheck={false}
            autoComplete="off"
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            placeholder={s.bridge.pastePlaceholder}
            rows={8}
            className="w-full rounded-lg border p-3 font-mono-ltr text-xs leading-relaxed resize-y"
            style={{
              borderColor: error ? 'var(--danger)' : 'var(--border)',
              backgroundColor: 'var(--bg)',
              color: 'var(--ink)',
            }}
          />

          {/* Honest structured diagnostics */}
          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="rounded-lg border p-3.5 space-y-2 text-xs"
              style={{
                borderColor: 'var(--danger)',
                backgroundColor: 'var(--danger-soft)',
                color: 'var(--danger)',
              }}
            >
              <div className="font-bold text-sm">
                {lang === 'ar' ? error.messageAr : error.messageEn}
              </div>
              <pre
                dir="ltr"
                className="overflow-x-auto rounded border p-2 font-mono-ltr text-[11px] selectable-text"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--ink)',
                }}
              >
                {error.diagnostic}
              </pre>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span style={{ color: 'var(--ink)' }}>
                  {lang === 'ar' ? error.nextStepAr : error.nextStepEn}
                </span>
                <button
                  type="button"
                  onClick={() => onCopy(`${error.code}\n${error.diagnostic}`)}
                  className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{s.bridge.copyDiagnostic}</span>
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleValidate}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--brand)' }}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{s.bridge.validateBtn}</span>
          </button>
        </section>
      </div>
    </div>
  );
};
