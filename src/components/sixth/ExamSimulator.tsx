import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  ListChecks,
  PlayCircle,
  RotateCcw,
  Trash2,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import type { ActiveBankTopic } from '../../data/sixth/curriculumContent';

export interface ExamQuestion {
  id: string;
  category: string;
  years: string[];
  text: string;
  question: string;
  answer: string;
  topic: ActiveBankTopic;
}

export interface ExamStyleOption {
  id: ActiveBankTopic;
  label: string;
  count: number;
}

type Rating = 'correct' | 'wrong';
type YearOrder = 'oldest' | 'newest' | 'random';
type StyleOrder = 'sequential' | 'mixed';
type RoundSize = 'all' | 10 | 20 | 30;

interface SavedExamProgress {
  questionIds: string[];
  currentIndex: number;
  elapsedSeconds: number;
  ratings: Record<string, Rating>;
  revealed: Record<string, boolean>;
  hideYear: boolean;
  scopeLabel: string;
  styleIds: ActiveBankTopic[];
  savedAt: string;
}

interface CompletedExamRound {
  id: string;
  date: string;
  scopeLabel: string;
  correct: number;
  wrong: number;
  skipped: number;
  total: number;
  percent: number;
  elapsedSeconds: number;
}

const PROGRESS_KEY = 'arrab_sixth_exam_progress_v1';
const HISTORY_KEY = 'arrab_sixth_exam_history_v1';
const SCROLL_HINT_KEY = 'arrab_exam_scroll_hint_seen';
const MAX_HISTORY = 40;
const EDGE_DEAD_ZONE_PX = 28;
const TRANSITION_MS = 320;
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

function extractFirstYear(q: ExamQuestion): number {
  const joined = (q.years || []).join(' ');
  const m = joined.match(/(19\d{2}|20\d{2})/);
  return m ? Number(m[1]) : 9999;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(rem)}` : `${pad(mins)}:${pad(rem)}`;
}

function loadProgress(): SavedExamProgress | null {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as SavedExamProgress;
    if (!Array.isArray(p.questionIds) || p.questionIds.length === 0) return null;
    return p;
  } catch {
    return null;
  }
}

function saveProgress(p: SavedExamProgress | null): void {
  try {
    if (!p) localStorage.removeItem(PROGRESS_KEY);
    else localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    // non-fatal
  }
}

function loadHistory(): CompletedExamRound[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

function saveHistory(list: CompletedExamRound[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, MAX_HISTORY)));
  } catch {
    // non-fatal
  }
}

interface ExamSimulatorProps {
  allQuestions: ExamQuestion[];
  styleOptions: ExamStyleOption[];
  wrongIds: string[];
  onRecordAnswer: (id: string, isCorrect: boolean) => void;
  onRemoveWrongId: (id: string) => void;
  onExamActiveChange: (active: boolean) => void;
  onRegisterBackHandler?: (fn: () => boolean) => void;
}

type ScreenMode = 'hub' | 'single_picker' | 'multi_picker' | 'mistakes_drawer' | 'setup' | 'running' | 'summary';

export const ExamSimulator: React.FC<ExamSimulatorProps> = ({
  allQuestions,
  styleOptions,
  wrongIds,
  onRecordAnswer,
  onRemoveWrongId,
  onExamActiveChange,
  onRegisterBackHandler,
}) => {
  const questionMap = useMemo(() => {
    const m = new Map<string, ExamQuestion>();
    for (const q of allQuestions) m.set(q.id, q);
    return m;
  }, [allQuestions]);

  const styleLabelMap = useMemo(() => {
    const m = new Map<ActiveBankTopic, string>();
    for (const opt of styleOptions) m.set(opt.id, opt.label);
    return m;
  }, [styleOptions]);

  const [mode, setMode] = useState<ScreenMode>('hub');
  const [savedProgress, setSavedProgress] = useState<SavedExamProgress | null>(() => loadProgress());
  const [history, setHistory] = useState<CompletedExamRound[]>(() => loadHistory());

  // Selection & setup
  const [selectedStyles, setSelectedStyles] = useState<ActiveBankTopic[]>([]);
  const [customIdsOverride, setCustomIdsOverride] = useState<string[] | null>(null);
  const [setupScopeLabel, setSetupScopeLabel] = useState<string>('');
  const [yearOrder, setYearOrder] = useState<YearOrder>('newest');
  const [styleOrder, setStyleOrder] = useState<StyleOrder>('sequential');
  const [roundSize, setRoundSize] = useState<RoundSize>(20);
  const [hideYear, setHideYear] = useState<boolean>(false);

  // Active exam state
  const [deck, setDeck] = useState<ExamQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [ratings, setRatings] = useState<Record<string, Rating>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [timerPaused, setTimerPaused] = useState<boolean>(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState<boolean>(false);
  const [pulseState, setPulseState] = useState<'none' | 'correct' | 'wrong'>('none');

  // Interactive drag-following card stack + peek hint state
  const [dragY, setDragY] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [animTarget, setAnimTarget] = useState<'none' | 'next' | 'prev' | 'reset'>('none');
  const [peekActive, setPeekActive] = useState<boolean>(false);
  const [peekBadgeVisible, setPeekBadgeVisible] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const solutionScrollRef = useRef<HTMLDivElement | null>(null);
  const wheelLockRef = useRef<number>(0);
  const peekTimersRef = useRef<number[]>([]);
  const touchStartRef = useRef<{ x: number; y: number; time: number; inSolution: boolean; ignored: boolean } | null>(null);

  // Summary state
  const [lastSummary, setLastSummary] = useState<{
    scopeLabel: string;
    total: number;
    correct: number;
    wrong: number;
    skipped: number;
    percent: number;
    elapsedSeconds: number;
    maxStreak: number;
    wrongIdsInRound: string[];
    perStyle: Array<{ topic: ActiveBankTopic; label: string; correct: number; wrong: number; skipped: number }>;
  } | null>(null);

  const mistakeQuestions = useMemo(
    () => wrongIds.map((id) => questionMap.get(id)).filter((q): q is ExamQuestion => Boolean(q)),
    [questionMap, wrongIds]
  );

  const multiSelectedCount = useMemo(() => {
    if (selectedStyles.length === 0) return 0;
    const set = new Set(selectedStyles);
    return allQuestions.filter((q) => set.has(q.topic)).length;
  }, [allQuestions, selectedStyles]);

  const clearPeekTimers = useCallback(() => {
    for (const id of peekTimersRef.current) window.clearTimeout(id);
    peekTimersRef.current = [];
  }, []);

  const cancelPeekImmediately = useCallback(() => {
    clearPeekTimers();
    setPeekActive(false);
    setPeekBadgeVisible(false);
  }, [clearPeekTimers]);

  // Unified live back handler registered with SixthScientificView / App.tsx
  const backHandlerRef = useRef<() => boolean>(() => false);
  backHandlerRef.current = () => {
    if (exitConfirmOpen) {
      setExitConfirmOpen(false);
      setTimerPaused(false);
      return true;
    }
    if (mode === 'running') {
      cancelPeekImmediately();
      setTimerPaused(true);
      setExitConfirmOpen(true);
      return true;
    }
    if (
      mode === 'single_picker' ||
      mode === 'multi_picker' ||
      mode === 'mistakes_drawer' ||
      mode === 'setup' ||
      mode === 'summary'
    ) {
      setMode('hub');
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    onRegisterBackHandler(() => backHandlerRef.current());
    return () => onRegisterBackHandler(() => false);
  }, [onRegisterBackHandler]);

  // Notify parent to hide bottom/top bars during Full-Focus Exam Canvas
  useEffect(() => {
    onExamActiveChange(mode === 'running');
    return () => onExamActiveChange(false);
  }, [mode, onExamActiveChange]);

  // Browser popstate guard while exam is running (prevents silent exit on WebView swipe)
  useEffect(() => {
    if (mode !== 'running') return;
    window.history.pushState({ arrabExamGuard: true }, '');
    const onPopState = () => {
      if (exitConfirmOpen) {
        setExitConfirmOpen(false);
        setTimerPaused(false);
      } else {
        cancelPeekImmediately();
        setTimerPaused(true);
        setExitConfirmOpen(true);
      }
      window.history.pushState({ arrabExamGuard: true }, '');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [cancelPeekImmediately, exitConfirmOpen, mode]);

  // Ascending timer with visibilitychange auto-pause
  useEffect(() => {
    if (mode !== 'running' || timerPaused || exitConfirmOpen) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, timerPaused, exitConfirmOpen]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) setTimerPaused(true);
      else if (!exitConfirmOpen) setTimerPaused(false);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [exitConfirmOpen]);

  // First-entry Peek / Lift Hint Animation (64px upward, pause 300ms, spring back)
  useEffect(() => {
    if (mode !== 'running' || deck.length <= 1) return;
    try {
      if (localStorage.getItem(SCROLL_HINT_KEY) === '1') return;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        localStorage.setItem(SCROLL_HINT_KEY, '1');
        return;
      }
      localStorage.setItem(SCROLL_HINT_KEY, '1');
    } catch {
      return;
    }

    const t1 = window.setTimeout(() => {
      setPeekActive(true);
      setPeekBadgeVisible(true);
    }, 350);
    const t2 = window.setTimeout(() => {
      setPeekActive(false);
    }, 980);
    const t3 = window.setTimeout(() => {
      setPeekBadgeVisible(false);
    }, 1900);
    peekTimersRef.current = [t1, t2, t3];
    return () => clearPeekTimers();
  }, [clearPeekTimers, deck.length, mode]);

  // Build ordered deck from setup choices
  const buildDeck = useCallback(
    (styles: ActiveBankTopic[], overrideIds: string[] | null): ExamQuestion[] => {
      if (overrideIds && overrideIds.length > 0) {
        const list = overrideIds.map((id) => questionMap.get(id)).filter((q): q is ExamQuestion => Boolean(q));
        return yearOrder === 'random' ? shuffle(list) : list;
      }

      const sortByYear = (arr: ExamQuestion[]): ExamQuestion[] => {
        if (yearOrder === 'random') return shuffle(arr);
        return [...arr].sort((a, b) =>
          yearOrder === 'oldest' ? extractFirstYear(a) - extractFirstYear(b) : extractFirstYear(b) - extractFirstYear(a)
        );
      };

      let combined: ExamQuestion[] = [];
      if (styles.length > 1 && styleOrder === 'sequential') {
        for (const st of styles) {
          combined.push(...sortByYear(allQuestions.filter((q) => q.topic === st)));
        }
      } else {
        const stSet = new Set(styles);
        combined = sortByYear(allQuestions.filter((q) => stSet.has(q.topic)));
      }

      if (roundSize !== 'all' && combined.length > roundSize) {
        return combined.slice(0, roundSize);
      }
      return combined;
    },
    [allQuestions, questionMap, roundSize, styleOrder, yearOrder]
  );

  const startRound = (styles: ActiveBankTopic[], scopeLabel: string, overrideIds: string[] | null = null) => {
    const built = buildDeck(styles, overrideIds);
    if (built.length === 0) return;
    setDeck(built);
    setCurrentIndex(0);
    setRatings({});
    setRevealed({});
    setElapsedSeconds(0);
    setTimerPaused(false);
    setExitConfirmOpen(false);
    setDragY(0);
    setAnimTarget('none');
    setIsAnimating(false);
    setSetupScopeLabel(scopeLabel);
    setSelectedStyles(styles);
    setCustomIdsOverride(overrideIds);
    setMode('running');
  };

  const resumeSavedRound = () => {
    if (!savedProgress) return;
    const restored = savedProgress.questionIds
      .map((id) => questionMap.get(id))
      .filter((q): q is ExamQuestion => Boolean(q));
    if (restored.length === 0) {
      saveProgress(null);
      setSavedProgress(null);
      return;
    }
    setDeck(restored);
    setCurrentIndex(Math.min(savedProgress.currentIndex, restored.length - 1));
    setElapsedSeconds(savedProgress.elapsedSeconds || 0);
    setRatings(savedProgress.ratings || {});
    setRevealed(savedProgress.revealed || {});
    setHideYear(Boolean(savedProgress.hideYear));
    setSetupScopeLabel(savedProgress.scopeLabel || 'جولة مستأنفة');
    setSelectedStyles(savedProgress.styleIds || []);
    setTimerPaused(false);
    setExitConfirmOpen(false);
    setDragY(0);
    setAnimTarget('none');
    setIsAnimating(false);
    setMode('running');
  };

  const finishRound = useCallback(() => {
    cancelPeekImmediately();
    let correct = 0;
    let wrong = 0;
    let skipped = 0;
    let curStreak = 0;
    let maxStreak = 0;
    const wrongIdsInRound: string[] = [];
    const byTopic = new Map<ActiveBankTopic, { correct: number; wrong: number; skipped: number }>();

    for (const q of deck) {
      if (!byTopic.has(q.topic)) byTopic.set(q.topic, { correct: 0, wrong: 0, skipped: 0 });
      const bucket = byTopic.get(q.topic)!;
      const r = ratings[q.id];
      if (r === 'correct') {
        correct++;
        bucket.correct++;
        curStreak++;
        if (curStreak > maxStreak) maxStreak = curStreak;
      } else if (r === 'wrong') {
        wrong++;
        bucket.wrong++;
        curStreak = 0;
        wrongIdsInRound.push(q.id);
      } else {
        skipped++;
        bucket.skipped++;
        curStreak = 0;
      }
    }

    const total = deck.length;
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
    const perStyle = Array.from(byTopic.entries()).map(([topic, vals]) => ({
      topic,
      label: styleLabelMap.get(topic) || topic,
      ...vals,
    }));

    setLastSummary({
      scopeLabel: setupScopeLabel,
      total,
      correct,
      wrong,
      skipped,
      percent,
      elapsedSeconds,
      maxStreak,
      wrongIdsInRound,
      perStyle,
    });

    const entry: CompletedExamRound = {
      id: `round_${Date.now().toString(36)}`,
      date: new Date().toLocaleDateString('ar-IQ', { year: 'numeric', month: 'short', day: 'numeric' }),
      scopeLabel: setupScopeLabel,
      correct,
      wrong,
      skipped,
      total,
      percent,
      elapsedSeconds,
    };
    const nextHist = [entry, ...history].slice(0, MAX_HISTORY);
    setHistory(nextHist);
    saveHistory(nextHist);

    saveProgress(null);
    setSavedProgress(null);
    setExitConfirmOpen(false);
    setMode('summary');
  }, [cancelPeekImmediately, deck, elapsedSeconds, history, ratings, setupScopeLabel, styleLabelMap]);

  const commitTransition = useCallback(
    (dir: 'next' | 'prev') => {
      if (isAnimating || exitConfirmOpen) return;
      if (dir === 'next' && currentIndex >= deck.length - 1) return;
      if (dir === 'prev' && currentIndex <= 0) return;

      cancelPeekImmediately();
      setIsDragging(false);
      setIsAnimating(true);
      setAnimTarget(dir);
      try {
        navigator.vibrate?.(10);
      } catch {
        // ignore
      }

      const prefersReduced =
        typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const ms = prefersReduced ? 40 : TRANSITION_MS;

      window.setTimeout(() => {
        setCurrentIndex((idx) => (dir === 'next' ? Math.min(deck.length - 1, idx + 1) : Math.max(0, idx - 1)));
        setAnimTarget('none');
        setDragY(0);
        setPulseState('none');
        if (solutionScrollRef.current) solutionScrollRef.current.scrollTop = 0;
        setIsAnimating(false);
      }, ms);
    },
    [cancelPeekImmediately, currentIndex, deck.length, exitConfirmOpen, isAnimating]
  );

  // Keyboard navigation (ArrowDown / ArrowUp)
  useEffect(() => {
    if (mode !== 'running') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        commitTransition('next');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        commitTransition('prev');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commitTransition, mode]);

  const handleSaveAndExit = () => {
    const snap: SavedExamProgress = {
      questionIds: deck.map((q) => q.id),
      currentIndex,
      elapsedSeconds,
      ratings,
      revealed,
      hideYear,
      scopeLabel: setupScopeLabel,
      styleIds: selectedStyles,
      savedAt: new Date().toLocaleDateString('ar-IQ', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    };
    saveProgress(snap);
    setSavedProgress(snap);
    setExitConfirmOpen(false);
    setMode('hub');
  };

  const handleRate = (qId: string, isCorrect: boolean) => {
    setRatings((prev) => ({ ...prev, [qId]: isCorrect ? 'correct' : 'wrong' }));
    onRecordAnswer(qId, isCorrect);
    setPulseState(isCorrect ? 'correct' : 'wrong');
    try {
      navigator.vibrate?.(15);
    } catch {
      // ignore
    }
    window.setTimeout(() => setPulseState('none'), 550);
  };

  // Interactive Touch Handlers (28px Edge Dead-Zone, 14% / 70px / flick 0.32 px/ms, inner scroll priority)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (isAnimating || exitConfirmOpen) return;
    const t = e.touches[0];
    if (!t) return;
    const vw = window.innerWidth || 360;
    const ignored = t.clientX < EDGE_DEAD_ZONE_PX || t.clientX > vw - EDGE_DEAD_ZONE_PX;
    if (ignored) {
      touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now(), inSolution: false, ignored: true };
      return;
    }
    cancelPeekImmediately();
    const target = e.target as HTMLElement | null;
    const inSolution = Boolean(target?.closest('[data-solution-scroll="true"]'));
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now(), inSolution, ignored: false };
    setIsDragging(true);
    setAnimTarget('none');
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    if (!start || start.ignored || isAnimating || exitConfirmOpen) return;
    const t = e.touches[0];
    if (!t) return;
    const dy = t.clientY - start.y;
    const dx = Math.abs(t.clientX - start.x);
    if (dx > Math.abs(dy) * 1.25) return;

    if (start.inSolution && solutionScrollRef.current) {
      const el = solutionScrollRef.current;
      const atTop = el.scrollTop <= 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      if ((dy > 0 && !atTop) || (dy < 0 && !atBottom)) return;
    }

    if ((dy > 0 && currentIndex === 0) || (dy < 0 && currentIndex === deck.length - 1)) {
      setDragY(dy * 0.2);
      return;
    }
    setDragY(dy);
  };

  const handleTouchEnd = () => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    setIsDragging(false);
    if (!start || start.ignored || isAnimating || exitConfirmOpen) {
      setDragY(0);
      return;
    }
    const stageH = stageRef.current?.clientHeight || 520;
    const threshold = Math.min(90, Math.max(70, stageH * 0.14));
    const dt = Math.max(1, Date.now() - start.time);
    const velocity = Math.abs(dragY) / dt;
    const isFlick = velocity >= 0.32 && Math.abs(dragY) >= 28;

    if ((dragY <= -threshold || (dragY < 0 && isFlick)) && currentIndex < deck.length - 1) {
      commitTransition('next');
    } else if ((dragY >= threshold || (dragY > 0 && isFlick)) && currentIndex > 0) {
      commitTransition('prev');
    } else {
      setAnimTarget('reset');
      setDragY(0);
      window.setTimeout(() => setAnimTarget('none'), 240);
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (isAnimating || exitConfirmOpen) return;
    const now = Date.now();
    if (now - wheelLockRef.current < 420) return;
    const target = e.target as HTMLElement | null;
    const inSolution = Boolean(target?.closest('[data-solution-scroll="true"]'));
    if (inSolution && solutionScrollRef.current) {
      const el = solutionScrollRef.current;
      const atTop = el.scrollTop <= 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atBottom)) return;
    }
    if (Math.abs(e.deltaY) > 40) {
      wheelLockRef.current = now;
      if (e.deltaY > 0) commitTransition('next');
      else commitTransition('prev');
    }
  };

  // ── FULL-FOCUS EXAM CANVAS ──
  if (mode === 'running' && deck[currentIndex]) {
    const q = deck[currentIndex];
    const nextQ = currentIndex < deck.length - 1 ? deck[currentIndex + 1] : null;
    const prevQ = currentIndex > 0 ? deck[currentIndex - 1] : null;
    const isOpen = Boolean(revealed[q.id]);
    const myRating = ratings[q.id];
    const pct = ((currentIndex + 1) / deck.length) * 100;
    const stageH = stageRef.current?.clientHeight || 520;

    // Active card transform/scale/opacity
    const activeDy =
      animTarget === 'next'
        ? -stageH * 0.92
        : animTarget === 'prev'
        ? stageH * 0.92
        : peekActive
        ? -64
        : dragY;
    const progressRatio = Math.min(1, Math.abs(activeDy) / Math.max(1, stageH * 0.65));
    const activeScale = 1 - progressRatio * 0.05;
    const activeOpacity = animTarget === 'next' || animTarget === 'prev' ? 0 : 1 - progressRatio * 0.35;
    const transitionCss = isDragging ? 'none' : `transform ${TRANSITION_MS}ms ${EASING}, opacity ${TRANSITION_MS}ms ${EASING}`;

    // Adjacent card peeking from underneath / above
    const showNextLayer = Boolean(nextQ && (dragY < 0 || animTarget === 'next' || peekActive));
    const showPrevLayer = Boolean(prevQ && (dragY > 0 || animTarget === 'prev'));
    const nextProgress = animTarget === 'next' ? 1 : peekActive ? 0.25 : dragY < 0 ? Math.min(1, Math.abs(dragY) / Math.max(1, stageH * 0.5)) : 0;
    const prevProgress = animTarget === 'prev' ? 1 : dragY > 0 ? Math.min(1, dragY / Math.max(1, stageH * 0.5)) : 0;

    const renderPreviewCard = (pq: ExamQuestion, offsetPx: number, scale: number, opacity: number) => (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 w-full max-w-2xl mx-auto rounded-3xl border p-5 sm:p-7 space-y-3"
        style={{
          backgroundColor: '#191116',
          borderColor: 'rgba(255,255,255,0.08)',
          transform: `translate3d(0, calc(-50% + ${offsetPx}px), 0) scale(${scale})`,
          opacity,
          transition: transitionCss,
        }}
      >
        <div className="flex items-center gap-2 text-[11px]">
          <span
            className="rounded-full px-2.5 py-0.5 font-bold"
            style={{ backgroundColor: 'rgba(157,23,77,0.22)', color: 'rgba(249,168,212,0.8)' }}
          >
            {styleLabelMap.get(pq.topic) || pq.category}
          </span>
        </div>
        <p className="font-reading text-xl sm:text-2xl leading-[1.8] line-clamp-2" style={{ color: 'rgba(245,240,230,0.72)' }}>
          {pq.text}
        </p>
      </div>
    );

    return (
      <div
        className="fixed inset-0 z-[70] flex flex-col overflow-hidden select-none"
        style={{ backgroundColor: '#120D10', color: '#F5F0E6' }}
        dir="rtl"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onWheel={handleWheel}
      >
        {/* Fixed RTL Header matching App.tsx / SixthScientificView.tsx safe-area architecture */}
        <header
          className="shrink-0 border-b"
          style={{
            backgroundColor: '#1A1217',
            borderColor: 'rgba(255,255,255,0.08)',
            paddingTop: 'max(env(safe-area-inset-top), 2.25rem)',
          }}
        >
          <div className="flex items-center justify-between px-4 sm:px-6 h-14">
            <span className="text-base font-bold" style={{ color: '#E6B85C' }}>
              امتحان
            </span>
            <div
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-mono font-bold tabular-nums"
              style={{ backgroundColor: 'rgba(255,255,255,0.07)', color: '#F5F0E6' }}
            >
              <Clock className="h-3.5 w-3.5" style={{ color: '#E6B85C' }} />
              <span>{formatTimer(elapsedSeconds)}</span>
            </div>
            <button
              type="button"
              aria-label="خروج من الامتحان"
              onClick={() => {
                cancelPeekImmediately();
                setTimerPaused(true);
                setExitConfirmOpen(true);
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full border transition-opacity hover:opacity-80"
              style={{ borderColor: 'rgba(255,255,255,0.14)', color: '#F5F0E6' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Progress Bar with breathing space + Large LTR Question Counter (1 / 20) */}
        <div className="shrink-0 px-4 sm:px-6 pt-3.5 pb-2 space-y-2">
          <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${pct}%`, backgroundColor: '#9D174D' }}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span
              dir="ltr"
              className="text-base font-bold tabular-nums tracking-wide"
              style={{ color: '#F5F0E6' }}
            >
              {currentIndex + 1} / {deck.length}
            </span>
            <span className="text-sm font-medium truncate" style={{ color: 'rgba(245,240,230,0.72)' }}>
              {styleLabelMap.get(q.topic) || setupScopeLabel}
            </span>
          </div>
        </div>

        {/* Interactive Drag-Following Card Stack (Swipe Vertical Only) */}
        <div
          ref={stageRef}
          className="relative flex-1 min-h-0 flex items-center justify-center px-4 sm:px-6 overflow-hidden"
          style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 1.25rem)' }}
        >
          {/* Adjacent Preview Layers */}
          {showNextLayer &&
            nextQ &&
            renderPreviewCard(
              nextQ,
              (1 - nextProgress) * 90,
              0.92 + nextProgress * 0.08,
              0.3 + nextProgress * 0.7
            )}
          {showPrevLayer &&
            prevQ &&
            renderPreviewCard(
              prevQ,
              -(1 - prevProgress) * 90,
              0.92 + prevProgress * 0.08,
              0.3 + prevProgress * 0.7
            )}

          {/* Active Interactive Question Card */}
          <div
            className="relative z-10 w-full max-w-2xl max-h-full flex flex-col rounded-3xl border p-5 sm:p-7 space-y-4"
            style={{
              backgroundColor: '#1E151B',
              borderColor:
                pulseState === 'correct'
                  ? 'rgba(34,197,94,0.85)'
                  : pulseState === 'wrong'
                  ? 'rgba(239,68,68,0.85)'
                  : 'rgba(255,255,255,0.1)',
              boxShadow:
                pulseState === 'correct'
                  ? '0 0 0 3px rgba(34,197,94,0.22)'
                  : pulseState === 'wrong'
                  ? '0 0 0 3px rgba(239,68,68,0.22)'
                  : '0 20px 50px rgba(0,0,0,0.45)',
              transform: `translate3d(0, ${activeDy}px, 0) scale(${activeScale})`,
              opacity: activeOpacity,
              transition: transitionCss,
              willChange: 'transform, opacity',
            }}
          >
            {/* Style + Year/Round Badge */}
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span
                className="rounded-full px-2.5 py-0.5 font-bold"
                style={{ backgroundColor: 'rgba(157,23,77,0.3)', color: '#F9A8D4' }}
              >
                {styleLabelMap.get(q.topic) || q.category}
              </span>
              {!hideYear && q.years.length > 0 && (
                <span
                  className="rounded-full px-2.5 py-0.5 font-semibold tabular-nums"
                  style={{ backgroundColor: 'rgba(255,255,255,0.08)', color: 'rgba(245,240,230,0.82)' }}
                >
                  {q.years.join(' • ')}
                </span>
              )}
              {myRating && (
                <span
                  className="ms-auto rounded-full px-2.5 py-0.5 font-bold"
                  style={{
                    backgroundColor: myRating === 'correct' ? 'rgba(34,197,94,0.18)' : 'rgba(239,68,68,0.18)',
                    color: myRating === 'correct' ? '#86EFAC' : '#FCA5A5',
                  }}
                >
                  {myRating === 'correct' ? 'مُقيّم: صحيح' : 'مُقيّم: خاطئ'}
                </span>
              )}
            </div>

            {/* Dual-color Text (Ivory White) & Ministerial Question (Warm Gold) */}
            <div className="space-y-4">
              <p
                className="font-reading text-2xl sm:text-3xl leading-[1.95] selectable-text"
                style={{ color: '#F5F0E6' }}
              >
                {q.text}
              </p>
              {q.question && q.question !== q.text && (
                <p className="text-base sm:text-lg font-bold leading-relaxed selectable-text" style={{ color: '#E6B85C' }}>
                  س: {q.question}
                </p>
              )}
            </div>

            {/* Reveal / Hide Solution Toggle */}
            <button
              type="button"
              onClick={() => setRevealed((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
              className="mt-1 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-bold transition-opacity hover:opacity-90"
              style={{
                borderColor: 'rgba(230,184,92,0.35)',
                backgroundColor: isOpen ? 'rgba(230,184,92,0.12)' : '#9D174D',
                color: isOpen ? '#E6B85C' : '#FFFFFF',
              }}
            >
              <span>{isOpen ? 'إخفاء الحل' : 'عرض الحل'}</span>
              {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {/* Open Solution Area (inner scroll priority!) */}
            {isOpen && (
              <div className="flex-1 min-h-0 flex flex-col gap-3">
                <div
                  ref={solutionScrollRef}
                  data-solution-scroll="true"
                  className="max-h-56 overflow-y-auto overscroll-contain rounded-2xl p-4 space-y-1.5"
                  style={{ backgroundColor: 'rgba(157,23,77,0.18)', border: '1px solid rgba(249,168,212,0.2)' }}
                >
                  <div className="text-xs font-bold" style={{ color: '#F9A8D4' }}>
                    الجواب النموذجي والسبب الوزاري
                  </div>
                  <p className="text-sm sm:text-base font-semibold leading-relaxed selectable-text" style={{ color: '#F5F0E6' }}>
                    {q.answer}
                  </p>
                </div>

                {/* Self-Rating Buttons */}
                <div className="grid grid-cols-2 gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRate(q.id, true)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-sm font-bold transition-all"
                    style={{
                      borderColor: 'rgba(34,197,94,0.55)',
                      backgroundColor: myRating === 'correct' ? '#16A34A' : 'rgba(34,197,94,0.14)',
                      color: myRating === 'correct' ? '#FFFFFF' : '#86EFAC',
                    }}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>أجبتُ صحيحاً</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRate(q.id, false)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-sm font-bold transition-all"
                    style={{
                      borderColor: 'rgba(239,68,68,0.55)',
                      backgroundColor: myRating === 'wrong' ? '#DC2626' : 'rgba(239,68,68,0.14)',
                      color: myRating === 'wrong' ? '#FFFFFF' : '#FCA5A5',
                    }}
                  >
                    <XCircle className="h-4 w-4" />
                    <span>أجبتُ خاطئاً</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Translucent First-Entry Scroll Hint Pill */}
          {peekBadgeVisible && (
            <div
              className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 z-20 rounded-full px-4 py-1.5 text-xs font-semibold backdrop-blur-md transition-opacity duration-300 whitespace-nowrap"
              style={{
                backgroundColor: 'rgba(26,18,23,0.85)',
                color: '#F5F0E6',
                border: '1px solid rgba(230,184,92,0.35)',
              }}
            >
              اسحب للأعلى للتنقل بين الأسئلة
            </div>
          )}
        </div>

        {/* Finish Round bar shown ONLY on the very last question */}
        {currentIndex === deck.length - 1 && (
          <div
            className="shrink-0 px-4 sm:px-6 pt-1"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 1.25rem)' }}
          >
            <button
              type="button"
              onClick={finishRound}
              className="min-h-[46px] w-full max-w-2xl mx-auto block rounded-2xl text-sm font-bold text-white"
              style={{ backgroundColor: '#16A34A' }}
            >
              إنهاء وعرض النتيجة
            </button>
          </div>
        )}

        {/* 3-Button Exit Confirmation Modal */}
        {exitConfirmOpen && (
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center p-4"
            style={{ backgroundColor: 'rgba(0,0,0,0.72)' }}
          >
            <div
              className="w-full max-w-sm rounded-2xl border p-5 space-y-4 text-center"
              style={{ backgroundColor: '#1E151B', borderColor: 'rgba(255,255,255,0.14)' }}
            >
              <h3 className="text-base font-bold" style={{ color: '#F5F0E6' }}>
                هل أنت متأكد أنك تريد الخروج من الامتحان؟
              </h3>
              <p className="text-xs" style={{ color: 'rgba(245,240,230,0.65)' }}>
                تم تجميد المؤقّت عند {formatTimer(elapsedSeconds)}.
              </p>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setExitConfirmOpen(false);
                    setTimerPaused(false);
                  }}
                  className="min-h-[44px] w-full rounded-xl text-sm font-bold text-white"
                  style={{ backgroundColor: '#9D174D' }}
                >
                  إكمال الامتحان
                </button>
                <button
                  type="button"
                  onClick={handleSaveAndExit}
                  className="min-h-[44px] w-full rounded-xl border text-sm font-semibold"
                  style={{ borderColor: 'rgba(230,184,92,0.45)', color: '#E6B85C' }}
                >
                  حفظ التقدم والخروج
                </button>
                <button
                  type="button"
                  onClick={finishRound}
                  className="min-h-[44px] w-full rounded-xl border text-sm font-semibold"
                  style={{ borderColor: 'rgba(255,255,255,0.16)', color: '#F5F0E6' }}
                >
                  إنهاء وعرض النتيجة
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── SUMMARY SCREEN ──
  if (mode === 'summary' && lastSummary) {
    const avgSec = lastSummary.total > 0 ? Math.round(lastSummary.elapsedSeconds / lastSummary.total) : 0;
    return (
      <div className="space-y-4">
        <div
          className="rounded-2xl border p-5 space-y-4 text-center"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <Trophy className="h-9 w-9 mx-auto" style={{ color: '#E6B85C' }} />
          <div className="space-y-1">
            <h2 className="text-lg font-bold">ملخّص نتيجة الجولة</h2>
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              {lastSummary.scopeLabel}
            </p>
          </div>

          <div className="text-4xl font-extrabold tabular-nums" style={{ color: 'var(--accent-text)' }}>
            {lastSummary.percent}%
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-xs tabular-nums">
            <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}>
              <div className="font-bold text-lg">{lastSummary.correct}</div>
              <div>صحيح</div>
            </div>
            <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}>
              <div className="font-bold text-lg">{lastSummary.wrong}</div>
              <div>خطأ</div>
            </div>
            <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--ink-secondary)' }}>
              <div className="font-bold text-lg">{lastSummary.skipped}</div>
              <div>متخطّى</div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px] pt-1" style={{ color: 'var(--ink-secondary)' }}>
            <div className="rounded-lg p-2" style={{ backgroundColor: 'var(--bg)' }}>
              <div className="font-bold tabular-nums text-xs" style={{ color: 'var(--ink)' }}>
                {formatTimer(lastSummary.elapsedSeconds)}
              </div>
              <div>الوقت الكلي</div>
            </div>
            <div className="rounded-lg p-2" style={{ backgroundColor: 'var(--bg)' }}>
              <div className="font-bold tabular-nums text-xs" style={{ color: 'var(--ink)' }}>
                {avgSec} ث
              </div>
              <div>متوسط/سؤال</div>
            </div>
            <div className="rounded-lg p-2" style={{ backgroundColor: 'var(--bg)' }}>
              <div className="font-bold tabular-nums text-xs" style={{ color: 'var(--ink)' }}>
                {lastSummary.maxStreak}
              </div>
              <div>أطول سلسلة</div>
            </div>
          </div>

          {lastSummary.perStyle.length > 0 && (
            <div className="text-start border-t pt-3 space-y-2" style={{ borderColor: 'var(--border)' }}>
              <div className="text-xs font-bold" style={{ color: 'var(--ink-secondary)' }}>
                تفصيل الأداء حسب كل أسلوب
              </div>
              {lastSummary.perStyle.map((ps) => (
                <div key={ps.topic} className="flex items-center justify-between text-xs rounded-lg px-3 py-2" style={{ backgroundColor: 'var(--bg)' }}>
                  <span className="font-semibold">{ps.label}</span>
                  <span className="tabular-nums flex items-center gap-2">
                    <span style={{ color: 'var(--ok)' }}>✓ {ps.correct}</span>
                    <span style={{ color: 'var(--danger)' }}>✕ {ps.wrong}</span>
                    <span style={{ color: 'var(--ink-muted)' }}>↷ {ps.skipped}</span>
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2.5 pt-2">
            {lastSummary.wrongIdsInRound.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  startRound(selectedStyles, `أخطاء هذه الجولة (${lastSummary.wrongIdsInRound.length})`, lastSummary.wrongIdsInRound)
                }
                className="min-h-[44px] w-full rounded-xl text-sm font-bold text-white"
                style={{ backgroundColor: '#DC2626' }}
              >
                امتحنني في أخطاء هذه الجولة الآن ({lastSummary.wrongIdsInRound.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setCustomIdsOverride(null);
                setMode('setup');
              }}
              className="min-h-[44px] w-full rounded-xl text-sm font-bold text-white"
              style={{ backgroundColor: 'var(--brand)' }}
            >
              جولة جديدة
            </button>
            <button
              type="button"
              onClick={() => setMode('hub')}
              className="min-h-[44px] w-full rounded-xl border text-sm font-semibold"
              style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
            >
              العودة إلى بوابة الامتحان
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── SINGLE STYLE PICKER ──
  if (mode === 'single_picker') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">اختر أسلوباً للامتحان</h2>
          <button
            type="button"
            aria-label="رجوع"
            onClick={() => setMode('hub')}
            className="flex h-9 w-9 items-center justify-center rounded-full border"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {styleOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={opt.count === 0}
              onClick={() => {
                setSelectedStyles([opt.id]);
                setCustomIdsOverride(null);
                setSetupScopeLabel(opt.label);
                setMode('setup');
              }}
              className="flex items-center justify-between rounded-2xl border p-4 text-start transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <span className="text-sm font-bold">{opt.label}</span>
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums"
                style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
              >
                {opt.count} سؤالاً
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ── MULTI STYLE PICKER ──
  if (mode === 'multi_picker') {
    const allSelected = selectedStyles.length === styleOptions.length;
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">امتحان أساليب مختارة</h2>
          <button
            type="button"
            aria-label="رجوع"
            onClick={() => setMode('hub')}
            className="flex h-9 w-9 items-center justify-center rounded-full border"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
            حدّد الأساليب المطلوبة للمراجعة:
          </span>
          <button
            type="button"
            onClick={() =>
              setSelectedStyles(allSelected ? [] : styleOptions.map((o) => o.id))
            }
            className="text-xs font-bold underline"
            style={{ color: 'var(--accent-text)' }}
          >
            {allSelected ? 'إلغاء الكل' : 'تحديد الكل'}
          </button>
        </div>

        <div className="space-y-2">
          {styleOptions.map((opt) => {
            const checked = selectedStyles.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setSelectedStyles((prev) =>
                    prev.includes(opt.id) ? prev.filter((x) => x !== opt.id) : [...prev, opt.id]
                  )
                }
                className="flex w-full items-center justify-between rounded-xl border p-3.5 text-start transition-opacity"
                style={{
                  backgroundColor: checked ? 'var(--brand-soft)' : 'var(--surface)',
                  borderColor: checked ? 'var(--brand)' : 'var(--border)',
                }}
              >
                <span className="flex items-center gap-2.5 text-sm font-semibold">
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-md border"
                    style={{
                      backgroundColor: checked ? 'var(--brand)' : 'transparent',
                      borderColor: checked ? 'var(--brand)' : 'var(--border)',
                      color: '#FFFFFF',
                    }}
                  >
                    {checked && <Check className="h-3.5 w-3.5" />}
                  </span>
                  {opt.label}
                </span>
                <span className="text-xs tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                  {opt.count} سؤالاً
                </span>
              </button>
            );
          })}
        </div>

        <div className="pt-2 space-y-2.5">
          <div className="text-center text-xs font-semibold tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
            إجمالي الأسئلة المختارة: <strong style={{ color: 'var(--accent-text)' }}>{multiSelectedCount}</strong> سؤالاً
          </div>
          <button
            type="button"
            disabled={selectedStyles.length === 0 || multiSelectedCount === 0}
            onClick={() => {
              setCustomIdsOverride(null);
              setSetupScopeLabel(`أساليب مختارة (${selectedStyles.length})`);
              setMode('setup');
            }}
            className="min-h-[46px] w-full rounded-xl text-sm font-bold text-white disabled:opacity-45"
            style={{ backgroundColor: 'var(--brand)' }}
          >
            امتحان
          </button>
        </div>
      </div>
    );
  }

  // ── MISTAKES DRAWER / SUB-VIEW ──
  if (mode === 'mistakes_drawer') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">أخطائي السابقة ({mistakeQuestions.length})</h2>
          <button
            type="button"
            aria-label="رجوع"
            onClick={() => setMode('hub')}
            className="flex h-9 w-9 items-center justify-center rounded-full border"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
        {mistakeQuestions.length > 0 && (
          <button
            type="button"
            onClick={() =>
              startRound(
                styleOptions.map((o) => o.id),
                `امتحان أخطائي (${mistakeQuestions.length})`,
                mistakeQuestions.map((q) => q.id)
              )
            }
            className="min-h-[44px] w-full rounded-xl text-sm font-bold text-white"
            style={{ backgroundColor: '#9D174D' }}
          >
            بدء امتحان أخطائي فقط
          </button>
        )}
        {mistakeQuestions.length === 0 ? (
          <div className="rounded-xl border p-6 text-center text-sm" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)', color: 'var(--ink-secondary)' }}>
            لا توجد أخطاء مسجّلة حالياً.
          </div>
        ) : (
          <div className="space-y-2.5">
            {mistakeQuestions.map((q) => (
              <div key={q.id} className="rounded-xl border p-4 space-y-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold" style={{ color: 'var(--accent-text)' }}>
                    {styleLabelMap.get(q.topic) || q.category}
                  </span>
                  <button
                    type="button"
                    aria-label="إزالة من الأخطاء"
                    onClick={() => onRemoveWrongId(q.id)}
                    className="inline-flex items-center gap-1 text-[11px]"
                    style={{ color: 'var(--danger)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>إزالة</span>
                  </button>
                </div>
                <p className="font-reading text-lg font-bold">{q.text}</p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {q.answer}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ── PRE-EXAM SETUP (1-STEP FAST SHEET) ──
  if (mode === 'setup') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">إعدادات الجولة</h2>
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              {setupScopeLabel}
            </p>
          </div>
          <button
            type="button"
            aria-label="رجوع"
            onClick={() => setMode('hub')}
            className="flex h-9 w-9 items-center justify-center rounded-full border"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl border p-5 space-y-5" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="space-y-2">
            <div className="text-sm font-bold">تسلسل السنين</div>
            <div className="grid grid-cols-1 gap-2">
              {([
                { id: 'oldest', label: 'الأقدم للأحدث (1987 ← 2025)' },
                { id: 'newest', label: 'الأحدث للأقدم (2025 ← 1987)' },
                { id: 'random', label: 'عشوائي' },
              ] as Array<{ id: YearOrder; label: string }>).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={yearOrder === opt.id}
                  onClick={() => setYearOrder(opt.id)}
                  className="min-h-[42px] rounded-xl border px-3.5 py-2 text-xs font-semibold text-start"
                  style={{
                    borderColor: yearOrder === opt.id ? 'var(--brand)' : 'var(--border)',
                    backgroundColor: yearOrder === opt.id ? 'var(--brand)' : 'var(--bg)',
                    color: yearOrder === opt.id ? '#FFFFFF' : 'var(--ink)',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {selectedStyles.length > 1 && (
            <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
              <div className="text-sm font-bold">ترتيب الأساليب</div>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { id: 'sequential', label: 'بالتسلسل' },
                  { id: 'mixed', label: 'عشوائي مخلوط' },
                ] as Array<{ id: StyleOrder; label: string }>).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={styleOrder === opt.id}
                    onClick={() => setStyleOrder(opt.id)}
                    className="min-h-[42px] rounded-xl border px-3 py-2 text-xs font-semibold"
                    style={{
                      borderColor: styleOrder === opt.id ? 'var(--brand)' : 'var(--border)',
                      backgroundColor: styleOrder === opt.id ? 'var(--brand)' : 'var(--bg)',
                      color: styleOrder === opt.id ? '#FFFFFF' : 'var(--ink)',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
            <div className="text-sm font-bold">حجم الجولة</div>
            <div className="grid grid-cols-4 gap-2">
              {(['all', 10, 20, 30] as RoundSize[]).map((sz) => (
                <button
                  key={String(sz)}
                  type="button"
                  aria-pressed={roundSize === sz}
                  onClick={() => setRoundSize(sz)}
                  className="min-h-[42px] rounded-xl border text-xs font-bold tabular-nums"
                  style={{
                    borderColor: roundSize === sz ? 'var(--brand)' : 'var(--border)',
                    backgroundColor: roundSize === sz ? 'var(--brand)' : 'var(--bg)',
                    color: roundSize === sz ? '#FFFFFF' : 'var(--ink)',
                  }}
                >
                  {sz === 'all' ? 'الكل' : sz}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 border-t pt-4 cursor-pointer" style={{ borderColor: 'var(--border)' }}>
            <span className="text-sm font-semibold">إخفاء السنة والدور (للاختبار الأعمى)</span>
            <input
              type="checkbox"
              checked={hideYear}
              onChange={(e) => setHideYear(e.target.checked)}
              className="h-5 w-5 accent-[#9D174D]"
            />
          </label>

          <button
            type="button"
            onClick={() => startRound(selectedStyles, setupScopeLabel, customIdsOverride)}
            className="min-h-[48px] w-full rounded-xl text-sm font-bold text-white"
            style={{ backgroundColor: 'var(--brand)' }}
          >
            بدء الامتحان
          </button>
        </div>
      </div>
    );
  }

  // ── EXAM HUB (MAIN SCREEN) ──
  return (
    <div className="space-y-4">
      {/* Resume Saved Round Card */}
      {savedProgress && (
        <div
          className="rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--brand-soft-border)', backgroundColor: 'var(--brand-soft)' }}
        >
          <div className="space-y-0.5 min-w-0">
            <div className="text-sm font-bold" style={{ color: 'var(--accent-text)' }}>
              لديك جولة محفوظة غير مكتملة
            </div>
            <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              {savedProgress.scopeLabel} • السؤال {savedProgress.currentIndex + 1} من {savedProgress.questionIds.length}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resumeSavedRound}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white"
              style={{ backgroundColor: 'var(--brand)' }}
            >
              <PlayCircle className="h-4 w-4" />
              <span>استكمال الجولة من السؤال {savedProgress.currentIndex + 1}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                saveProgress(null);
                setSavedProgress(null);
              }}
              className="min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-semibold"
              style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
            >
              إلغاء الحفظ
            </button>
          </div>
        </div>
      )}

      {/* 4 Equal-Sized Primary Cards — Burgundy Mistakes Card PINNED FIRST at the top! */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setMode('mistakes_drawer')}
          className="w-full flex items-center gap-4 rounded-2xl p-5 text-start transition-opacity hover:opacity-92"
          style={{ backgroundColor: '#9D174D', color: '#FFFFFF' }}
        >
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}
          >
            <RotateCcw className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-base font-bold">امتحان أخطائي السابقة</span>
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums shrink-0"
                style={{ backgroundColor: 'rgba(255,255,255,0.2)', color: '#FFFFFF' }}
              >
                {mistakeQuestions.length}
              </span>
            </div>
            <p className="text-xs" style={{ color: 'rgba(255,255,255,0.84)' }}>
              {mistakeQuestions.length > 0
                ? 'اضغط لمراجعة أخطائك أو بدء جولة تركيز عليها فوراً.'
                : 'لا توجد أخطاء مسجّلة حالياً'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMode('single_picker')}
          className="w-full flex items-center gap-4 rounded-2xl border p-5 text-start transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
          >
            <BookOpen className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-base font-bold">امتحان أسلوب واحد</div>
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              اختر أسلوباً محدداً مع عرض عدد الأسئلة المتاح له.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            if (selectedStyles.length === 0) setSelectedStyles(styleOptions.slice(0, 2).map((o) => o.id));
            setMode('multi_picker');
          }}
          className="w-full flex items-center gap-4 rounded-2xl border p-5 text-start transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
          >
            <ListChecks className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-base font-bold">امتحان أساليب مختارة</div>
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              اجمع عدة أساليب في جولة واحدة حسب اختيارك.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            const allIds = styleOptions.map((o) => o.id);
            setSelectedStyles(allIds);
            setCustomIdsOverride(null);
            setSetupScopeLabel(`جميع الأساليب (${allQuestions.length} سؤالاً)`);
            setMode('setup');
          }}
          className="w-full flex items-center gap-4 rounded-2xl border p-5 text-start transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
          >
            <Layers className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-base font-bold">امتحان جميع الأساليب</div>
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              ليلة المراجعة الشاملة — {allQuestions.length} سؤالاً وزارياً أوفلاين.
            </p>
          </div>
        </button>
      </div>

      {/* Local Round History */}
      {history.length > 0 && (
        <div className="rounded-2xl border p-4 space-y-2.5" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="text-xs font-bold" style={{ color: 'var(--ink-secondary)' }}>
            سجل الجولات السابقة (محلي)
          </div>
          <div className="space-y-2">
            {history.slice(0, 8).map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-2 text-xs rounded-xl px-3 py-2" style={{ backgroundColor: 'var(--bg)' }}>
                <div className="min-w-0">
                  <div className="font-semibold truncate">{h.scopeLabel}</div>
                  <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    {h.date} • {formatTimer(h.elapsedSeconds)}
                  </div>
                </div>
                <div className="shrink-0 text-end tabular-nums">
                  <div className="font-bold" style={{ color: 'var(--accent-text)' }}>
                    {h.percent}%
                  </div>
                  <div className="text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                    {h.correct} / {h.total}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
