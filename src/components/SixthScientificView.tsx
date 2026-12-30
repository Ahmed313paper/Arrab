import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Sparkles,
  BookOpenCheck,
  ArrowLeftRight,
  Brain,
  BookmarkCheck,
  Copy,
  Eye,
  CheckCircle2,
  XCircle,
  Star,
  Printer,
  ChevronLeft,
  AlertTriangle,
  Wand2,
} from 'lucide-react';
import { analyzeIstifham, type IstifhamAnalysisResult } from '../lib/engine/sixth/istifhamEngine';
import istifhamBankRaw from '../data/sixth/istifhamBank.json';

export const SIXTH_PORTAL_TITLE = 'بوابة السادس العلمي';
export const SIXTH_TAB_LABEL = 'السادس';

type SixthStation = 'parser' | 'curriculum' | 'pairs' | 'recall' | 'mistakes';

interface BankQuestion {
  id: string;
  year: string;
  round: string;
  topic: string;
  question: string;
  typeAnswer: string;
  roleAnswer: string;
  reasonAnswer: string;
  note: string;
}

const BANK_QUESTIONS = istifhamBankRaw as BankQuestion[];

const RECALL_STORAGE_KEY = 'arrab_sixth_recall_v1';

interface RecallState {
  correctIds: string[];
  wrongIds: string[];
  starredIds: string[];
}

function loadRecallState(): RecallState {
  try {
    const raw = localStorage.getItem(RECALL_STORAGE_KEY);
    if (!raw) return { correctIds: [], wrongIds: [], starredIds: [] };
    const parsed = JSON.parse(raw);
    return {
      correctIds: Array.isArray(parsed.correctIds) ? parsed.correctIds : [],
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      starredIds: Array.isArray(parsed.starredIds) ? parsed.starredIds : [],
    };
  } catch {
    return { correctIds: [], wrongIds: [], starredIds: [] };
  }
}

function saveRecallState(state: RecallState): void {
  try {
    localStorage.setItem(RECALL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Non-fatal
  }
}

const CURRICULUM_TOPICS_2026: Array<{ id: string; title: string; active: boolean }> = [
  { id: 'istifham', title: 'الاستفهام', active: true },
  { id: 'nafi', title: 'النفي', active: false },
  { id: 'taqdim', title: 'التقديم والتأخير', active: false },
  { id: 'tawkid', title: 'التوكيد', active: false },
  { id: 'nida', title: 'النداء', active: false },
  { id: 'taajjub', title: 'التعجب', active: false },
  { id: 'madh_dham', title: 'المدح والذم', active: false },
  { id: 'ard_tahdid', title: 'العرض والتحضيض', active: false },
  { id: 'tamanni_tarajji', title: 'التمني والترجي', active: false },
  { id: 'tahdhir_ighra', title: 'التحذير والإغراء', active: false },
];

const MINIMAL_PAIRS: Array<{
  id: string;
  title: string;
  leftText: string;
  leftLabel: string;
  leftReason: string;
  rightText: string;
  rightLabel: string;
  rightReason: string;
}> = [
  {
    id: 'mp_atayyab',
    title: 'ما الاستفهامية مقابل ما التعجبية',
    leftText: 'ما أَطْيَبُ الرُّبا؟',
    leftLabel: 'مبتدأ أو خبر مقدم جوازاً',
    leftReason: 'ضمّ «أطيبُ» يجعلها اسم تفضيل معرّف بالإضافة (استفهام).',
    rightText: 'ما أَطْيَبَ الرُّبا!',
    rightLabel: 'مبتدأ (تعجبية نكرة تامة)',
    rightReason: 'فتح «أطيبَ» يجعلها فعل تعجب قياسي.',
  },
  {
    id: 'mp_ayy_obj',
    title: 'استيفاء المفعول به في «أيّ»',
    leftText: 'أي قصيدة أنشدت؟',
    leftLabel: 'مفعول به مقدم وجوباً (منصوب)',
    leftReason: 'تلاه فعل متعدٍ لم يستوفِ مفعوله.',
    rightText: 'أي قصيدة أنشدتها؟',
    rightLabel: 'مبتدأ مرفوع بالضمة',
    rightReason: 'تلاه فعل متعدٍ استوفى مفعوله (الهاء).',
  },
  {
    id: 'mp_man_ahsan',
    title: 'مَنْ أَحْسَنُ (معرفة) vs مَنْ أَحْسَنَ (فعل)',
    leftText: 'مَنْ أَحْسَنُ النَّاسِ؟',
    leftLabel: 'مبتدأ أو خبر مقدم جوازاً',
    leftReason: 'تلاه اسم معرفة (اسم تفضيل مضاف).',
    rightText: 'مَنْ أَحْسَنَ لِلنَّاسِ؟',
    rightLabel: 'مبتدأ فقط',
    rightReason: 'تلاه فعل لازم ماضٍ.',
  },
  {
    id: 'mp_lima',
    title: 'لِما (الموصولة) مقابل لِمَ (الاستفهامية)',
    leftText: 'مُصَدِّقًا لِمَا مَعَهُمْ',
    leftLabel: 'اسم موصول (ثابتة الألف)',
    leftReason: 'تبقى ألف «ما» الموصولة بعد حرف الجر.',
    rightText: 'قُلْ فَلِمَ تَقْتُلُونَ',
    rightLabel: 'استفهامية مجرورة (حُذفت الألف)',
    rightReason: 'تُحذف ألف «ما» الاستفهامية وجوباً للتخفيف.',
  },
  {
    id: 'mp_hamza_pos',
    title: 'موضع المستفهم عنه بعد الهمزة',
    leftText: 'أَتسامحاً تبغي أم تعصّباً؟',
    leftLabel: 'صياغة صحيحة (تصوّر)',
    leftReason: 'وقع المستفهم عنه بعد الهمزة مباشرةً.',
    rightText: 'أَتبغي تسامحاً أم تعصّباً؟',
    rightLabel: 'خطأ موضعي',
    rightReason: 'وُضع الفعل بعد الهمزة بينما تعادل «أم» بين اسمَين.',
  },
  {
    id: 'mp_am_type',
    title: 'أم المنقطعة مع النفي vs أم المعادلة',
    leftText: 'أَفَلَا يَتَدَبَّرُونَ أَمْ عَلَى قُلُوبٍ أَقْفَالُهَا',
    leftLabel: 'تصديق (أم منقطعة)',
    leftReason: 'النفي يمنع مجيء «أم» المعادلة، فتكون بمعنى «بل».',
    rightText: 'أكان تراثاً ما تناولت أم كسباً',
    rightLabel: 'تصوّر (أم معادلة)',
    rightReason: 'همزة مثبتة مع «أم» المعادلة المتصلة.',
  },
  {
    id: 'mp_kam',
    title: 'كم الاستفهامية vs كم الخبرية',
    leftText: 'كم كتاباً قرأتَ؟',
    leftLabel: 'كم استفهامية (تمييز مفرد منصوب)',
    leftReason: 'يسأل بها عن عدد مجهول وتمييزها مفرد منصوب.',
    rightText: 'كم كتابٍ قرأتَ!',
    rightLabel: 'كم خبرية (تمييز مجرور)',
    rightReason: 'تدل على الكثرة وتمييزها مجرور بالإضافة أو «مِن».',
  },
];

const RECALL_TOPICS = [
  'الكل',
  'أنواع الاستفهام',
  'خصائص الهمزة',
  'إعراب المجموعة 1',
  'إعراب المجموعة 2',
  'إعراب المجموعة 3',
  'المجازي',
];

interface SixthScientificViewProps {
  onExit: () => void;
  onCopy: (text: string) => void;
}

export const SixthScientificView: React.FC<SixthScientificViewProps> = ({
  onExit,
  onCopy,
}) => {
  const [station, setStation] = useState<SixthStation>('parser');
  const [showHalo, setShowHalo] = useState(true);

  // Station 1 — Instant Parser state
  const [inputText, setInputText] = useState('');
  const [parsed, setParsed] = useState<IstifhamAnalysisResult | null>(null);

  // Station 4/5 — Active Recall & Mistakes state
  const [recall, setRecall] = useState<RecallState>(() => loadRecallState());
  const [topicFilter, setTopicFilter] = useState<string>('الكل');
  const [onlyMistakesQuiz, setOnlyMistakesQuiz] = useState(false);
  const [recallIndex, setRecallIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [scratchpad, setScratchpad] = useState('');

  // Dismiss Focus Halo overlay after animation completes
  useEffect(() => {
    const t = window.setTimeout(() => setShowHalo(false), 1250);
    return () => window.clearTimeout(t);
  }, []);

  const updateRecall = (next: RecallState) => {
    setRecall(next);
    saveRecallState(next);
  };

  const runParse = (overrideText?: string) => {
    const target = (overrideText ?? inputText).trim();
    if (!target) return;
    if (overrideText !== undefined) setInputText(overrideText);
    setParsed(analyzeIstifham(target));
  };

  const openInParser = (example: string) => {
    setStation('parser');
    setInputText(example);
    setParsed(analyzeIstifham(example));
  };

  // Active Recall filtered deck
  const recallDeck = useMemo(() => {
    return BANK_QUESTIONS.filter((q) => {
      if (onlyMistakesQuiz && !recall.wrongIds.includes(q.id) && !recall.starredIds.includes(q.id)) {
        return false;
      }
      if (topicFilter !== 'الكل' && q.topic !== topicFilter) return false;
      return true;
    });
  }, [onlyMistakesQuiz, recall.starredIds, recall.wrongIds, topicFilter]);

  const currentQuestion = recallDeck[recallIndex % Math.max(1, recallDeck.length)] || null;

  const markAnswer = (id: string, isCorrect: boolean) => {
    const correctIds = new Set(recall.correctIds);
    const wrongIds = new Set(recall.wrongIds);
    if (isCorrect) {
      correctIds.add(id);
      wrongIds.delete(id);
    } else {
      wrongIds.add(id);
      correctIds.delete(id);
    }
    updateRecall({
      ...recall,
      correctIds: Array.from(correctIds),
      wrongIds: Array.from(wrongIds),
    });
  };

  const toggleStar = (id: string) => {
    const starredIds = new Set(recall.starredIds);
    if (starredIds.has(id)) starredIds.delete(id);
    else starredIds.add(id);
    updateRecall({ ...recall, starredIds: Array.from(starredIds) });
  };

  const mistakeItems = useMemo(() => {
    const idSet = new Set([...recall.wrongIds, ...recall.starredIds]);
    return BANK_QUESTIONS.filter((q) => {
      if (!idSet.has(q.id)) return false;
      if (topicFilter !== 'الكل' && q.topic !== topicFilter) return false;
      return true;
    });
  }, [recall.starredIds, recall.wrongIds, topicFilter]);

  const stations: Array<{ id: SixthStation; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'parser', label: 'المحلّل', icon: Sparkles },
    { id: 'curriculum', label: 'المنهج', icon: BookOpenCheck },
    { id: 'pairs', label: 'التوائم', icon: ArrowLeftRight },
    { id: 'recall', label: 'الوزاريات', icon: Brain },
    { id: 'mistakes', label: 'أخطائي', icon: BookmarkCheck },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
      dir="rtl"
    >
      {/* Non-blocking Focus Halo Entrance Animation */}
      {showHalo && <div className="sixth-focus-halo no-print" aria-hidden="true" />}

      {/* Dedicated RTL Top Focus Header: Title RIGHT, Exit Arrow LEFT */}
      <header
        className="shrink-0 z-30 border-b no-print"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          paddingTop: 'env(safe-area-inset-top)',
        }}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 w-full px-4 sm:px-6 h-14">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-base sm:text-lg font-bold truncate" style={{ color: 'var(--accent-text)' }}>
              {SIXTH_PORTAL_TITLE}
            </h1>
            <span
              className="hidden sm:inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
            >
              وضع التركيز
            </span>
          </div>
          <button
            type="button"
            onClick={onExit}
            aria-label="الخروج من بوابة السادس العلمي"
            className="flex min-w-[40px] min-h-[40px] items-center justify-center rounded-full border shrink-0 transition-opacity hover:opacity-80"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Clean 5-Station Internal Switcher */}
        <div className="mx-auto max-w-5xl px-4 sm:px-6 pb-2.5 flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar">
          {stations.map((st) => {
            const Icon = st.icon;
            const active = station === st.id;
            const badge = st.id === 'mistakes' ? recall.wrongIds.length + recall.starredIds.filter((x) => !recall.wrongIds.includes(x)).length : 0;
            return (
              <button
                key={st.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStation(st.id);
                  if (st.id !== 'recall') setOnlyMistakesQuiz(false);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity"
                style={{
                  backgroundColor: active ? 'var(--brand)' : 'var(--surface-subtle)',
                  color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                }}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{st.label}</span>
                {badge > 0 && (
                  <span
                    className="rounded-full px-1.5 text-[10px] tabular-nums"
                    style={{
                      backgroundColor: active ? 'rgba(255,255,255,0.22)' : 'var(--brand-soft)',
                      color: active ? '#FFFFFF' : 'var(--accent-text)',
                    }}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Scrollable Workspace */}
      <main
        className="flex-1 min-h-0 overflow-y-auto overflow-x-clip no-scrollbar"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        <div className="mx-auto max-w-3xl px-4 sm:px-6 py-5 pb-14 space-y-5">
          {/* ── STATION 1: Instant Ministerial Parser ── */}
          {station === 'parser' && (
            <div className="space-y-4">
              <div
                className="rounded-2xl border p-4 space-y-3"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <label htmlFor="sixth-input" className="text-xs font-bold" style={{ color: 'var(--ink-secondary)' }}>
                  الصق سؤالاً وزارياً أو آية أو بيت شعر (يُنظَّف تلقائياً من عبارات «قال تعالى» / «ما إعراب»):
                </label>
                <textarea
                  id="sixth-input"
                  rows={3}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData('text');
                    if (pasted) {
                      window.setTimeout(() => runParse(pasted), 0);
                    }
                  }}
                  placeholder="مثال: قال الشاعر: يا دار ما فعلت بك الأيام..."
                  className="w-full rounded-xl border p-3 font-reading text-xl leading-relaxed bg-transparent focus:outline-none selectable-text"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => runParse()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: 'var(--brand)' }}
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>حلّل وزارياً</span>
                  </button>
                  {inputText && (
                    <button
                      type="button"
                      onClick={() => {
                        setInputText('');
                        setParsed(null);
                      }}
                      className="min-h-[44px] rounded-xl border px-4 py-2 text-xs font-semibold"
                      style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                    >
                      مسح
                    </button>
                  )}
                </div>

                {/* Quick sample chips */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    'أَتسامحاً تبغي أم تعصّباً',
                    'يا دار ما فعلت بك الأيام',
                    'ماذا نؤمل في اليراع',
                    'أَفَمَن يَمْشِي مُكِبًّا عَلَى وَجْهِهِ أَهْدَى أَمَّن يَمْشِي سَوِيًّا',
                    'كَيْفَ كَانَ عَاقِبَةُ الْمُفْسِدِينَ',
                  ].map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => openInParser(ex)}
                      className="min-h-[32px] rounded-full border px-3 py-1 text-xs font-medium hover:opacity-85"
                      style={{
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--bg)',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>

              {parsed && (
                <div className="space-y-4">
                  {/* Removed Wrappers Notice */}
                  {parsed.removedWrappers.length > 0 && (
                    <div
                      className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold"
                      style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                    >
                      <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تم تنظيف: {parsed.removedWrappers.join(' · ')}</span>
                    </div>
                  )}

                  {/* One-Tap Disambiguation Bar */}
                  {parsed.ambiguityChoices.length > 0 && (
                    <div
                      className="rounded-xl border p-3.5 space-y-2"
                      style={{ borderColor: 'var(--brand-soft-border)', backgroundColor: 'var(--brand-soft)' }}
                    >
                      <div className="text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
                        اختر التشكيل المقصود لإعادة التحليل فوراً:
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {parsed.ambiguityChoices.map((ch) => (
                          <button
                            key={ch.label}
                            type="button"
                            onClick={() => runParse(ch.voweledForm)}
                            className="rounded-xl border px-3 py-2 text-xs text-start transition-opacity hover:opacity-90"
                            style={{
                              borderColor: 'var(--border)',
                              backgroundColor: 'var(--surface)',
                              color: 'var(--ink)',
                            }}
                          >
                            <div className="font-bold">{ch.label}</div>
                            <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                              {ch.hint}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Official Ministerial Answer Card */}
                  <div
                    className="rounded-2xl border p-5 space-y-4"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
                      <div className="space-y-1">
                        <div className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                          {parsed.groupLabel} · الأداة: <strong style={{ color: 'var(--accent-text)' }}>{parsed.targetTool}</strong>
                        </div>
                        <p className="font-reading text-2xl leading-relaxed">{parsed.cleanedText}</p>
                      </div>
                      <span
                        className="rounded-full px-3 py-1 text-xs font-bold shrink-0"
                        style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                      >
                        {parsed.typeLabel}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                        المحل الإعرابي
                      </div>
                      <div className="text-base font-bold">{parsed.primaryRole}</div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {parsed.caseAndSign}
                      </p>
                    </div>

                    {/* Highlighted Official Reason Box */}
                    <div
                      className="rounded-xl p-3.5 space-y-1"
                      style={{ backgroundColor: 'var(--brand-soft)' }}
                    >
                      <div className="text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
                        السبب الوزاري المعتمد
                      </div>
                      <p className="text-sm font-semibold leading-relaxed">{parsed.ministerialReason}</p>
                    </div>

                    {parsed.semantics && (
                      <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                        <strong style={{ color: 'var(--ink)' }}>الدلالة: </strong>
                        {parsed.semantics}
                      </div>
                    )}

                    {/* Hamza Properties & Hal Swap */}
                    {parsed.hamzaPropertyLabels.length > 0 && (
                      <div className="border-t pt-3 space-y-2" style={{ borderColor: 'var(--border)' }}>
                        <div className="text-xs font-bold" style={{ color: 'var(--ink-secondary)' }}>
                          خصائص الهمزة
                        </div>
                        <ul className="space-y-1 text-xs">
                          {parsed.hamzaPropertyLabels.map((lbl, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--accent-text)' }} />
                              <span>{lbl}</span>
                            </li>
                          ))}
                        </ul>
                        {parsed.halSwapReason && (
                          <div className="text-xs rounded-lg px-3 py-2" style={{ backgroundColor: 'var(--bg)', color: 'var(--ink-secondary)' }}>
                            <strong style={{ color: parsed.canSwapWithHal ? 'var(--ok)' : 'var(--warn)' }}>
                              {parsed.canSwapWithHal ? 'يجوز الاستبدال بـ هل: ' : 'يمتنع الاستبدال بـ هل: '}
                            </strong>
                            {parsed.halSwapReason}
                          </div>
                        )}
                      </div>
                    )}

                    {parsed.answerLettersNote && (
                      <div className="text-xs" style={{ color: 'var(--ok)' }}>
                        {parsed.answerLettersNote}
                      </div>
                    )}

                    {parsed.validAlternatives.length > 0 && (
                      <div className="border-t pt-3 space-y-1 text-xs" style={{ borderColor: 'var(--border)' }}>
                        <div className="font-bold" style={{ color: 'var(--ink-secondary)' }}>
                          الأوجه الجائزة وزارياً:
                        </div>
                        {parsed.validAlternatives.map((alt, idx) => (
                          <p key={idx} style={{ color: 'var(--ink-secondary)' }}>• {alt}</p>
                        ))}
                      </div>
                    )}

                    {parsed.overlappingStyles.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--warn)' }} aria-hidden="true" />
                        <span style={{ color: 'var(--ink-secondary)' }}>تداخل أساليب:</span>
                        {parsed.overlappingStyles.map((st) => (
                          <span key={st} className="rounded-md px-2 py-0.5 font-semibold" style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}>
                            {st}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onCopy(
                            `[بلاغ السادس العلمي]\nالسؤال: ${parsed.cleanedText}\nالنوع: ${parsed.typeLabel}\nالإعراب: ${parsed.primaryRole}\nالسبب: ${parsed.ministerialReason}`
                          )
                        }
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:opacity-85"
                        style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>نسخ بلاغ عن خطأ</span>
                      </button>
                    </div>
                  </div>

                  {/* Minimal Pair Hint Card */}
                  {parsed.minimalPairHint && (
                    <div
                      className="rounded-xl border p-4 space-y-1.5"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                    >
                      <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
                        <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>التوأم الخادع</span>
                      </div>
                      <p className="font-reading text-lg font-bold">{parsed.minimalPairHint.twin}</p>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {parsed.minimalPairHint.difference}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── STATION 2: 10 Curriculum Topics & Quick Decision Map ── */}
          {station === 'curriculum' && (
            <div className="space-y-5">
              <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {CURRICULUM_TOPICS_2026.map((topic) => (
                  <div
                    key={topic.id}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0"
                    style={{
                      borderColor: topic.active ? 'var(--brand)' : 'var(--border)',
                      backgroundColor: topic.active ? 'var(--brand-soft)' : 'var(--surface)',
                      color: topic.active ? 'var(--accent-text)' : 'var(--ink-muted)',
                    }}
                  >
                    <span>{topic.title}</span>
                    {!topic.active && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ backgroundColor: 'var(--surface-subtle)' }}>
                        قريباً
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div
                className="rounded-2xl border p-5 space-y-4"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <h2 className="text-base font-bold">خريطة القرار السريعة — أسلوب الاستفهام</h2>
                <div className="space-y-3">
                  {[
                    {
                      step: '1',
                      title: 'تحديد الدلالة',
                      desc: 'هل الاستفهام حقيقي (تصديق / تصوّر) أم مجازي (نفي ضمني / تعجب)؟',
                      example: 'هل يشفي من الموت الدواء',
                    },
                    {
                      step: '2',
                      title: 'تحديد المستفهم عنه وخصائص الهمزة',
                      desc: 'افحص النفي، الصدارة على العطف، أم المعادلة، الشرط، إنّ، أو حذف الهمزة للتخفيف.',
                      example: 'أَوَلَمْ ترَ أن الحوادث أهلكت إرماً',
                    },
                    {
                      step: '3',
                      title: 'فحص ما قبل الأداة ثم ما تلاها',
                      desc: 'حرف جر / اسم نكرة مضاف ← جر؛ ثم افحص المعرفة، النكرة، اللازم، المتعدي المستوفي أو غير المستوفي، الناقص، المبني للمجهول.',
                      example: 'يا دار ما فعلت بك الأيام',
                    },
                    {
                      step: '4',
                      title: 'اختيار القاعدة وإبراز السبب الوزاري',
                      desc: 'انتبه لجواز التقديم في المجموعة (1) ووجوب التقديم في المجموعة (2)، وإعراب الحدث مفعولاً مطلقاً في (أيّ / كم).',
                      example: 'وَسَيَعْلَمُ الَّذِينَ ظَلَمُوا أَيَّ مُنقَلَبٍ يَنقَلِبُونَ',
                    },
                  ].map((row) => (
                    <div
                      key={row.step}
                      className="rounded-xl border p-3.5 space-y-2"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: 'var(--brand)' }}
                        >
                          {row.step}
                        </span>
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="text-sm font-bold">{row.title}</div>
                          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                            {row.desc}
                          </p>
                          <button
                            type="button"
                            onClick={() => openInParser(row.example)}
                            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold hover:opacity-80"
                            style={{ color: 'var(--accent-text)' }}
                          >
                            <span className="font-reading text-base">{row.example}</span>
                            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── STATION 3: Minimal Pairs Bank ── */}
          {station === 'pairs' && (
            <div className="space-y-3.5">
              {MINIMAL_PAIRS.map((mp) => (
                <div
                  key={mp.id}
                  className="rounded-2xl border p-4 space-y-3"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <div className="text-sm font-bold" style={{ color: 'var(--accent-text)' }}>
                    {mp.title}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => openInParser(mp.leftText)}
                      className="rounded-xl border p-3.5 text-start space-y-1.5 transition-opacity hover:opacity-85"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                    >
                      <div className="font-reading text-lg font-bold">{mp.leftText}</div>
                      <div className="text-xs font-semibold" style={{ color: 'var(--ok)' }}>
                        {mp.leftLabel}
                      </div>
                      <div className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {mp.leftReason}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => openInParser(mp.rightText)}
                      className="rounded-xl border p-3.5 text-start space-y-1.5 transition-opacity hover:opacity-85"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                    >
                      <div className="font-reading text-lg font-bold">{mp.rightText}</div>
                      <div className="text-xs font-semibold" style={{ color: 'var(--warn)' }}>
                        {mp.rightLabel}
                      </div>
                      <div className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {mp.rightReason}
                      </div>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── STATION 4: Active Recall Ministerial Bank (Zero Spoilers!) ── */}
          {station === 'recall' && (
            <div className="space-y-4">
              {/* Topic filter */}
              <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar">
                {RECALL_TOPICS.map((tp) => {
                  const active = topicFilter === tp;
                  return (
                    <button
                      key={tp}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setTopicFilter(tp);
                        setRecallIndex(0);
                        setRevealed(false);
                        setScratchpad('');
                      }}
                      className="min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0"
                      style={{
                        backgroundColor: active ? 'var(--brand)' : 'var(--surface-subtle)',
                        color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                      }}
                    >
                      {tp}
                    </button>
                  );
                })}
              </div>

              {onlyMistakesQuiz && (
                <div className="flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-semibold" style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}>
                  <span>وضع الاختبار في أخطائي والمميّزة بنجمة فقط</span>
                  <button type="button" onClick={() => setOnlyMistakesQuiz(false)} className="underline">
                    عرض الكل
                  </button>
                </div>
              )}

              {currentQuestion ? (
                <div
                  className="rounded-2xl border p-5 space-y-4"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  {/* Meta bar: Year / Round + Star */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className="rounded-full px-2.5 py-0.5 font-semibold"
                        style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                      >
                        {currentQuestion.year} / {currentQuestion.round}
                      </span>
                      <span style={{ color: 'var(--ink-muted)' }}>{currentQuestion.topic}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                        {(recallIndex % recallDeck.length) + 1}/{recallDeck.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleStar(currentQuestion.id)}
                        aria-label="حفظ في دفتر أخطائي"
                        className="flex h-9 w-9 items-center justify-center rounded-full border"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <Star
                          className="h-4 w-4"
                          style={{
                            color: recall.starredIds.includes(currentQuestion.id) ? '#F59E0B' : 'var(--ink-muted)',
                            fill: recall.starredIds.includes(currentQuestion.id) ? '#F59E0B' : 'none',
                          }}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </div>

                  {/* Question Text ONLY (zero spoilers!) */}
                  <p className="font-reading text-2xl sm:text-3xl leading-[1.9] text-center py-4">
                    {currentQuestion.question}
                  </p>

                  {/* Optional Scratchpad */}
                  {!revealed && (
                    <textarea
                      rows={2}
                      value={scratchpad}
                      onChange={(e) => setScratchpad(e.target.value)}
                      placeholder="اكتب إجابتك هنا أو فكّر بها ذهنياً..."
                      className="w-full rounded-xl border p-3 text-sm bg-transparent focus:outline-none selectable-text"
                      style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
                    />
                  )}

                  {/* Reveal Button (Answer is 100% hidden until tapped!) */}
                  {!revealed ? (
                    <button
                      type="button"
                      onClick={() => setRevealed(true)}
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                      style={{ backgroundColor: 'var(--brand)' }}
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      <span>عرض الجواب والسبب الوزاري</span>
                    </button>
                  ) : (
                    <div className="space-y-4 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                      <div className="space-y-1.5 text-sm">
                        <div>
                          <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>الأسلوب: </span>
                          <strong>{currentQuestion.typeAnswer}</strong>
                        </div>
                        <div>
                          <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>المحل الإعرابي: </span>
                          <strong>{currentQuestion.roleAnswer}</strong>
                        </div>
                      </div>

                      <div className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: 'var(--brand-soft)' }}>
                        <div className="text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
                          السبب الوزاري
                        </div>
                        <p className="text-sm font-semibold">{currentQuestion.reasonAnswer}</p>
                      </div>

                      {currentQuestion.note && (
                        <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                          ملاحظة: {currentQuestion.note}
                        </p>
                      )}

                      {/* Self-rating buttons */}
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            markAnswer(currentQuestion.id, true);
                            setRevealed(false);
                            setScratchpad('');
                            setRecallIndex((i) => i + 1);
                          }}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
                          style={{ borderColor: 'var(--ok)', backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>أصبتُ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            markAnswer(currentQuestion.id, false);
                            setRevealed(false);
                            setScratchpad('');
                            setRecallIndex((i) => i + 1);
                          }}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
                          style={{ borderColor: 'var(--danger)', backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>أخطأتُ</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border p-6 text-center text-sm" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)', color: 'var(--ink-secondary)' }}>
                  لا توجد أسئلة مطابقة لهذا الفلتر حالياً.
                </div>
              )}

              {/* Compact Progress Footer */}
              <div className="flex items-center justify-center gap-6 text-xs tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                <span>أصبتُ: <strong style={{ color: 'var(--ok)' }}>{recall.correctIds.length}</strong></span>
                <span>أخطأتُ: <strong style={{ color: 'var(--danger)' }}>{recall.wrongIds.length}</strong></span>
                <span>مميّز بنجمة: <strong>{recall.starredIds.length}</strong></span>
              </div>
            </div>
          )}

          {/* ── STATION 5: Mistakes & Starred Notebook (A4 Printable) ── */}
          {station === 'mistakes' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                <h2 className="text-base font-bold">دفتر أخطائي ليلة الامتحان</h2>
                <div className="flex items-center gap-2">
                  {mistakeItems.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setOnlyMistakesQuiz(true);
                          setRecallIndex(0);
                          setRevealed(false);
                          setStation('recall');
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white"
                        style={{ backgroundColor: 'var(--brand)' }}
                      >
                        <Brain className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>اختبرني في أخطائي فقط</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold"
                        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>طباعة A4</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {mistakeItems.length === 0 ? (
                <div
                  className="rounded-xl border p-6 text-center text-sm"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)', color: 'var(--ink-secondary)' }}
                >
                  دفترك نظيف حالياً. أي سؤال تختاره بـ«أخطأتُ» أو تميّزه بنجمة في بنك الوزاريات سيُحفظ هنا تلقائياً لمراجعة ليلة الامتحان.
                </div>
              ) : (
                <div className="space-y-3">
                  {mistakeItems.map((q) => (
                    <div
                      key={q.id}
                      className="rounded-xl border p-4 space-y-2"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                          {q.year} / {q.round} · {q.topic}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleStar(q.id)}
                          aria-label="إزالة/إضافة نجمة"
                          className="no-print"
                        >
                          <Star
                            className="h-4 w-4"
                            style={{
                              color: recall.starredIds.includes(q.id) ? '#F59E0B' : 'var(--ink-muted)',
                              fill: recall.starredIds.includes(q.id) ? '#F59E0B' : 'none',
                            }}
                          />
                        </button>
                      </div>
                      <p className="font-reading text-xl font-bold">{q.question}</p>
                      <div className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        <strong style={{ color: 'var(--ink)' }}>{q.typeAnswer} — {q.roleAnswer}. </strong>
                        {q.reasonAnswer}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
