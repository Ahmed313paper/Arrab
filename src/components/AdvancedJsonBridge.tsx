import React, { useState } from 'react';
import { Copy, CheckCircle2, Cpu } from 'lucide-react';
import type { ByokConfig, EntryKind, GrammarEntry, LangMode } from '../types/arrab';
import {
  buildPoetryPrompt,
  buildProsePrompt,
  parseBridgeJson,
  type ParseBridgeFailure,
} from '../lib/jsonBridge';
import { analyzeWithByok } from '../lib/byokClient';
import { useStrings } from '../lib/i18n';

interface AdvancedJsonBridgeProps {
  lang: LangMode;
  byok: ByokConfig;
  initialText?: string;
  onSaveEntry: (entry: GrammarEntry, previousVerse?: string) => void;
  onCopy: (text: string) => void;
}

/**
 * Advanced JSON Bridge moved cleanly into Settings > أدوات متقدّمة (للمتقدّمين والمعلمين).
 * Preserves strict zod validation, BYOK trigger, and onPaste enabled.
 * Textarea explicitly enforces dir="ltr" and text-left to fix inverted placeholder text.
 */
export const AdvancedJsonBridge: React.FC<AdvancedJsonBridgeProps> = ({
  lang,
  byok,
  initialText = '',
  onSaveEntry,
  onCopy,
}) => {
  const s = useStrings(lang);
  const [kind, setKind] = useState<'prose' | 'poetry'>('prose');
  const [sourceText, setSourceText] = useState(initialText);
  const [previousVerse, setPreviousVerse] = useState('');
  const [rawJson, setRawJson] = useState('');
  const [loadingByok, setLoadingByok] = useState(false);
  const [error, setError] = useState<
    | ParseBridgeFailure
    | {
        code: string;
        messageAr: string;
        messageEn: string;
        diagnostic: string;
        nextStepAr: string;
        nextStepEn: string;
      }
    | null
  >(null);

  const byokReady =
    byok.enabled && byok.apiKey.trim().length > 0 && byok.model.trim().length > 0;

  const promptText =
    kind === 'poetry'
      ? buildPoetryPrompt(sourceText || '...', previousVerse)
      : buildProsePrompt(sourceText || '...');

  const handleValidate = () => {
    setError(null);
    const result = parseBridgeJson(rawJson, {
      source: 'imported_json',
      fallbackKind: kind as EntryKind,
    });
    if (!result.ok) {
      setError(result);
      return;
    }
    onSaveEntry(result.entry, kind === 'poetry' ? previousVerse : undefined);
    setRawJson('');
  };

  const handleByok = async () => {
    if (!sourceText.trim()) return;
    setError(null);
    setLoadingByok(true);
    try {
      const outcome = await analyzeWithByok(byok, {
        text: sourceText.trim(),
        kind,
        previousVerse: kind === 'poetry' ? previousVerse : undefined,
      });
      if (!outcome.ok) {
        setError(outcome);
        return;
      }
      onSaveEntry(outcome.data, kind === 'poetry' ? previousVerse : undefined);
    } finally {
      setLoadingByok(false);
    }
  };

  return (
    <div
      className="rounded-xl border p-5 space-y-4"
      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
    >
      <div className="space-y-1">
        <h2 className="text-sm font-bold">{s.settings.advancedBridgeTitle}</h2>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          {s.settings.advancedBridgeDesc}
        </p>
      </div>

      {/* Mode toggle */}
      <div className="grid grid-cols-2 gap-2">
        {([
          ['prose', s.home.modeProse],
          ['poetry', s.home.modePoetry],
        ] as const).map(([val, label]) => (
          <button
            key={val}
            type="button"
            aria-pressed={kind === val}
            onClick={() => setKind(val)}
            className="min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-semibold"
            style={{
              borderColor: kind === val ? 'var(--brand)' : 'var(--border)',
              backgroundColor: kind === val ? 'var(--brand)' : 'var(--bg)',
              color: kind === val ? '#FFFFFF' : 'var(--ink)',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Source Arabic text */}
      <div className="space-y-1.5">
        <label
          htmlFor="adv-bridge-source"
          className="block text-xs font-semibold"
          style={{ color: 'var(--ink-secondary)' }}
        >
          {s.settings.advancedBridgeInputLabel}
        </label>
        <input
          id="adv-bridge-source"
          type="text"
          dir="rtl"
          autoComplete="off"
          value={sourceText}
          onChange={(e) => setSourceText(e.target.value)}
          placeholder={s.settings.advancedBridgeInputPlaceholder}
          className="w-full min-h-[44px] rounded-lg border px-3 py-2 text-sm text-right"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--bg)',
            color: 'var(--ink)',
          }}
        />
      </div>

      {kind === 'poetry' && (
        <div className="space-y-1.5">
          <label
            htmlFor="adv-prev-verse"
            className="block text-xs font-semibold"
            style={{ color: 'var(--ink-secondary)' }}
          >
            {s.bridge.previousVerseLabel}
          </label>
          <input
            id="adv-prev-verse"
            type="text"
            dir="rtl"
            autoComplete="off"
            value={previousVerse}
            onChange={(e) => setPreviousVerse(e.target.value)}
            placeholder={s.bridge.previousVersePlaceholder}
            className="w-full min-h-[44px] rounded-lg border px-3 py-2 text-sm text-right"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg)',
              color: 'var(--ink)',
            }}
          />
        </div>
      )}

      {/* Step 1: Copy template / optional BYOK */}
      <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold">{s.bridge.step1Title}</h3>
          <button
            type="button"
            onClick={() => onCopy(promptText)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:opacity-85"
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

        {byokReady ? (
          <button
            type="button"
            disabled={loadingByok || !sourceText.trim()}
            onClick={handleByok}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-55"
            style={{ backgroundColor: 'var(--brand)' }}
          >
            <Cpu className="h-4 w-4" aria-hidden="true" />
            <span>{loadingByok ? '…' : s.bridge.byokBtn}</span>
          </button>
        ) : (
          <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
            {s.bridge.byokDisabledNote}
          </p>
        )}
      </div>

      {/* Step 2: Paste JSON (Arabic label/hint outside in RTL, textarea strictly LTR + text-left) */}
      <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
        <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-1">
          <label htmlFor="json-bridge-textarea" className="block text-xs font-bold">
            {s.bridge.step2Title}
          </label>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            {s.bridge.pasteHint}
          </p>
        </div>

        <textarea
          id="json-bridge-textarea"
          dir="ltr"
          spellCheck={false}
          autoComplete="off"
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          placeholder={s.bridge.pastePlaceholder}
          rows={7}
          className="w-full rounded-lg border p-3 text-left font-mono-ltr text-xs leading-relaxed resize-y"
          style={{
            borderColor: error ? 'var(--danger)' : 'var(--border)',
            backgroundColor: 'var(--bg)',
            color: 'var(--ink)',
            direction: 'ltr',
            textAlign: 'left',
          }}
        />

        {error && (
          <div
            role="alert"
            aria-live="polite"
            className="rounded-lg border p-3 space-y-2 text-xs"
            style={{
              borderColor: 'var(--danger)',
              backgroundColor: 'var(--danger-soft)',
              color: 'var(--danger)',
            }}
          >
            <div className="font-bold">
              {lang === 'ar' ? error.messageAr : error.messageEn}
            </div>
            <pre
              dir="ltr"
              className="overflow-x-auto rounded border p-2 text-left font-mono-ltr text-[11px] selectable-text"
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
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
          style={{ backgroundColor: 'var(--brand)' }}
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>{s.bridge.validateBtn}</span>
        </button>
      </div>
    </div>
  );
};
