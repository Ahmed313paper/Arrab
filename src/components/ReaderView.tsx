import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Copy,
  HelpCircle,
  Highlighter,
  ChevronDown,
  ChevronUp,
  GitBranch,
  ImageDown,
  Wand2,
  MoreHorizontal,
  FileText,
  X,
} from 'lucide-react';
import type {
  CardDepth,
  GrammarEntry,
  GrammarRole,
  LangMode,
  QuizSessionStats,
} from '../types/arrab';
import {
  VISUAL_ROLE_META,
  resolveVisualRole,
  shouldShowReaderSubtitle,
  type VisualRole,
} from '../lib/constants';
import { formatSurahSubtitle } from '../lib/corpusLoader';
import { applyAutoTashkeelEndings, getEntryDependencies } from '../lib/phase6Tools';
import { useStrings } from '../lib/i18n';
import { getAccuracyPercent, type QuizOption } from '../lib/quiz';
import { SentenceTree } from './SentenceTree';
import { SourceBadge } from './SourceBadge';
import { WordCardContent } from './WordCardContent';

interface ReaderViewProps {
  entry: GrammarEntry;
  lang: LangMode;
  cardDepth: CardDepth;
  showUnderlines: boolean;
  showQuizHints: boolean;
  isEntrySaved: boolean;
  reviewWordIds: Set<string>;
  selectedWordIndex: number;
  mobileSheetOpen: boolean;
  quizMode: boolean;
  quizStats: QuizSessionStats;
  onToggleUnderlines: () => void;
  onToggleQuizMode: () => void;
  onSelectWord: (index: number) => void;
  onCloseMobileSheet: () => void;
  onBack: () => void;
  onToggleSaveEntry: () => void;
  onToggleReviewWord: (wordId: string, label: string) => void;
  onCopyText: (text: string) => void;
  onCopyReviewSummary?: () => void;
  onExportPng?: () => void;
  onOpenGrammarLesson?: (lessonId: string) => void;
  onQuizAnswer: (wordId: string, role: GrammarRole, isCorrect: boolean) => void;
  onQuizReveal: () => void;
  quizRevealed: boolean;
  selectedQuizRole: string | null;
}

const LEGEND_ROLES: VisualRole[] = [
  'nominative',
  'accusative',
  'genitive',
  'verb',
  'particle',
  'indeclinable',
];

export const ReaderView: React.FC<ReaderViewProps> = ({
  entry,
  lang,
  cardDepth,
  showUnderlines,
  showQuizHints,
  isEntrySaved,
  reviewWordIds,
  selectedWordIndex,
  mobileSheetOpen,
  quizMode,
  quizStats,
  onToggleUnderlines,
  onToggleQuizMode,
  onSelectWord,
  onCloseMobileSheet,
  onBack,
  onToggleSaveEntry,
  onToggleReviewWord,
  onCopyText,
  onCopyReviewSummary,
  onExportPng,
  onOpenGrammarLesson,
  onQuizAnswer,
  onQuizReveal,
  quizRevealed,
  selectedQuizRole,
}) => {
  const s = useStrings(lang);
  const [sentencesOpen, setSentencesOpen] = useState(true);
  const [altOpen, setAltOpen] = useState(false);
  const [treeOpen, setTreeOpen] = useState(false);
  const [showTashkeel, setShowTashkeel] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const activeWord = entry.words[selectedWordIndex] || entry.words[0];
  const dependencyLinks = useMemo(() => getEntryDependencies(entry), [entry]);
  const canAutoTashkeel = entry.source === 'local_engine' && entry.kind !== 'quran';
  const vocalizedEndingsText = canAutoTashkeel ? applyAutoTashkeelEndings(entry) : '';

  // Gently highlight directly linked tokens from dependencies when a word is selected
  const linkedWordIndices = useMemo(() => {
    const set = new Set<number>();
    for (const link of dependencyLinks) {
      if (link.fromIndex === selectedWordIndex) set.add(link.toIndex);
      if (link.toIndex === selectedWordIndex) set.add(link.fromIndex);
    }
    return set;
  }, [dependencyLinks, selectedWordIndex]);

  // Keyboard navigation shortcuts (MIRVA Rule 5)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const nextIdx =
          lang === 'ar'
            ? Math.max(0, selectedWordIndex - 1)
            : Math.min(entry.words.length - 1, selectedWordIndex + 1);
        onSelectWord(nextIdx);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const nextIdx =
          lang === 'ar'
            ? Math.min(entry.words.length - 1, selectedWordIndex + 1)
            : Math.max(0, selectedWordIndex - 1);
        onSelectWord(nextIdx);
      } else if ((e.key === ' ' || e.key === 'Enter') && quizMode && !quizRevealed) {
        if (target?.tagName === 'BUTTON') return;
        e.preventDefault();
        onQuizReveal();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
        if (activeWord) {
          e.preventDefault();
          onCopyText(`${activeWord.surface}: ${activeWord.examSummary}`);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeWord,
    entry.words.length,
    lang,
    onCopyText,
    onQuizReveal,
    onSelectWord,
    quizMode,
    quizRevealed,
    selectedWordIndex,
  ]);

  const handleOption = (opt: QuizOption) => {
    if (!activeWord) return;
    onQuizAnswer(activeWord.id, opt.role, opt.isCorrect);
  };

  const wordButton = (wIdx: number) => {
    const w = entry.words[wIdx];
    const isSelected = wIdx === selectedWordIndex;
    const isLinked = !isSelected && linkedWordIndices.has(wIdx);
    const visualRole = resolveVisualRole(w);
    const roleMeta = VISUAL_ROLE_META[visualRole];
    const useUnderline = showUnderlines && !quizMode;

    return (
      <button
        key={w.id}
        type="button"
        onClick={() => onSelectWord(wIdx)}
        className="font-reading text-[28px] sm:text-[34px] leading-[2.05] px-2.5 py-0.5 rounded-lg transition-opacity focus-visible:outline-2"
        style={{
          backgroundColor: isSelected
            ? 'var(--brand-soft)'
            : isLinked
            ? 'var(--surface-subtle)'
            : 'transparent',
          color: isSelected ? 'var(--accent-text)' : 'var(--ink)',
          borderBottom: useUnderline
            ? `3px solid ${roleMeta.colorVar}`
            : isSelected
            ? '3px solid var(--accent-text)'
            : '3px solid transparent',
        }}
      >
        {w.surface}
      </button>
    );
  };

  const rawSubtitle =
    entry.kind === 'quran' && entry.surahName
      ? formatSurahSubtitle(entry.surahName, entry.ayahNumber, lang)
      : entry.kind === 'poetry'
      ? [entry.poet, entry.meter ? `${s.reader.meter}: ${entry.meter}` : undefined]
          .filter(Boolean)
          .join(' · ')
      : undefined;

  const metadataLine = shouldShowReaderSubtitle(entry.title, rawSubtitle)
    ? rawSubtitle
    : undefined;

  const fullIrabCopyText = `${entry.vocalizedText}\n\n${entry.words
    .map((w) => `• ${w.surface}: ${w.examSummary}`)
    .join('\n')}`;

  return (
    <div className="space-y-4">
      {/* ONE Pinned Single-Row Toolbar (never half-clipped when scrolling) */}
      <div
        className="sticky top-0 z-20 -mx-4 px-4 sm:-mx-6 sm:px-6 py-2 flex items-center justify-between gap-2 border-b"
        style={{
          backgroundColor: 'var(--bg)',
          borderColor: 'var(--border)',
        }}
      >
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-opacity hover:opacity-85"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--surface)',
            color: 'var(--ink)',
          }}
        >
          {lang === 'ar' ? (
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{s.reader.back}</span>
        </button>

        {/* Left: ONLY 3 crisp actions (تلوين | اختبار | ⋯) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleUnderlines}
            aria-pressed={showUnderlines && !quizMode}
            disabled={quizMode}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold disabled:opacity-45 whitespace-nowrap"
            style={{
              borderColor: showUnderlines && !quizMode ? 'var(--brand-soft-border)' : 'var(--border)',
              backgroundColor: showUnderlines && !quizMode ? 'var(--brand-soft)' : 'var(--surface)',
              color: showUnderlines && !quizMode ? 'var(--accent-text)' : 'var(--ink-secondary)',
            }}
          >
            <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'تلوين' : 'Colors'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleQuizMode}
            aria-pressed={quizMode}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-opacity hover:opacity-90"
            style={{
              backgroundColor: quizMode ? 'var(--brand)' : 'var(--surface)',
              color: quizMode ? '#FFFFFF' : 'var(--ink)',
              border: quizMode ? '1px solid var(--brand)' : '1px solid var(--border)',
            }}
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{quizMode ? s.reader.exitQuiz : lang === 'ar' ? 'اختبار' : 'Quiz'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMoreMenuOpen(true)}
            aria-label={lang === 'ar' ? 'المزيد من الأدوات' : 'More tools'}
            aria-expanded={moreMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border transition-opacity hover:opacity-85"
            style={{
              borderColor:
                treeOpen || showTashkeel || isEntrySaved
                  ? 'var(--brand-soft-border)'
                  : 'var(--border)',
              backgroundColor:
                treeOpen || showTashkeel ? 'var(--brand-soft)' : 'var(--surface)',
              color:
                treeOpen || showTashkeel ? 'var(--accent-text)' : 'var(--ink)',
            }}
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Quiz Mode live score strip */}
      {quizMode && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm"
          style={{
            backgroundColor: 'var(--brand-soft)',
          }}
        >
          <span className="font-semibold" style={{ color: 'var(--accent-text)' }}>
            {s.reader.quizMode}
          </span>
          <div className="flex items-center gap-4 text-xs sm:text-sm tabular-nums">
            <span>
              {lang === 'ar' ? 'التقدم' : 'Progress'}:{' '}
              <strong>
                {Math.min(quizStats.answered, entry.words.length)}/{entry.words.length}
              </strong>
            </span>
            <span>
              {s.reader.quiz.scoreLabel}:{' '}
              <strong>
                {quizStats.correct}/{quizStats.answered}
              </strong>
            </span>
            <span>
              {s.reader.quiz.streakLabel}: <strong>{quizStats.streak}</strong>
            </span>
            <span>
              {s.reader.quiz.accuracyLabel}: <strong>{getAccuracyPercent(quizStats)}%</strong>
            </span>
          </div>
        </div>
      )}

      {/* Split two-pane layout on tablet/desktop >= 768px (MIRVA Rule 7) */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.35fr)_minmax(310px,1fr)] gap-5 items-start">
        {/* Primary pane: interactive vocalized text + poetry helpers + sentences */}
        <div className="space-y-4 min-w-0">
          <div
            className="rounded-2xl border p-5 sm:p-6"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
            }}
          >
            <div
              className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="min-w-0">
                <h2 className="text-base font-bold truncate">{entry.title}</h2>
                {metadataLine && (
                  <p className="mt-0.5 text-xs truncate" style={{ color: 'var(--ink-secondary)' }}>
                    {metadataLine}
                  </p>
                )}
              </div>
              <SourceBadge source={entry.source} lang={lang} />
            </div>

            {/* Interactive Words */}
            <div
              className="py-7 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2.5 text-center"
              dir="rtl"
            >
              {entry.words.map((_, idx) => wordButton(idx))}
            </div>

            {/* Quiet inline notice (only when local_engine) */}
            {entry.source === 'local_engine' && (
              <p
                className="mb-1.5 text-center text-[11px] font-medium"
                style={{ color: 'var(--ink-secondary)' }}
                role="status"
              >
                {lang === 'ar'
                  ? 'تحليل قواعدي محلي — تحقّق عند الحاجة'
                  : 'Local rule-based analysis — verify as needed'}
              </p>
            )}

            <p className="text-xs text-center" style={{ color: 'var(--ink-muted)' }}>
              {lang === 'ar' ? 'اضغط على أي كلمة للتفاصيل' : 'Tap any word for details'}
            </p>

            {/* Single-line horizontally scrollable Legend (6 distinct roles, zero orphan wrap) */}
            {showUnderlines && !quizMode && (
              <div
                className="mt-5 flex items-center justify-start sm:justify-center flex-nowrap overflow-x-auto no-scrollbar gap-3.5 border-t pt-4 text-xs"
                style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
              >
                {LEGEND_ROLES.map((role) => (
                  <span
                    key={role}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <span
                      className="h-1.5 w-3.5 rounded-full"
                      style={{ backgroundColor: VISUAL_ROLE_META[role].colorVar }}
                      aria-hidden="true"
                    />
                    <span>
                      {lang === 'ar' ? VISUAL_ROLE_META[role].ar : VISUAL_ROLE_META[role].en}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Auto-Tashkeel Endings Panel (local engine prose ONLY — never mutates Quran) */}
          {showTashkeel && canAutoTashkeel && vocalizedEndingsText && (
            <div
              className="rounded-xl border p-4 space-y-2.5"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--brand-soft-border)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
                  {lang === 'ar' ? 'ضبط الأواخر' : 'Vocalized Endings'}
                </span>
                <button
                  type="button"
                  onClick={() => onCopyText(vocalizedEndingsText)}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold hover:opacity-80"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--bg)',
                    color: 'var(--ink)',
                  }}
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'نسخ النص المضبوط' : 'Copy Vocalized'}</span>
                </button>
              </div>
              <p className="font-reading text-2xl leading-[2.0] selectable-text" dir="rtl">
                {vocalizedEndingsText}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {lang === 'ar'
                  ? 'تشكيل أواخر تقديري حسب الإعراب المحلي.'
                  : 'Estimated case/mood endings based on local grammar analysis.'}
              </p>
            </div>
          )}

          {/* Visual Sentence Tree (شجرة الجملة) */}
          {treeOpen && (
            <SentenceTree
              entry={entry}
              links={dependencyLinks}
              selectedWordIndex={selectedWordIndex}
              lang={lang}
              onSelectWord={onSelectWord}
            />
          )}

          {/* Poetry Prose Reorder & Poetic License */}
          {entry.kind === 'poetry' && (entry.proseReorder || entry.poeticLicenseNote) && (
            <div
              className="rounded-xl border p-4 sm:p-5 space-y-3"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
            >
              {entry.proseReorder && (
                <div>
                  <h3 className="text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                    {s.reader.proseReorder}
                  </h3>
                  <p className="mt-1 font-reading text-xl leading-relaxed selectable-text">
                    {entry.proseReorder}
                  </p>
                </div>
              )}
              {entry.poeticLicenseNote && (
                <div
                  className="border-t pt-3 text-xs leading-relaxed"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                >
                  <strong style={{ color: 'var(--ink)' }}>{s.reader.poeticLicense}: </strong>
                  {entry.poeticLicenseNote}
                </div>
              )}
            </div>
          )}

          {/* Sentence-level Parsing (إعراب الجمل) */}
          {entry.sentences.length > 0 && (
            <div
              className="rounded-xl border overflow-hidden"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
            >
              <button
                type="button"
                aria-expanded={sentencesOpen}
                onClick={() => setSentencesOpen((v) => !v)}
                className="flex min-h-[48px] w-full items-center justify-between px-4 py-3 text-sm font-bold"
              >
                <span>{s.reader.sentencesTitle}</span>
                {sentencesOpen ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              {sentencesOpen && (
                <div className="border-t divide-y" style={{ borderColor: 'var(--border)' }}>
                  {entry.sentences.map((sent, idx) => (
                    <div
                      key={`${sent.segment}-${idx}`}
                      className="p-4 space-y-1.5"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-reading text-lg font-bold">{sent.segment}</span>
                        <span
                          className="text-xs font-medium"
                          style={{ color: sent.hasPlace ? 'var(--ok)' : 'var(--ink-secondary)' }}
                        >
                          {sent.hasPlace ? s.reader.hasPlace : s.reader.noPlace}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {sent.iRab}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Quiet expandable alternateAnalysis pill when runner-up parse is close in score */}
          {entry.alternateAnalysis && (
            <div
              className="rounded-xl border overflow-hidden"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
            >
              <button
                type="button"
                aria-expanded={altOpen}
                onClick={() => setAltOpen((v) => !v)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-3 text-xs font-semibold"
                style={{ color: 'var(--accent-text)' }}
              >
                <span>
                  {s.reader.alternatives}: {entry.alternateAnalysis.label}
                </span>
                {altOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>
              {altOpen && (
                <div
                  className="border-t px-4 py-3 text-xs leading-relaxed space-y-1"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                >
                  <p className="font-semibold" style={{ color: 'var(--ink)' }}>
                    {entry.alternateAnalysis.summary}
                  </p>
                  <p>{entry.alternateAnalysis.reasoning}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Desktop / Tablet Persistent Split Analysis Pane */}
        <aside
          className="hidden md:flex md:flex-col sticky top-16 rounded-2xl border p-5 max-h-[calc(100dvh-7.5rem)] overflow-hidden"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          {activeWord && (
            <WordCardContent
              entry={entry}
              word={activeWord}
              wordIndex={selectedWordIndex}
              totalWords={entry.words.length}
              lang={lang}
              cardDepth={cardDepth}
              quizMode={quizMode}
              quizRevealed={quizRevealed}
              selectedQuizRole={selectedQuizRole}
              showQuizHints={showQuizHints}
              isInReview={reviewWordIds.has(activeWord.id)}
              onSelectQuizOption={handleOption}
              onRevealQuiz={onQuizReveal}
              onCopyWordIrab={() =>
                onCopyText(`${activeWord.surface}: ${activeWord.examSummary}\n${activeWord.reasoning}`)
              }
              onToggleReview={() =>
                onToggleReviewWord(activeWord.id, `${activeWord.surface} — ${entry.title}`)
              }
              onPrevWord={() => onSelectWord(Math.max(0, selectedWordIndex - 1))}
              onNextWord={() => onSelectWord(Math.min(entry.words.length - 1, selectedWordIndex + 1))}
              onOpenGrammarLesson={onOpenGrammarLesson}
            />
          )}
        </aside>
      </div>

      {/* Calm More Tools Bottom Sheet (⋯) */}
      {moreMenuOpen && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center sm:justify-center">
          <div
            className="absolute inset-0 bg-black/50 animate-fade-in"
            onClick={() => setMoreMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'ar' ? 'أدوات القراءة' : 'Reader Tools'}
            className="relative w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl border-t sm:border p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4 z-[110] shadow-2xl animate-sheet-in"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-2 border-b" style={{ borderColor: 'var(--border)' }}>
              <span className="text-sm font-bold">
                {lang === 'ar' ? 'أدوات القراءة' : 'Reader Tools'}
              </span>
              <button
                type="button"
                onClick={() => setMoreMenuOpen(false)}
                aria-label={s.common.close}
                className="flex h-9 w-9 items-center justify-center rounded-full hover:opacity-80"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={() => {
                  setTreeOpen((v) => !v);
                  setMoreMenuOpen(false);
                }}
                className="flex min-h-[50px] w-full items-center justify-between gap-3 py-2.5 text-sm font-medium"
              >
                <span className="inline-flex items-center gap-3">
                  <GitBranch className="h-4 w-4" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                  <span>{lang === 'ar' ? 'شجرة الجملة' : 'Sentence Tree'}</span>
                </span>
                <span className="text-xs font-semibold" style={{ color: treeOpen ? 'var(--accent-text)' : 'var(--ink-muted)' }}>
                  {treeOpen ? (lang === 'ar' ? 'مفعّل' : 'On') : lang === 'ar' ? 'مغلق' : 'Off'}
                </span>
              </button>

              {canAutoTashkeel && (
                <button
                  type="button"
                  onClick={() => {
                    setShowTashkeel((v) => !v);
                    setMoreMenuOpen(false);
                  }}
                  className="flex min-h-[50px] w-full items-center justify-between gap-3 py-2.5 text-sm font-medium"
                >
                  <span className="inline-flex items-center gap-3">
                    <Wand2 className="h-4 w-4" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                    <span>{lang === 'ar' ? 'ضبط الأواخر' : 'Vocalized Endings'}</span>
                  </span>
                  <span className="text-xs font-semibold" style={{ color: showTashkeel ? 'var(--accent-text)' : 'var(--ink-muted)' }}>
                    {showTashkeel ? (lang === 'ar' ? 'مفعّل' : 'On') : lang === 'ar' ? 'مغلق' : 'Off'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onToggleSaveEntry();
                  setMoreMenuOpen(false);
                }}
                className="flex min-h-[50px] w-full items-center justify-between gap-3 py-2.5 text-sm font-medium"
              >
                <span className="inline-flex items-center gap-3">
                  {isEntrySaved ? (
                    <BookmarkCheck className="h-4 w-4" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                  ) : (
                    <Bookmark className="h-4 w-4" style={{ color: 'var(--ink-secondary)' }} aria-hidden="true" />
                  )}
                  <span>
                    {isEntrySaved
                      ? lang === 'ar'
                        ? 'إزالة من المحفوظات'
                        : 'Remove Bookmark'
                      : lang === 'ar'
                      ? 'حفظ في المحفوظات'
                      : 'Save to Bookmarks'}
                  </span>
                </span>
              </button>

              {onExportPng && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onExportPng();
                  }}
                  className="flex min-h-[50px] w-full items-center gap-3 py-2.5 text-sm font-medium"
                >
                  <ImageDown className="h-4 w-4" style={{ color: 'var(--ink-secondary)' }} aria-hidden="true" />
                  <span>{lang === 'ar' ? 'تصدير كصورة' : 'Export as PNG'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  onCopyText(fullIrabCopyText);
                }}
                className="flex min-h-[50px] w-full items-center gap-3 py-2.5 text-sm font-medium"
              >
                <Copy className="h-4 w-4" style={{ color: 'var(--ink-secondary)' }} aria-hidden="true" />
                <span>{lang === 'ar' ? 'نسخ النص والإعراب' : 'Copy Text & I’rab'}</span>
              </button>

              {onCopyReviewSummary && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    onCopyReviewSummary();
                  }}
                  className="flex min-h-[50px] w-full items-center gap-3 py-2.5 text-sm font-medium"
                >
                  <FileText className="h-4 w-4" style={{ color: 'var(--ink-secondary)' }} aria-hidden="true" />
                  <span>{lang === 'ar' ? 'نسخ تفاصيل التحليل للمراجعة' : 'Copy Analysis for Review'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet (z-100 backdrop sibling / z-110 solid sheet with safe-area padding) */}
      {mobileSheetOpen && activeWord && (
        <div className="fixed inset-0 z-[100] md:hidden flex items-end">
          <div
            className="absolute inset-0 bg-black/55 animate-fade-in"
            onClick={onCloseMobileSheet}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeWord.surface}
            className="relative w-full max-h-[82dvh] rounded-t-2xl border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] flex flex-col min-h-0 contain-scroll animate-sheet-in z-[110] shadow-2xl"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--ink)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="mx-auto mb-3 h-1 w-10 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--border-strong)' }}
              aria-hidden="true"
            />
            <WordCardContent
              entry={entry}
              word={activeWord}
              wordIndex={selectedWordIndex}
              totalWords={entry.words.length}
              lang={lang}
              cardDepth={cardDepth}
              quizMode={quizMode}
              quizRevealed={quizRevealed}
              selectedQuizRole={selectedQuizRole}
              showQuizHints={showQuizHints}
              isInReview={reviewWordIds.has(activeWord.id)}
              onSelectQuizOption={handleOption}
              onRevealQuiz={onQuizReveal}
              onCopyWordIrab={() =>
                onCopyText(`${activeWord.surface}: ${activeWord.examSummary}\n${activeWord.reasoning}`)
              }
              onToggleReview={() =>
                onToggleReviewWord(activeWord.id, `${activeWord.surface} — ${entry.title}`)
              }
              onPrevWord={() => onSelectWord(Math.max(0, selectedWordIndex - 1))}
              onNextWord={() => onSelectWord(Math.min(entry.words.length - 1, selectedWordIndex + 1))}
              onCloseMobile={onCloseMobileSheet}
              onOpenGrammarLesson={(lessonId) => {
                onCloseMobileSheet();
                onOpenGrammarLesson?.(lessonId);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
