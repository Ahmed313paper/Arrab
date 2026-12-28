import React, { useRef, useEffect, useMemo, useState } from 'react';
import {
  Search,
  ClipboardPaste,
  X,
  Clock,
  Trash2,
  Star,
  Bookmark,
  Lightbulb,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { Bookmark as BookmarkType, GrammarEntry, HistoryItem, LangMode } from '../types/arrab';
import type { RouterModeHint } from '../lib/router';
import { hasHemistichSeparator, tokenizeArabic } from '../lib/arabicNormalize';
import { useStrings } from '../lib/i18n';

interface HomeViewProps {
  query: string;
  modeHint: RouterModeHint;
  lang: LangMode;
  corpusEntries: GrammarEntry[];
  history: HistoryItem[];
  bookmarks: BookmarkType[];
  onQueryChange: (val: string) => void;
  onModeChange: (mode: RouterModeHint) => void;
  onAnalyze: (textOverride?: string, modeOverride?: RouterModeHint) => void;
  onOpenEntry: (entry: GrammarEntry) => void;
  onClearHistory: () => void;
  onDeleteHistoryItem: (id: string) => void;
  onTogglePinHistory: (item: HistoryItem) => void;
  onSelectHistory: (item: HistoryItem) => void;
  onRemoveBookmark: (bm: BookmarkType) => void;
}

const GRAMMAR_TIPS: Array<{
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
}> = [
  {
    titleAr: 'فرق «بُعْد» عن «بَعْد»',
    titleEn: 'Difference between بُعْد and بَعْد',
    bodyAr: '«بُعْد» بالضم اسم مصدر بمعنى المسافة ويُجرّ بعد حرف الجر (عَنْ بُعْدٍ)، أما «بَعْد» بالفتح فظرف زمان أو مكان (عُدْتُ بَعْدَ الغروبِ).',
    bodyEn: 'بُعْد (damma) is a noun meaning distance (genitive after عَنْ), whereas بَعْد (fatha) is an adverb of time/place.',
  },
  {
    titleAr: 'تاء التأنيث الساكنة مقابل تاء الفاعل',
    titleEn: 'Feminine تْ vs. Subject تَ/تُ/تِ',
    bodyAr: 'تاء التأنيث الساكنة حرف لا محل له من الإعراب (كَتَبَتْ)، أما تاء الفاعل المتحركة فضمير متصل في محل رفع فاعل ويُبنى الفعل معها على السكون (كَتَبْتُ).',
    bodyEn: 'Feminine تْ is a silent particle with no case, while vowelled تُ/تَ/تِ is an attached subject pronoun.',
  },
  {
    titleAr: 'إعراب جمع المؤنث السالم',
    titleEn: 'Sound Feminine Plural Case',
    bodyAr: 'يُرفع جمع المؤنث السالم بالضمة، ويُنصب ويُجرّ بالكسرة (نيابةً عن الفتحة في النصب): «كرّمتُ المتفوّقاتِ».',
    bodyEn: 'Sound feminine plurals take damma in nominative and kasra in both accusative and genitive.',
  },
];

function getTimeGroup(iso: string): 'today' | 'yesterday' | 'earlier' {
  const d = new Date(iso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86400000;
  const ts = d.getTime();
  if (ts >= startToday) return 'today';
  if (ts >= startYesterday) return 'yesterday';
  return 'earlier';
}

function getSourceDotAndLabel(
  item: HistoryItem,
  lang: LangMode
): { color: string; label: string } {
  if (item.kind === 'quran') {
    return { color: 'var(--ok)', label: lang === 'ar' ? 'قرآن' : 'Quran' };
  }
  if (item.kind === 'poetry') {
    return { color: 'var(--role-indeclinable)', label: lang === 'ar' ? 'شعر' : 'Poetry' };
  }
  if (item.source === 'ai_byok') {
    return { color: 'var(--warn)', label: lang === 'ar' ? 'مساعد' : 'Assistant' };
  }
  return { color: 'var(--accent-text)', label: lang === 'ar' ? 'محلي' : 'Local' };
}

export const HomeView: React.FC<HomeViewProps> = ({
  query,
  modeHint,
  lang,
  corpusEntries,
  history,
  bookmarks,
  onQueryChange,
  onModeChange,
  onAnalyze,
  onOpenEntry,
  onClearHistory,
  onDeleteHistoryItem,
  onTogglePinHistory,
  onSelectHistory,
  onRemoveBookmark,
}) => {
  const s = useStrings(lang);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [workspaceTab, setWorkspaceTab] = useState<'history' | 'saved'>('history');
  const [confirmClear, setConfirmClear] = useState(false);
  const [tipExpanded, setTipExpanded] = useState(false);
  const [tipDismissed, setTipDismissed] = useState(false);

  const tipIndex = useMemo(() => new Date().getDate() % GRAMMAR_TIPS.length, []);
  const tip = GRAMMAR_TIPS[tipIndex];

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
    { id: 'quran', label: lang === 'ar' ? 'قرآن' : s.home.modeQuran },
    { id: 'poetry', label: s.home.modePoetry },
    { id: 'prose', label: s.home.modeProse },
  ];

  // Quiet live pre-analysis indicator
  const liveHint = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return null;
    const hasDiacritics = /[\u064B-\u0652]/.test(trimmed);
    const tokens = tokenizeArabic(trimmed);
    if (modeHint === 'quran') {
      return lang === 'ar' ? 'بحث قرآني موثّق (6,236 آية)' : 'Verified Quran lookup';
    }
    if (modeHint === 'poetry' || hasHemistichSeparator(trimmed)) {
      return lang === 'ar' ? 'شطر شعري' : 'Poetry verse';
    }
    if (tokens.length === 1) {
      return lang === 'ar' ? 'كلمة مفردة — بحث في المعجم' : 'Single word — Lexicon lookup';
    }
    if (hasDiacritics) {
      return lang === 'ar' ? 'تشكيل صريح — سيُعتمد في التحليل' : 'Explicit diacritics — will be respected';
    }
    if (tokens.length >= 4 && /^(قلنا|بسم|الحمد|قل|انا|يا ايها|ان الله)/.test(tokens.slice(0, 2).join(' '))) {
      return lang === 'ar' ? 'آية محتملة' : 'Possible Quran verse';
    }
    return null;
  }, [lang, modeHint, query]);

  const savedBookmarks = useMemo(
    () => bookmarks.filter((b) => b.kind === 'saved'),
    [bookmarks]
  );

  const savedKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const b of savedBookmarks) {
      set.add(b.entryId);
      if (b.sublabel) set.add(b.sublabel);
    }
    return set;
  }, [savedBookmarks]);

  const groupedHistory = useMemo(() => {
    const groups: Record<'today' | 'yesterday' | 'earlier', HistoryItem[]> = {
      today: [],
      yesterday: [],
      earlier: [],
    };
    for (const item of history) {
      groups[getTimeGroup(item.timestamp)].push(item);
    }
    return groups;
  }, [history]);

  const entryById = useMemo(() => {
    const map = new Map<string, GrammarEntry>();
    for (const e of corpusEntries) map.set(e.id, e);
    return map;
  }, [corpusEntries]);

  return (
    <div className="space-y-5">
      {/* Smart Composer (NO <form> tag per MIRVA Rule 12) */}
      <section
        className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        {/* Single-row mode pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {modes.map((m) => {
            const active = modeHint === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onModeChange(m.id)}
                aria-pressed={active}
                className="min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-opacity whitespace-nowrap shrink-0"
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
        <div className="space-y-2">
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
            <div className="relative flex items-start gap-2">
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
              {query && (
                <button
                  type="button"
                  onClick={() => onQueryChange('')}
                  aria-label={s.home.clearBtn}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border hover:opacity-80"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--surface)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {liveHint && (
              <div
                className="mt-1.5 text-[11px] font-medium"
                style={{ color: 'var(--accent-text)' }}
              >
                {liveHint}
              </div>
            )}

            <div
              className="mt-2 flex items-center justify-between gap-2 pt-2 border-t"
              style={{ borderColor: 'var(--border)' }}
            >
              <button
                type="button"
                onClick={handlePaste}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:opacity-80 whitespace-nowrap"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{s.home.pasteBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => onAnalyze()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'var(--brand)' }}
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>{s.home.analyzeBtn}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Tab Workspace: السجل (default) | المحفوظات */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div
            className="inline-flex rounded-lg p-1 gap-1"
            style={{ backgroundColor: 'var(--surface-subtle)' }}
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === 'history'}
              onClick={() => {
                setWorkspaceTab('history');
                setConfirmClear(false);
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3.5 py-1 text-xs font-semibold transition-opacity whitespace-nowrap"
              style={{
                backgroundColor: workspaceTab === 'history' ? 'var(--surface)' : 'transparent',
                color: workspaceTab === 'history' ? 'var(--accent-text)' : 'var(--ink-secondary)',
              }}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'ar' ? 'السجل' : 'History'}</span>
              {history.length > 0 && (
                <span className="tabular-nums opacity-75">({history.length})</span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === 'saved'}
              onClick={() => {
                setWorkspaceTab('saved');
                setConfirmClear(false);
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3.5 py-1 text-xs font-semibold transition-opacity whitespace-nowrap"
              style={{
                backgroundColor: workspaceTab === 'saved' ? 'var(--surface)' : 'transparent',
                color: workspaceTab === 'saved' ? 'var(--accent-text)' : 'var(--ink-secondary)',
              }}
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'ar' ? 'المحفوظات' : 'Saved'}</span>
              {savedBookmarks.length > 0 && (
                <span className="tabular-nums opacity-75">({savedBookmarks.length})</span>
              )}
            </button>
          </div>

          {workspaceTab === 'history' && history.length > 0 && (
            confirmClear ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setConfirmClear(false);
                  }}
                  className="rounded-md px-2.5 py-1 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--danger)' }}
                >
                  {s.common.confirm}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-md border px-2.5 py-1 text-xs font-medium"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                >
                  {s.common.cancel}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1 text-xs font-medium hover:opacity-80"
                style={{ color: 'var(--danger)' }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{s.home.clearHistory}</span>
              </button>
            )
          )}
        </div>

        {workspaceTab === 'history' ? (
          history.length === 0 ? (
            <div
              className="rounded-xl border p-5 text-center text-xs leading-relaxed"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--surface)',
                color: 'var(--ink-secondary)',
              }}
            >
              {lang === 'ar'
                ? 'لا يوجد سجل بعد — اكتب جملة أو آية أو بيت شعر بالأعلى للبدء.'
                : 'No history yet — enter a sentence, verse, or poem above to start.'}
            </div>
          ) : (
            <div className="space-y-3">
              {(['today', 'yesterday', 'earlier'] as const).map((groupKey) => {
                const list = groupedHistory[groupKey];
                if (list.length === 0) return null;
                const groupLabel =
                  groupKey === 'today'
                    ? lang === 'ar'
                      ? 'اليوم'
                      : 'Today'
                    : groupKey === 'yesterday'
                    ? lang === 'ar'
                      ? 'أمس'
                      : 'Yesterday'
                    : lang === 'ar'
                    ? 'سابقاً'
                    : 'Earlier';

                return (
                  <div key={groupKey} className="space-y-1.5">
                    <div className="px-1 text-[11px] font-bold" style={{ color: 'var(--ink-muted)' }}>
                      {groupLabel}
                    </div>
                    <div
                      className="rounded-xl border divide-y overflow-hidden"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                    >
                      {list.map((item) => {
                        const dot = getSourceDotAndLabel(item, lang);
                        const wordCount = item.query.trim().split(/\s+/).filter(Boolean).length;
                        const isPinned =
                          (item.entryId ? savedKeySet.has(item.entryId) : false) ||
                          savedKeySet.has(item.query);
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                            style={{ borderColor: 'var(--border)' }}
                          >
                            <button
                              type="button"
                              onClick={() => onSelectHistory(item)}
                              className="min-w-0 flex-1 text-start space-y-0.5 hover:opacity-85"
                            >
                              <div className="text-sm font-medium truncate">{item.query}</div>
                              <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                                <span className="inline-flex items-center gap-1 font-semibold">
                                  <span
                                    className="h-2 w-2 rounded-full shrink-0"
                                    style={{ backgroundColor: dot.color }}
                                    aria-hidden="true"
                                  />
                                  <span>{dot.label}</span>
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">
                                  {lang === 'ar' ? `${wordCount} كلمة` : `${wordCount} words`}
                                </span>
                              </div>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onTogglePinHistory(item)}
                                aria-label={isPinned ? (lang === 'ar' ? 'إزالة من المحفوظات' : 'Remove bookmark') : (lang === 'ar' ? 'حفظ في المحفوظات' : 'Bookmark')}
                                className="flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-80"
                                style={{
                                  color: isPinned ? 'var(--accent-text)' : 'var(--ink-muted)',
                                }}
                              >
                                <Star
                                  className="h-4 w-4"
                                  fill={isPinned ? 'currentColor' : 'none'}
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteHistoryItem(item.id)}
                                aria-label={lang === 'ar' ? 'حذف من السجل' : 'Delete from history'}
                                className="flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-80"
                                style={{ color: 'var(--ink-muted)' }}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : savedBookmarks.length === 0 ? (
          <div
            className="rounded-xl border p-5 text-center text-xs leading-relaxed"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--surface)',
              color: 'var(--ink-secondary)',
            }}
          >
            {lang === 'ar'
              ? 'لا توجد نصوص محفوظة بعد — اضغط أيقونة النجمة على أي نتيجة لتثبيتها هنا.'
              : 'No saved items yet — tap the star icon on any result to pin it here.'}
          </div>
        ) : (
          <div
            className="rounded-xl border divide-y overflow-hidden"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          >
            {savedBookmarks.map((bm) => {
              const entry = entryById.get(bm.entryId);
              return (
                <div
                  key={bm.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (entry) {
                        onOpenEntry(entry);
                      } else if (bm.sublabel || bm.label) {
                        const text = bm.sublabel || bm.label;
                        onQueryChange(text);
                        onAnalyze(text, 'auto');
                      }
                    }}
                    className="min-w-0 flex-1 text-start space-y-0.5 hover:opacity-85"
                  >
                    <div className="text-sm font-semibold truncate">{bm.label}</div>
                    {bm.sublabel && bm.sublabel !== bm.label && (
                      <div className="text-xs truncate" style={{ color: 'var(--ink-secondary)' }}>
                        {bm.sublabel}
                      </div>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(bm)}
                    aria-label={`${s.library.remove} ${bm.label}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:opacity-80"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Lightweight Rotating Grammar Tip (دقيقة نحوية) */}
      {!tipDismissed && (
        <section
          className="rounded-xl border overflow-hidden"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--surface)',
          }}
        >
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
            <button
              type="button"
              aria-expanded={tipExpanded}
              onClick={() => setTipExpanded((v) => !v)}
              className="flex min-w-0 flex-1 items-center gap-2 text-start text-xs font-semibold"
            >
              <Lightbulb className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
              <span className="truncate">
                <span style={{ color: 'var(--accent-text)' }}>
                  {lang === 'ar' ? 'دقيقة نحوية: ' : 'Grammar Tip: '}
                </span>
                {lang === 'ar' ? tip.titleAr : tip.titleEn}
              </span>
              {tipExpanded ? (
                <ChevronUp className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setTipDismissed(true)}
              aria-label={s.common.close}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:opacity-80"
              style={{ color: 'var(--ink-muted)' }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          {tipExpanded && (
            <div
              className="border-t px-3.5 py-2.5 text-xs leading-relaxed"
              style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
            >
              {lang === 'ar' ? tip.bodyAr : tip.bodyEn}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
