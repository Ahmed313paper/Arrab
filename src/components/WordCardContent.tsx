import React, { useState } from 'react';
import {
  Copy,
  BookmarkPlus,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  AlertCircle,
  Eye,
  X,
  BookOpen,
} from 'lucide-react';
import type {
  CardDepth,
  GrammarEntry,
  LangMode,
  WordAnalysis,
} from '../types/arrab';
import { VISUAL_ROLE_META, resolveVisualRole } from '../lib/constants';
import { roleToLessonId } from '../data/grammarGuide';
import { useStrings } from '../lib/i18n';
import { generateQuizOptions, type QuizOption } from '../lib/quiz';
import { SourceBadge } from './SourceBadge';

interface WordCardContentProps {
  entry: GrammarEntry;
  word: WordAnalysis;
  wordIndex: number;
  totalWords: number;
  lang: LangMode;
  cardDepth: CardDepth;
  quizMode: boolean;
  quizRevealed: boolean;
  selectedQuizRole: string | null;
  showQuizHints: boolean;
  isInReview: boolean;
  onSelectQuizOption: (option: QuizOption) => void;
  onRevealQuiz: () => void;
  onCopyWordIrab: () => void;
  onToggleReview: () => void;
  onPrevWord: () => void;
  onNextWord: () => void;
  onCloseMobile?: () => void;
  onOpenGrammarLesson?: (lessonId: string) => void;
}

export const WordCardContent: React.FC<WordCardContentProps> = ({
  entry,
  word,
  wordIndex,
  totalWords,
  lang,
  cardDepth,
  quizMode,
  quizRevealed,
  selectedQuizRole,
  showQuizHints,
  isInReview,
  onSelectQuizOption,
  onRevealQuiz,
  onCopyWordIrab,
  onToggleReview,
  onPrevWord,
  onNextWord,
  onCloseMobile,
  onOpenGrammarLesson,
}) => {
  const s = useStrings(lang);
  const [tab, setTab] = useState<'syntax' | 'lexicon'>('syntax');
  const [openAltIdx, setOpenAltIdx] = useState<number | null>(null);
  const [expandDetails, setExpandDetails] = useState(cardDepth === 'full');

  const roleMeta = VISUAL_ROLE_META[resolveVisualRole(word)];
  const matchedLessonId = roleToLessonId(word);
  const quizOptions = generateQuizOptions(entry, word);
  const showFullAnswer = !quizMode || quizRevealed;

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Header */}
      <div
        className="flex items-start justify-between gap-3 border-b pb-3"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <h3 className="font-reading text-3xl font-normal tracking-normal leading-[1.9]">{word.surface}</h3>
            {showFullAnswer && (
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-md whitespace-nowrap"
                style={{
                  color: roleMeta.colorVar,
                  backgroundColor: roleMeta.softVar,
                }}
              >
                {lang === 'ar' ? roleMeta.ar : roleMeta.en}
              </span>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
            <SourceBadge source={entry.source} lang={lang} />
            {showFullAnswer && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium" style={{ color: 'var(--ink)' }}>
                  {word.shortTag}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-mono-ltr">
              {wordIndex + 1}/{totalWords}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {showFullAnswer && (
            <button
              type="button"
              onClick={onCopyWordIrab}
              aria-label={s.reader.copyIrab}
              title={s.reader.copyIrab}
              className="flex h-9 w-9 items-center justify-center rounded-lg border transition-opacity hover:opacity-80"
              style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleReview}
            aria-label={isInReview ? s.reader.savedForReview : s.reader.saveForReview}
            title={isInReview ? s.reader.savedForReview : s.reader.saveForReview}
            className="flex h-9 w-9 items-center justify-center rounded-lg border transition-opacity hover:opacity-80"
            style={{
              borderColor: isInReview ? 'var(--brand-soft-border)' : 'var(--border)',
              backgroundColor: isInReview ? 'var(--brand-soft)' : 'transparent',
              color: isInReview ? 'var(--accent-text)' : 'var(--ink-secondary)',
            }}
          >
            {isInReview ? (
              <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label={s.common.close}
              className="flex h-9 w-9 items-center justify-center rounded-lg border md:hidden"
              style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Quiz prompt before answer reveal */}
      {quizMode && !quizRevealed ? (
        <div className="py-4 space-y-4">
          <div>
            <p className="text-sm font-semibold">{s.reader.quiz.promptTitle}</p>
            {showQuizHints && word.lexicon.wordClass && (
              <p className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                {s.reader.quiz.hintLabel}: {s.reader.wordClassNames[word.lexicon.wordClass]}
                {word.lexicon.root ? ` · ${s.reader.root}: ${word.lexicon.root}` : ''}
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {quizOptions.map((opt) => (
              <button
                key={opt.role}
                type="button"
                onClick={() => onSelectQuizOption(opt)}
                className="min-h-[48px] rounded-xl border px-4 py-3 text-sm font-semibold text-start transition-opacity hover:opacity-90"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg)',
                  color: 'var(--ink)',
                }}
              >
                {lang === 'ar' ? opt.labelAr : opt.labelEn}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onRevealQuiz}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--brand)' }}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>{s.reader.quiz.revealBtn}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Quiz feedback banner */}
          {quizMode && quizRevealed && selectedQuizRole && (
            <div
              className="mt-3 flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold"
              style={{
                backgroundColor:
                  selectedQuizRole === word.role ? 'var(--ok-soft)' : 'var(--danger-soft)',
                borderColor: 'var(--border)',
                color: selectedQuizRole === word.role ? 'var(--ok)' : 'var(--danger)',
              }}
            >
              {selectedQuizRole === word.role ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {selectedQuizRole === word.role
                  ? s.reader.quiz.correctFeedback
                  : s.reader.quiz.wrongFeedback}
              </span>
            </div>
          )}

          {/* 2 crisp tabs: Syntax | Lexicon & Morphology */}
          <div
            className="mt-3 grid grid-cols-2 gap-1 rounded-lg p-1"
            style={{ backgroundColor: 'var(--surface-subtle)' }}
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'syntax'}
              onClick={() => setTab('syntax')}
              className="min-h-[38px] rounded-md px-3 py-1.5 text-xs font-semibold transition-opacity whitespace-nowrap"
              style={{
                backgroundColor: tab === 'syntax' ? 'var(--surface)' : 'transparent',
                color: tab === 'syntax' ? 'var(--accent-text)' : 'var(--ink-secondary)',
              }}
            >
              {s.reader.tabSyntax}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'lexicon'}
              onClick={() => setTab('lexicon')}
              className="min-h-[38px] rounded-md px-3 py-1.5 text-xs font-semibold transition-opacity whitespace-nowrap"
              style={{
                backgroundColor: tab === 'lexicon' ? 'var(--surface)' : 'transparent',
                color: tab === 'lexicon' ? 'var(--accent-text)' : 'var(--ink-secondary)',
              }}
            >
              {s.reader.tabLexicon}
            </button>
          </div>

          <div className="mt-4 flex-1 min-h-0 overflow-y-auto contain-scroll no-scrollbar space-y-4 pb-3" style={{ WebkitOverflowScrolling: 'touch' }}>
            {tab === 'syntax' ? (
              <>
                {/* Layer 1: Exam Summary */}
                <section>
                  <p className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                    {s.reader.layerExam}
                  </p>
                  <p className="mt-1.5 text-base font-bold leading-relaxed selectable-text">
                    {word.examSummary}
                  </p>
                </section>

                {/* Layer 2 toggle when cardDepth is concise */}
                {cardDepth === 'concise' && !expandDetails && (
                  <button
                    type="button"
                    onClick={() => setExpandDetails(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    <span>{s.reader.layerMorphemes} · {s.reader.layerReason}</span>
                  </button>
                )}

                {expandDetails && (
                  <>
                    {/* Layer 2: Morphemes */}
                    {word.morphemes.length > 0 && (
                      <section className="border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                        <p className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                          {s.reader.layerMorphemes}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {word.morphemes.map((m, idx) => (
                            <div
                              key={`${m.segment}-${idx}`}
                              className="rounded-lg border px-2.5 py-1.5"
                              style={{
                                borderColor: 'var(--border)',
                                backgroundColor: 'var(--bg)',
                              }}
                            >
                              <div className="font-reading text-base font-bold leading-none">
                                {m.segment}
                              </div>
                              <div
                                className="mt-1 text-[11px] leading-snug"
                                style={{ color: 'var(--ink-secondary)' }}
                              >
                                {m.role}
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Layer 2: Why? */}
                    <section className="border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                      <p className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                        {s.reader.layerReason}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed selectable-text">
                        {word.reasoning}
                      </p>
                    </section>

                    {/* Cross-link to Grammar Guide lesson */}
                    {matchedLessonId && onOpenGrammarLesson && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenGrammarLesson(matchedLessonId)}
                          className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-85"
                          style={{
                            borderColor: 'var(--brand-soft-border)',
                            backgroundColor: 'var(--brand-soft)',
                            color: 'var(--accent-text)',
                          }}
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{lang === 'ar' ? 'افهم القاعدة ←' : 'Learn the Rule →'}</span>
                        </button>
                      </div>
                    )}

                    {/* Implied / Elided note */}
                    {word.elidedOrImplied && (
                      <section
                        className="rounded-lg border p-3 text-sm leading-relaxed"
                        style={{
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--bg)',
                        }}
                      >
                        <div
                          className="text-xs font-semibold mb-1"
                          style={{ color: 'var(--accent-text)' }}
                        >
                          {s.reader.elidedNote}
                        </div>
                        <p>{word.elidedOrImplied}</p>
                      </section>
                    )}

                    {/* Alternative scholarly opinions */}
                    {word.alternatives.length > 0 && (
                      <section className="border-t pt-3 space-y-2" style={{ borderColor: 'var(--border)' }}>
                        {word.alternatives.map((alt, idx) => {
                          const isOpen = openAltIdx === idx;
                          return (
                            <div
                              key={alt.label}
                              className="rounded-lg border"
                              style={{ borderColor: 'var(--border)' }}
                            >
                              <button
                                type="button"
                                aria-expanded={isOpen}
                                onClick={() => setOpenAltIdx(isOpen ? null : idx)}
                                className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-xs font-semibold"
                                style={{ color: 'var(--accent-text)' }}
                              >
                                <span>
                                  {s.reader.alternatives}: {alt.label}
                                </span>
                                {isOpen ? (
                                  <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                                ) : (
                                  <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                                )}
                              </button>
                              {isOpen && (
                                <div
                                  className="border-t px-3 py-2.5 text-sm leading-relaxed space-y-1"
                                  style={{ borderColor: 'var(--border)' }}
                                >
                                  <p className="font-semibold">{alt.summary}</p>
                                  <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                                    {alt.reasoning}
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </section>
                    )}
                  </>
                )}
              </>
            ) : (
              /* Layer 3: Lexicon & Morphology */
              <div className="space-y-4">
                <section>
                  <p className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                    {s.reader.contextualMeaning}
                  </p>
                  <p className="mt-1 text-base font-semibold leading-relaxed selectable-text">
                    {word.lexicon.contextualMeaning}
                  </p>
                </section>

                <div
                  className="grid grid-cols-2 gap-3 border-t pt-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div>
                    <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                      {s.reader.wordClass}
                    </div>
                    <div className="mt-0.5 text-sm font-semibold">
                      {s.reader.wordClassNames[word.lexicon.wordClass]}
                    </div>
                  </div>
                  {word.lexicon.root && (
                    <div>
                      <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                        {s.reader.root}
                      </div>
                      <div className="mt-0.5 font-reading text-lg font-bold leading-none">
                        {word.lexicon.root}
                      </div>
                    </div>
                  )}
                  {word.lexicon.pattern && (
                    <div>
                      <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                        {s.reader.pattern}
                      </div>
                      <div className="mt-0.5 font-reading text-lg font-bold leading-none">
                        {word.lexicon.pattern}
                      </div>
                    </div>
                  )}
                  {word.lexicon.numberOrPlural && (
                    <div>
                      <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                        {s.reader.pluralOrForm}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold">
                        {word.lexicon.numberOrPlural}
                      </div>
                    </div>
                  )}
                </div>

                {word.lexicon.extraNote && (
                  <section
                    className="rounded-lg border p-3 text-xs leading-relaxed"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--bg)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <strong style={{ color: 'var(--ink)' }}>{s.reader.extraNote}: </strong>
                    {word.lexicon.extraNote}
                  </section>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Stepper footer */}
      <div
        className="mt-auto flex items-center justify-between gap-2 border-t pt-3"
        style={{ borderColor: 'var(--border)' }}
      >
        <button
          type="button"
          onClick={onPrevWord}
          disabled={wordIndex <= 0}
          className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-40 whitespace-nowrap"
          style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
        >
          {lang === 'ar' ? (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{s.reader.prevWord}</span>
        </button>
        <button
          type="button"
          onClick={onNextWord}
          disabled={wordIndex >= totalWords - 1}
          className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-40 whitespace-nowrap"
          style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
        >
          <span>{s.reader.nextWord}</span>
          {lang === 'ar' ? (
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
};
