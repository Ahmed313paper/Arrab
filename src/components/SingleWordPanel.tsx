import React from 'react';
import { ArrowRight, ArrowLeft, Info, Copy } from 'lucide-react';
import type { LangMode, LexiconSeedItem } from '../types/arrab';
import { useStrings } from '../lib/i18n';
import { SourceBadge } from './SourceBadge';

interface SingleWordPanelProps {
  item: LexiconSeedItem | null;
  rawWord: string;
  lang: LangMode;
  onBack: () => void;
  onCopy: (text: string) => void;
  onUseInSentence: (word: string) => void;
}

export const SingleWordPanel: React.FC<SingleWordPanelProps> = ({
  item,
  rawWord,
  lang,
  onBack,
  onCopy,
  onUseInSentence,
}) => {
  const s = useStrings(lang);

  if (!item) {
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
          className="rounded-xl border p-6 space-y-3"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <h2 className="font-reading text-4xl font-bold">{rawWord}</h2>
          <p className="text-base font-semibold">{s.lexicon.unknownWordTitle}</p>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            {s.lexicon.unknownWordDesc}
          </p>
          <button
            type="button"
            onClick={() => onUseInSentence(rawWord)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white"
            style={{ backgroundColor: 'var(--brand)' }}
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
            <span>{s.bridge.copySimpleQuestionBtn}</span>
          </button>
        </div>
      </div>
    );
  }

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
        className="rounded-xl border p-5 sm:p-6 space-y-5"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-reading text-4xl font-bold">{item.surface}</h2>
              <span
                className="rounded-md px-2 py-0.5 text-xs font-semibold"
                style={{
                  color: item.isIndeclinable ? 'var(--role-indeclinable)' : 'var(--role-nominative)',
                  backgroundColor: item.isIndeclinable
                    ? 'var(--role-indeclinable-soft)'
                    : 'var(--role-nominative-soft)',
                }}
              >
                {item.isIndeclinable ? s.lexicon.indeclinableBadge : s.lexicon.declinableBadge}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
              <SourceBadge source={item.source} lang={lang} />
              <span aria-hidden="true">·</span>
              <span>{item.shortTag}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onCopy(
                `${item.surface} — ${item.shortTag}\n${
                  item.isIndeclinable && item.fixedRule ? item.fixedRule : s.home.singleWordNote
                }\n${item.contextualMeaning}`
              )
            }
            aria-label={s.reader.copyIrab}
            className="flex h-10 w-10 items-center justify-center rounded-lg border"
            style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
          >
            <Copy className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Grammatical rule or explicit declinable notice */}
        {item.isIndeclinable && item.fixedRule ? (
          <div
            className="rounded-xl border p-4 space-y-1.5"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--role-indeclinable-soft)',
            }}
          >
            <h3 className="text-xs font-bold" style={{ color: 'var(--role-indeclinable)' }}>
              {s.lexicon.fixedRuleTitle}
            </h3>
            <p className="text-sm font-medium leading-relaxed">{item.fixedRule}</p>
          </div>
        ) : (
          <div
            className="flex items-start gap-2.5 rounded-xl border p-4 text-sm leading-relaxed"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--brand-soft)',
            }}
          >
            <Info className="h-5 w-5 shrink-0 mt-0.5" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
            <p className="font-medium">{s.home.singleWordNote}</p>
          </div>
        )}

        {/* Lexicon metadata grid */}
        <div className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
          <div>
            <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              {s.reader.contextualMeaning}
            </div>
            <p className="mt-1 text-base font-semibold leading-relaxed">
              {item.contextualMeaning}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                {s.reader.wordClass}
              </div>
              <div className="mt-0.5 text-sm font-semibold">
                {s.reader.wordClassNames[item.wordClass]}
              </div>
            </div>
            {item.root && (
              <div>
                <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  {s.reader.root}
                </div>
                <div className="mt-0.5 font-reading text-xl font-bold leading-none">
                  {item.root}
                </div>
              </div>
            )}
            {item.pattern && (
              <div>
                <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  {s.reader.pattern}
                </div>
                <div className="mt-0.5 font-reading text-xl font-bold leading-none">
                  {item.pattern}
                </div>
              </div>
            )}
            {item.numberOrPlural && (
              <div className="col-span-2 sm:col-span-3">
                <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  {s.reader.pluralOrForm}
                </div>
                <div className="mt-0.5 text-sm font-semibold">{item.numberOrPlural}</div>
              </div>
            )}
          </div>
        </div>

        {/* Examples (رفع / نصب / جر) */}
        {item.examples && item.examples.length > 0 && (
          <div className="space-y-2.5 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
            <h3 className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              {s.lexicon.examplesTitle}
            </h3>
            <div className="space-y-2">
              {item.examples.map((ex, idx) => (
                <div
                  key={`${ex.caseLabel}-${idx}`}
                  className="rounded-lg border p-3"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-reading text-xl font-bold">{ex.sentence}</span>
                    <span className="text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                      {ex.caseLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    {ex.roleNote}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
