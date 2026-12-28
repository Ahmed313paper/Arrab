import React, { useMemo, useState } from 'react';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  AlertTriangle,
  HelpCircle,
  BookOpen,
} from 'lucide-react';
import type { LangMode } from '../types/arrab';
import { normalizeArabic } from '../lib/arabicNormalize';
import {
  GRAMMAR_LESSONS,
  GRAMMAR_LESSON_MAP,
  GRAMMAR_TRACKS,
  type GrammarLesson,
  type GrammarTrackId,
} from '../data/grammarGuide';

const READ_LESSONS_KEY = 'arrab_read_grammar_lessons_v2';

function loadReadLessonIds(): Set<string> {
  try {
    const raw = localStorage.getItem(READ_LESSONS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveReadLessonIds(ids: Set<string>): void {
  try {
    localStorage.setItem(READ_LESSONS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Non-fatal
  }
}

interface GrammarViewProps {
  lang: LangMode;
  activeLessonId: string | null;
  keyboardOpen?: boolean;
  onSelectLesson: (lessonId: string | null) => void;
  onOpenExample: (sentence: string, startQuiz?: boolean) => void;
}

export const GrammarView: React.FC<GrammarViewProps> = ({
  lang,
  activeLessonId,
  keyboardOpen = false,
  onSelectLesson,
  onOpenExample,
}) => {
  const [search, setSearch] = useState('');
  const [track, setTrack] = useState<'all' | GrammarTrackId>('all');
  const [readIds, setReadIds] = useState<Set<string>>(() => loadReadLessonIds());

  const activeLesson: GrammarLesson | null = activeLessonId
    ? GRAMMAR_LESSON_MAP[activeLessonId] || null
    : null;

  const toggleRead = (id: string) => {
    setReadIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveReadLessonIds(next);
      return next;
    });
  };

  const normQuery = normalizeArabic(search);

  const filteredLessons = useMemo(() => {
    return GRAMMAR_LESSONS.filter((lesson) => {
      if (track !== 'all' && lesson.trackId !== track) return false;
      if (!normQuery) return true;
      const haystack = normalizeArabic(
        `${lesson.title} ${lesson.summary} ${lesson.keywords.join(' ')}`
      );
      return haystack.includes(normQuery);
    });
  }, [normQuery, track]);

  const readCount = readIds.size;
  const totalCount = GRAMMAR_LESSONS.length;
  const progressPct = totalCount > 0 ? Math.round((readCount / totalCount) * 100) : 0;
  const Chevron = lang === 'ar' ? ChevronLeft : ChevronRight;

  // Lesson Detail View (header is rendered cleanly at top by App.tsx)
  if (activeLesson) {
    const isRead = readIds.has(activeLesson.id);
    const trackMeta = GRAMMAR_TRACKS.find((t) => t.id === activeLesson.trackId);
    const primaryQuizExample = activeLesson.examples[0]?.sentence;

    return (
      <div className="max-w-2xl mx-auto space-y-6 pb-6">
        {trackMeta && (
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--accent-text)' }}>
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="font-semibold">
              {lang === 'ar' ? trackMeta.titleAr : trackMeta.titleEn}
            </span>
          </div>
        )}

        {/* Summary */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--ink-secondary)' }}>
            {lang === 'ar' ? 'الخلاصة' : 'Summary'}
          </h2>
          <p className="text-base leading-relaxed font-medium">{activeLesson.summary}</p>
        </section>

        {/* Key Signs & Patterns */}
        <section
          className="space-y-3 border-t pt-5"
          style={{ borderColor: 'var(--border)' }}
        >
          <h2 className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--ink-secondary)' }}>
            {lang === 'ar' ? 'العلامات والأنماط' : 'Signs & Patterns'}
          </h2>
          <ul className="space-y-2.5 text-sm leading-relaxed">
            {activeLesson.points.map((pt, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span
                  className="mt-2 h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--accent-text)' }}
                  aria-hidden="true"
                />
                <span>{pt}</span>
              </li>
            ))}
          </ul>

          {activeLesson.table && (
            <div
              className="mt-3 overflow-x-auto rounded-xl border"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
            >
              <table className="w-full text-xs sm:text-sm text-start">
                <thead>
                  <tr
                    className="border-b"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--surface-subtle)',
                    }}
                  >
                    {activeLesson.table.headers.map((h) => (
                      <th key={h} className="px-3 py-2.5 font-bold text-start">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {activeLesson.table.rows.map((row, rIdx) => (
                    <tr key={rIdx} style={{ borderColor: 'var(--border)' }}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-3 py-2.5 ${cIdx === 0 ? 'font-semibold' : ''}`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Live Clickable Examples */}
        <section
          className="space-y-3 border-t pt-5"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--ink-secondary)' }}>
              {lang === 'ar' ? 'أمثلة حيّة (اضغط للإعراب)' : 'Live Examples (Tap to Parse)'}
            </h2>
          </div>

          <div
            className="rounded-xl border divide-y overflow-clip"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          >
            {activeLesson.examples.map((ex, idx) => (
              <button
                key={`${ex.sentence}-${idx}`}
                type="button"
                onClick={() => onOpenExample(ex.sentence, false)}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition-opacity hover:opacity-85"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="min-w-0 space-y-1">
                  <p className="font-reading text-xl leading-relaxed">{ex.sentence}</p>
                  <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    {ex.focus}
                  </p>
                </div>
                <Chevron
                  className="h-4 w-4 shrink-0"
                  style={{ color: 'var(--ink-muted)' }}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </section>

        {/* Common Pitfall Callout */}
        <section
          className="rounded-xl px-4 py-3.5 flex items-start gap-3"
          style={{ backgroundColor: 'var(--warn-soft)' }}
        >
          <AlertTriangle
            className="h-4 w-4 shrink-0 mt-0.5"
            style={{ color: 'var(--warn)' }}
            aria-hidden="true"
          />
          <div className="space-y-1 text-sm leading-relaxed">
            <div className="text-xs font-bold" style={{ color: 'var(--warn)' }}>
              {lang === 'ar' ? 'انتبه للفخّ' : 'Watch Out'}
            </div>
            <p>{activeLesson.pitfall}</p>
          </div>
        </section>

        {/* Bottom Actions: Mark Read + Launch Quiz */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => toggleRead(activeLesson.id)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-85"
            style={{
              borderColor: isRead ? 'var(--ok)' : 'var(--border)',
              backgroundColor: isRead ? 'var(--ok-soft)' : 'var(--surface)',
              color: isRead ? 'var(--ok)' : 'var(--ink)',
            }}
          >
            {isRead ? (
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Circle className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {isRead
                ? lang === 'ar'
                  ? 'تمت القراءة'
                  : 'Completed'
                : lang === 'ar'
                ? 'علِّم كمقروء'
                : 'Mark as Read'}
            </span>
          </button>

          {primaryQuizExample && (
            <button
              type="button"
              onClick={() => onOpenExample(primaryQuizExample, true)}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--brand)' }}
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'جرّب الاختبار' : 'Try Quiz'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // Grammar Tracks & Lessons Index (pinned top bar, keyboard-safe)
  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden gap-4">
      <div className="shrink-0 space-y-3" style={{ backgroundColor: 'var(--bg)' }}>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold">
            {lang === 'ar' ? 'القواعد النحوية' : 'Grammar Guide'}
          </h1>
          <span
            className="text-xs font-medium tabular-nums"
            style={{ color: 'var(--ink-secondary)' }}
          >
            {lang === 'ar'
              ? `${readCount} من ${totalCount} درس مقروء`
              : `${readCount} of ${totalCount} read`}
          </span>
        </div>

        {/* Slim progress strip */}
        <div
          className="h-1.5 w-full rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--surface-subtle)' }}
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${progressPct}%`,
              backgroundColor: 'var(--accent-text)',
            }}
          />
        </div>

        {/* Search input */}
        <div
          className="flex items-center gap-2 rounded-xl border px-3 py-2"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          <Search
            className="h-4 w-4 shrink-0"
            style={{ color: 'var(--ink-secondary)' }}
            aria-hidden="true"
          />
          <label htmlFor="grammar-search" className="sr-only">
            {lang === 'ar' ? 'ابحث في القواعد...' : 'Search grammar lessons...'}
          </label>
          <input
            id="grammar-search"
            type="search"
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'ابحث في القواعد...' : 'Search grammar lessons...'}
            className="w-full min-h-[34px] bg-transparent text-sm focus:outline-none selectable-text"
            style={{ color: 'var(--ink)' }}
          />
        </div>

        {/* Single-line scrollable track pills */}
        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            aria-pressed={track === 'all'}
            onClick={() => setTrack('all')}
            className="min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity"
            style={{
              backgroundColor: track === 'all' ? 'var(--brand)' : 'var(--surface-subtle)',
              color: track === 'all' ? '#FFFFFF' : 'var(--ink-secondary)',
            }}
          >
            {lang === 'ar' ? 'الكل' : 'All'}
          </button>
          {GRAMMAR_TRACKS.map((tr) => {
            const active = track === tr.id;
            return (
              <button
                key={tr.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTrack(tr.id)}
                className="min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity"
                style={{
                  backgroundColor: active ? 'var(--brand)' : 'var(--surface-subtle)',
                  color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                }}
              >
                {lang === 'ar' ? tr.titleAr : tr.titleEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable lessons list */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto overflow-x-clip no-scrollbar ${
          keyboardOpen ? 'pb-3' : 'pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-8'
        }`}
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {filteredLessons.length === 0 ? (
          <div
            className="rounded-xl border p-6 text-center text-sm"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--surface)',
              color: 'var(--ink-secondary)',
            }}
          >
            {lang === 'ar' ? 'لا توجد دروس مطابقة لبحثك.' : 'No matching grammar lessons.'}
          </div>
        ) : (
          <div className="space-y-5">
            {GRAMMAR_TRACKS.filter((tr) => track === 'all' || tr.id === track).map((tr) => {
              const items = filteredLessons.filter((l) => l.trackId === tr.id);
              if (items.length === 0) return null;
              return (
                <section key={tr.id} className="space-y-2">
                  <h2
                    className="text-xs font-bold px-1"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {lang === 'ar' ? tr.titleAr : tr.titleEn}
                  </h2>
                  <div
                    className="rounded-xl border divide-y overflow-clip"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                  >
                    {items.map((lesson) => {
                      const isRead = readIds.has(lesson.id);
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={() => onSelectLesson(lesson.id)}
                          className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition-opacity hover:opacity-85"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2">
                              {isRead && (
                                <CheckCircle2
                                  className="h-4 w-4 shrink-0"
                                  style={{ color: 'var(--ok)' }}
                                  aria-hidden="true"
                                />
                              )}
                              <span className="text-sm font-bold truncate">{lesson.title}</span>
                            </div>
                            <p
                              className="text-xs line-clamp-1"
                              style={{ color: 'var(--ink-secondary)' }}
                            >
                              {lesson.summary}
                            </p>
                          </div>
                          <Chevron
                            className="h-4 w-4 shrink-0"
                            style={{ color: 'var(--ink-muted)' }}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
