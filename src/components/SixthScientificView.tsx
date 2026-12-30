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
  Search,
  X,
} from 'lucide-react';
import { analyzeIstifham, type IstifhamAnalysisResult } from '../lib/engine/sixth/istifhamEngine';
import { analyzeNafi, hasNafiCue, type NafiAnalysisResult } from '../lib/engine/sixth/nafiEngine';
import istifhamBankRaw from '../data/sixth/istifhamBank.json';
import nafiBankRaw from '../data/sixth/nafiBank.json';

export const SIXTH_PORTAL_TITLE = 'بوابة السادس العلمي';
export const SIXTH_TAB_LABEL = 'السادس';

type SixthStation = 'parser' | 'curriculum' | 'pairs' | 'recall' | 'mistakes';

type BankTopic = 'istifham' | 'nafi';
type ParserTopic = 'auto' | 'istifham' | 'nafi';

interface BankQuestion {
  id: string;
  category: string;
  years: string[];
  text: string;
  question: string;
  answer: string;
  topic?: BankTopic;
}

const ISTIFHAM_QUESTIONS: BankQuestion[] = (istifhamBankRaw as BankQuestion[]).map((q) => ({ ...q, topic: 'istifham' }));
const NAFI_QUESTIONS: BankQuestion[] = (nafiBankRaw as BankQuestion[]).map((q) => ({ ...q, topic: 'nafi' }));
const ALL_BANK_QUESTIONS: BankQuestion[] = [...ISTIFHAM_QUESTIONS, ...NAFI_QUESTIONS];
const PAGE_SIZE = 20;

function normalizeForSearch(s: string): string {
  return s
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
}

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
  { id: 'nafi', title: 'النفي', active: true },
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
  topic?: BankTopic;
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
    topic: 'istifham' as BankTopic,
    title: 'كم الاستفهامية vs كم الخبرية',
    leftText: 'كم كتاباً قرأتَ؟',
    leftLabel: 'كم استفهامية (تمييز مفرد منصوب)',
    leftReason: 'يسأل بها عن عدد مجهول وتمييزها مفرد منصوب.',
    rightText: 'كم كتابٍ قرأتَ!',
    rightLabel: 'كم خبرية (تمييز مجرور)',
    rightReason: 'تدل على الكثرة وتمييزها مجرور بالإضافة أو «مِن».',
  },
  {
    id: 'mp_nafi_lamma',
    topic: 'nafi' as BankTopic,
    title: 'لمّا النافية الجازمة vs لمّا الحينية',
    leftText: 'بَل لَّمَّا يَذُوقُوا عَذَابِ',
    leftLabel: 'نافية جازمة (مضارع)',
    leftReason: 'دخلت على مضارع فتقلبه للماضي المتصل بالحاضر.',
    rightText: 'لَمّا جاءَ الطالبُ أكرمتُه',
    rightLabel: 'حينية شرطية (ماضٍ)',
    rightReason: 'دخلت على فعل ماضٍ فهي بمعنى «حين» وليست نافية.',
  },
  {
    id: 'mp_nafi_la_types',
    topic: 'nafi' as BankTopic,
    title: 'لا المعترضة vs الزائدة للتوكيد vs العاطفة',
    leftText: 'ما طلبتُ السوءَ ولا الكذبَ',
    leftLabel: 'زائدة للتوكيد',
    leftReason: 'سُبقت بنفي واقترنت بالواو وتلاها مفرد.',
    rightText: 'أحبُّ الصدقَ لا الكذبَ',
    rightLabel: 'عاطفة',
    rightReason: 'سُبقت بمثبت بلا واو؛ وتثبت الحكم لما قبلها.',
  },
  {
    id: 'mp_nafi_la_jins',
    topic: 'nafi' as BankTopic,
    title: 'لا النافية للجنس (مفرد vs شبيه بالمضاف vs مهملة)',
    leftText: 'لَا رَيْبَ فِيهِ',
    leftLabel: 'مفرد مبني على الفتح',
    leftReason: 'اسمها نكرة مفرد مبني والخبر محذوف جوازاً (موجود).',
    rightText: 'لا الخيرُ مكتملٌ ولا الشرُّ',
    rightLabel: 'مهملة (معرفة)',
    rightReason: 'دخلت على اسم معرفة فأُهملت ووجب تكرارها.',
  },
  {
    id: 'mp_nafi_ghayr',
    topic: 'nafi' as BankTopic,
    title: 'غير (اسم نفي) vs غير (اسم استثناء)',
    leftText: 'هذه مناقشةٌ غيرُ علميةٍ',
    leftLabel: 'اسم نفي',
    leftReason: 'لا يصح استبدالها بـ (إلّا)؛ تُعرب حسب موقعها.',
    rightText: 'لا تناقش غيرَ العقلاء',
    rightLabel: 'اسم استثناء',
    rightReason: 'تصح بمعنى (إلّا) لإخراج ما بعدها من الحكم.',
  },
  {
    id: 'mp_nafi_ma',
    topic: 'nafi' as BankTopic,
    title: 'ما الحجازية vs ما المهملة',
    leftText: 'مَا هَٰذَا بَشَرًا',
    leftLabel: 'حجازية (عاملة عمل ليس)',
    leftReason: 'تقدّم اسمها ولم ينتقض نفيها بـ (إلّا).',
    rightText: 'وَمَا مُحَمَّدٌ إِلَّا رَسُولٌ',
    rightLabel: 'مهملة (انتقاض بـ إلّا)',
    rightReason: 'أُهملت لانتقاض نفيها بـ (إلّا) فارتفع الخبر.',
  },
  {
    id: 'mp_nafi_lam',
    topic: 'nafi' as BankTopic,
    title: 'لام الجحود vs لام التوكيد المزحلقة',
    leftText: 'وَمَا كَانَ اللَّهُ لِيُضِيعَ إِيمَانَكُمْ',
    leftLabel: 'لام الجحود (توكيد النفي)',
    leftReason: 'مكسورة بعد كون منفي، وخبر كان محذوف «مريداً».',
    rightText: 'إِنَّ اللَّهَ بِالنَّاسِ لَرَءُوفٌ',
    rightLabel: 'لام التوكيد المزحلقة',
    rightReason: 'مفتوحة في جملة (إنّ) المثبتة وليست لتوكيد النفي.',
  },
];

const ISTIFHAM_RECALL_TOPICS = [
  'الكل',
  'تصديق وتصور',
  'خصائص الهمزة',
  'المجموعة الأولى',
  'المجموعة الثانية',
  'المجموعة الثالثة',
  'الأسماء مجتمعة',
  'الصياغة',
  'المجازي',
];

const NAFI_RECALL_TOPICS = [
  'الكل',
  'غير',
  'ليس',
  'لاتَ',
  'لم ولمّا ولن ولام الجحود',
  'أنواع ما',
  'أنواع إنْ',
  'أنواع لا',
  'النفي الضمني والفروق',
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
  const [parserTopic, setParserTopic] = useState<ParserTopic>('auto');
  const [parsed, setParsed] = useState<IstifhamAnalysisResult | null>(null);
  const [parsedNafi, setParsedNafi] = useState<NafiAnalysisResult | null>(null);

  // Station 2 — Curriculum topic switcher
  const [curriculumTopic, setCurriculumTopic] = useState<BankTopic>('istifham');

  // Station 3 — Pairs filter
  const [pairsFilter, setPairsFilter] = useState<'all' | BankTopic>('all');

  // Station 4/5 — Active Recall & Mistakes state
  const [bankTopic, setBankTopic] = useState<BankTopic>('istifham');
  const [recall, setRecall] = useState<RecallState>(() => loadRecallState());
  const [topicFilter, setTopicFilter] = useState<string>('الكل');
  const [recallSearch, setRecallSearch] = useState<string>('');
  const [onlyMistakesQuiz, setOnlyMistakesQuiz] = useState(false);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Dismiss Focus Halo overlay after animation completes
  useEffect(() => {
    const t = window.setTimeout(() => setShowHalo(false), 1250);
    return () => window.clearTimeout(t);
  }, []);

  const updateRecall = (next: RecallState) => {
    setRecall(next);
    saveRecallState(next);
  };

  const resolveParserTopic = (text: string, mode: ParserTopic): BankTopic => {
    if (mode !== 'auto') return mode;
    const hasQ = text.includes('؟') || /(^|\s)(هل|أ|كيف|متى|أين|أيان|أنى|ماذا|من ذا|أي)(\s|$)/.test(text);
    const hasN = hasNafiCue(text);
    if (hasN && !hasQ) return 'nafi';
    return 'istifham';
  };

  const runParse = (overrideText?: string, forceMode?: ParserTopic) => {
    const target = (overrideText ?? inputText).trim();
    if (!target) return;
    if (overrideText !== undefined) setInputText(overrideText);
    const mode = resolveParserTopic(target, forceMode ?? parserTopic);
    if (mode === 'nafi') {
      const nRes = analyzeNafi(target);
      setParsedNafi(nRes);
      setParsed(null);
    } else {
      const iRes = analyzeIstifham(target);
      if (hasNafiCue(target) && !iRes.overlappingStyles.includes('نفي')) {
        iRes.overlappingStyles = [...iRes.overlappingStyles, 'نفي'];
      }
      setParsed(iRes);
      setParsedNafi(null);
    }
  };

  const openInParser = (example: string, mode?: BankTopic) => {
    setStation('parser');
    if (mode) setParserTopic(mode);
    setInputText(example);
    runParse(example, mode ?? parserTopic);
  };

  const activeBank = onlyMistakesQuiz ? ALL_BANK_QUESTIONS : bankTopic === 'nafi' ? NAFI_QUESTIONS : ISTIFHAM_QUESTIONS;
  const activeSubTopics = bankTopic === 'nafi' ? NAFI_RECALL_TOPICS : ISTIFHAM_RECALL_TOPICS;

  // Active Recall filtered deck
  const recallDeck = useMemo(() => {
    const qNorm = normalizeForSearch(recallSearch.trim());
    return activeBank.filter((q) => {
      if (onlyMistakesQuiz && !recall.wrongIds.includes(q.id) && !recall.starredIds.includes(q.id)) {
        return false;
      }
      if (!onlyMistakesQuiz && topicFilter !== 'الكل' && q.category !== topicFilter) return false;
      if (qNorm) {
        const hay = normalizeForSearch(`${q.text} ${q.question} ${q.years.join(' ')} ${q.category}`);
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });
  }, [activeBank, onlyMistakesQuiz, recall.starredIds, recall.wrongIds, recallSearch, topicFilter]);

  const visibleDeck = useMemo(() => recallDeck.slice(0, visibleCount), [recallDeck, visibleCount]);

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
    return ALL_BANK_QUESTIONS.filter((q) => idSet.has(q.id));
  }, [recall.starredIds, recall.wrongIds]);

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

        {/* 5-Station Equal Grid Switcher (matches BottomNav height & style) */}
        <nav
          aria-label="محطات بوابة السادس العلمي"
          className="grid grid-cols-5 w-full border-t"
          style={{ borderColor: 'var(--border)' }}
        >
          {stations.map((st) => {
            const Icon = st.icon;
            const active = station === st.id;
            const badge =
              st.id === 'mistakes'
                ? recall.wrongIds.length + recall.starredIds.filter((x) => !recall.wrongIds.includes(x)).length
                : 0;
            return (
              <button
                key={st.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStation(st.id);
                  if (st.id !== 'recall') setOnlyMistakesQuiz(false);
                }}
                className="flex min-h-[64px] h-16 sm:h-[68px] flex-col items-center justify-center gap-1 px-0.5 py-2 text-[11px] font-medium transition-opacity"
                style={{
                  color: active ? 'var(--accent-text)' : 'var(--ink-secondary)',
                }}
              >
                <span
                  className="relative flex h-7 w-10 items-center justify-center rounded-lg transition-opacity"
                  style={{
                    backgroundColor: active ? 'var(--brand-soft)' : 'transparent',
                  }}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {badge > 0 && (
                    <span
                      className="absolute -top-1 -left-1.5 min-w-[16px] h-4 rounded-full px-1 flex items-center justify-center text-[9px] font-bold text-white tabular-nums leading-none"
                      style={{ backgroundColor: 'var(--brand)' }}
                    >
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </span>
                <span className="truncate whitespace-nowrap leading-none">{st.label}</span>
              </button>
            );
          })}
        </nav>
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="sixth-input" className="text-xs font-bold" style={{ color: 'var(--ink-secondary)' }}>
                    الصق سؤالاً وزارياً أو آية أو بيت شعر (يُنظَّف تلقائياً من عبارات «قال تعالى» / «ما إعراب»):
                  </label>
                  <div className="flex items-center gap-1">
                    {([
                      { id: 'auto', label: 'تلقائي' },
                      { id: 'istifham', label: 'استفهام' },
                      { id: 'nafi', label: 'نفي' },
                    ] as Array<{ id: ParserTopic; label: string }>).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={parserTopic === m.id}
                        onClick={() => {
                          setParserTopic(m.id);
                          if (inputText.trim()) runParse(inputText, m.id);
                        }}
                        className="min-h-[30px] rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-opacity"
                        style={{
                          backgroundColor: parserTopic === m.id ? 'var(--brand)' : 'var(--surface-subtle)',
                          color: parserTopic === m.id ? '#FFFFFF' : 'var(--ink-secondary)',
                        }}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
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
                        setParsedNafi(null);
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
                  {(parserTopic === 'nafi'
                    ? [
                        'بَل لَّمَّا يَذُوقُوا عَذَابِ',
                        'مَا هَٰذَا بَشَرًا',
                        'وَمَا كَانَ اللَّهُ لِيُضِيعَ إِيمَانَكُمْ',
                        'فَنَادَوا وَلَاتَ حِينَ مَنَاصٍ',
                        'لَا رَيْبَ فِيهِ',
                      ]
                    : [
                        'أَتسامحاً تبغي أم تعصّباً',
                        'يا دار ما فعلت بك الأيام',
                        'أَوَلَمْ ترَ أن الحوادث أهلكت إرماً',
                        'مَا هَٰذَا بَشَرًا',
                        'لَا رَيْبَ فِيهِ',
                      ]
                  ).map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => openInParser(ex, parserTopic === 'nafi' ? 'nafi' : undefined)}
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

              {/* ── NAFI ANALYSIS RESULT CARD ── */}
              {parsedNafi && (
                <div className="space-y-4">
                  {parsedNafi.removedWrappers.length > 0 && (
                    <div
                      className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold"
                      style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                    >
                      <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تم تنظيف: {parsedNafi.removedWrappers.join(' · ')}</span>
                    </div>
                  )}

                  <div
                    className="rounded-2xl border p-5 space-y-4"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
                      <div className="space-y-1">
                        <div className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                          أسلوب النفي · الأداة: <strong style={{ color: 'var(--accent-text)' }}>{parsedNafi.targetTool}</strong>
                        </div>
                        <p className="font-reading text-2xl leading-relaxed">{parsedNafi.cleanedText}</p>
                      </div>
                      <span
                        className="rounded-full px-3 py-1 text-xs font-bold shrink-0"
                        style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                      >
                        {parsedNafi.typeLabel}
                      </span>
                    </div>

                    {parsedNafi.governedPair && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--bg)' }}>
                          <div className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>{parsedNafi.governedPair.firstLabel}</div>
                          <div className="text-sm font-bold mt-0.5">{parsedNafi.governedPair.firstValue}</div>
                        </div>
                        <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--bg)' }}>
                          <div className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>{parsedNafi.governedPair.secondLabel}</div>
                          <div className="text-sm font-bold mt-0.5">{parsedNafi.governedPair.secondValue}</div>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5 text-xs">
                      <div>
                        <strong style={{ color: 'var(--ink)' }}>الأثر الإعرابي: </strong>
                        <span style={{ color: 'var(--ink-secondary)' }}>{parsedNafi.morphEffect}</span>
                      </div>
                      <div>
                        <strong style={{ color: 'var(--ink)' }}>الأثر المعنوي: </strong>
                        <span style={{ color: 'var(--ink-secondary)' }}>{parsedNafi.semanticEffect}</span>
                      </div>
                      {parsedNafi.dualCase && (
                        <div className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                          الإعراب المزدوج: {parsedNafi.dualCase}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: 'var(--brand-soft)' }}>
                      <div className="text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
                        السبب الوزاري المعتمد
                      </div>
                      <p className="text-sm font-semibold leading-relaxed">{parsedNafi.ministerialReason}</p>
                    </div>

                    {parsedNafi.validAlternatives.length > 0 && (
                      <div className="border-t pt-3 space-y-1 text-xs" style={{ borderColor: 'var(--border)' }}>
                        <div className="font-bold" style={{ color: 'var(--ink-secondary)' }}>التحويل / الإظهار الوزاري:</div>
                        {parsedNafi.validAlternatives.map((alt, idx) => (
                          <p key={idx} style={{ color: 'var(--ink-secondary)' }}>• {alt}</p>
                        ))}
                      </div>
                    )}

                    {parsedNafi.overlappingStyles.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--warn)' }} aria-hidden="true" />
                        <span style={{ color: 'var(--ink-secondary)' }}>تداخل أساليب:</span>
                        {parsedNafi.overlappingStyles.map((st) => (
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
                            `[بلاغ السادس العلمي - النفي]\nالسؤال: ${parsedNafi.cleanedText}\nالنوع: ${parsedNafi.typeLabel}\nالسبب: ${parsedNafi.ministerialReason}`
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

                  {parsedNafi.minimalPairHint && (
                    <div
                      className="rounded-xl border p-4 space-y-1.5"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                    >
                      <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
                        <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>التوأم الخادع</span>
                      </div>
                      <p className="font-reading text-lg font-bold">{parsedNafi.minimalPairHint.twin}</p>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {parsedNafi.minimalPairHint.difference}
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
                {CURRICULUM_TOPICS_2026.map((topic) => {
                  const selected = topic.active && curriculumTopic === topic.id;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      disabled={!topic.active}
                      onClick={() => {
                        if (topic.id === 'istifham' || topic.id === 'nafi') setCurriculumTopic(topic.id);
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-70"
                      style={{
                        borderColor: selected ? 'var(--brand)' : topic.active ? 'var(--brand-soft-border)' : 'var(--border)',
                        backgroundColor: selected ? 'var(--brand)' : topic.active ? 'var(--brand-soft)' : 'var(--surface)',
                        color: selected ? '#FFFFFF' : topic.active ? 'var(--accent-text)' : 'var(--ink-muted)',
                      }}
                    >
                      <span>{topic.title}</span>
                      {!topic.active && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ backgroundColor: 'var(--surface-subtle)' }}>
                          قريباً
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div
                className="rounded-2xl border p-5 space-y-4"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <h2 className="text-base font-bold">
                  {curriculumTopic === 'nafi' ? 'خريطة القرار السريعة — أسلوب النفي' : 'خريطة القرار السريعة — أسلوب الاستفهام'}
                </h2>
                <div className="space-y-3">
                  {(curriculumTopic === 'nafi'
                    ? [
                        {
                          step: '1',
                          title: 'تمييز الصريح من الضمني',
                          desc: 'الصريح: غير، ليس، لاتَ، لم، لمّا، لن، ما، إنْ، لا (+ لام الجحود). الضمني: الاستفهام المجازي والشرط غير الجازم (لو / لولا / لوما).',
                          example: 'لولا جودهم لهلكنا',
                        },
                        {
                          step: '2',
                          title: 'المعمولان والزائدة للتوكيد',
                          desc: 'في ليس وما الحجازية: استخرج الاسم والخبر، وتنبّه لحرف الجر الزائد (الباء في الخبر / مِنْ في الاسم النكرة). وفي لاتَ: لفظا الزمان وحذف الاسم.',
                          example: 'أَوَلَيْسَ الَّذِي خَلَقَ السَّمَاوَاتِ بِقَادِرٍ',
                        },
                        {
                          step: '3',
                          title: 'أدوات نفي المضارع ولام الجحود',
                          desc: 'لم (ماضٍ منقطع مؤكد)، لمّا (متصل بالحاضر متوقع)، لن (مستقبل مؤكد بلا قرينة)، لام الجحود (بعد كون منفي وخبر كان محذوف وجوباً: مريداً).',
                          example: 'وَمَا كَانَ اللَّهُ لِيُضِيعَ إِيمَانَكُمْ',
                        },
                        {
                          step: '4',
                          title: 'فصل أنواع (ما) و(إنْ) و(لا)',
                          desc: 'لا النافية للجنس (مفرد مبني / مضاف وشبيه منصوب) vs المهملة (معرفة)، ولا المعترضة vs الزائدة (نفي + واو) vs العاطفة (مثبت بلا واو).',
                          example: 'لَا رَيْبَ فِيهِ',
                        },
                      ]
                    : [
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
                      ]
                  ).map((row) => (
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
                            onClick={() => openInParser(row.example, curriculumTopic)}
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
              <div className="flex items-center gap-1.5">
                {([
                  { id: 'all', label: 'الكل' },
                  { id: 'istifham', label: 'الاستفهام' },
                  { id: 'nafi', label: 'النفي' },
                ] as Array<{ id: 'all' | BankTopic; label: string }>).map((pf) => (
                  <button
                    key={pf.id}
                    type="button"
                    aria-pressed={pairsFilter === pf.id}
                    onClick={() => setPairsFilter(pf.id)}
                    className="min-h-[34px] rounded-lg px-3.5 py-1 text-xs font-semibold transition-opacity"
                    style={{
                      backgroundColor: pairsFilter === pf.id ? 'var(--brand)' : 'var(--surface-subtle)',
                      color: pairsFilter === pf.id ? '#FFFFFF' : 'var(--ink-secondary)',
                    }}
                  >
                    {pf.label}
                  </button>
                ))}
              </div>
              {MINIMAL_PAIRS.filter((mp) => pairsFilter === 'all' || (mp as { topic?: BankTopic }).topic === pairsFilter || (pairsFilter === 'istifham' && !(mp as { topic?: BankTopic }).topic)).map((mp) => (
                <div
                  key={mp.id}
                  className="rounded-2xl border p-4 space-y-3"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-bold" style={{ color: 'var(--accent-text)' }}>
                      {mp.title}
                    </div>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--ink-secondary)' }}
                    >
                      {(mp as { topic?: BankTopic }).topic === 'nafi' ? 'نفي' : 'استفهام'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => openInParser(mp.leftText, (mp as { topic?: BankTopic }).topic === 'nafi' ? 'nafi' : 'istifham')}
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
                      onClick={() => openInParser(mp.rightText, (mp as { topic?: BankTopic }).topic === 'nafi' ? 'nafi' : 'istifham')}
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
              {/* Topic Switcher: الاستفهام / النفي */}
              {!onlyMistakesQuiz && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={bankTopic === 'istifham'}
                    onClick={() => {
                      setBankTopic('istifham');
                      setTopicFilter('الكل');
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className="min-h-[40px] rounded-xl px-3 py-2 text-xs font-bold transition-opacity"
                    style={{
                      backgroundColor: bankTopic === 'istifham' ? 'var(--brand)' : 'var(--surface)',
                      color: bankTopic === 'istifham' ? '#FFFFFF' : 'var(--ink-secondary)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    الاستفهام ({ISTIFHAM_QUESTIONS.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={bankTopic === 'nafi'}
                    onClick={() => {
                      setBankTopic('nafi');
                      setTopicFilter('الكل');
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className="min-h-[40px] rounded-xl px-3 py-2 text-xs font-bold transition-opacity"
                    style={{
                      backgroundColor: bankTopic === 'nafi' ? 'var(--brand)' : 'var(--surface)',
                      color: bankTopic === 'nafi' ? '#FFFFFF' : 'var(--ink-secondary)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    النفي ({NAFI_QUESTIONS.length})
                  </button>
                </div>
              )}

              {/* Quick Search Bar */}
              <div
                className="flex items-center gap-2 rounded-xl border px-3 min-h-[44px]"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} aria-hidden="true" />
                <input
                  type="text"
                  value={recallSearch}
                  onChange={(e) => {
                    setRecallSearch(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  placeholder="ابحث في النص أو السنة أو الأداة (مثال: 2024 أو أين أو أم)..."
                  aria-label="بحث في بنك الوزاريات"
                  className="flex-1 min-w-0 bg-transparent py-2 text-sm focus:outline-none selectable-text"
                  style={{ color: 'var(--ink)' }}
                />
                {recallSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setRecallSearch('');
                      setVisibleCount(PAGE_SIZE);
                    }}
                    aria-label="مسح البحث"
                    className="flex h-7 w-7 items-center justify-center rounded-full hover:opacity-80"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Sub-category filter chips */}
              {!onlyMistakesQuiz && (
                <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {activeSubTopics.map((tp) => {
                    const active = topicFilter === tp;
                    return (
                      <button
                        key={tp}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setTopicFilter(tp);
                          setVisibleCount(PAGE_SIZE);
                        }}
                        className="min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition-opacity"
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
              )}

              {/* Count + Progress Summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                <span>
                  عرض <strong style={{ color: 'var(--ink)' }}>{visibleDeck.length}</strong> من أصل{' '}
                  <strong style={{ color: 'var(--ink)' }}>{recallDeck.length}</strong> سؤالاً
                  {recallDeck.length !== activeBank.length ? ` (الإجمالي: ${activeBank.length})` : ''}
                </span>
                <div className="flex items-center gap-3">
                  <span>أصبتُ: <strong style={{ color: 'var(--ok)' }}>{recall.correctIds.length}</strong></span>
                  <span>أخطأتُ: <strong style={{ color: 'var(--danger)' }}>{recall.wrongIds.length}</strong></span>
                  <span>★ <strong>{recall.starredIds.length}</strong></span>
                </div>
              </div>

              {onlyMistakesQuiz && (
                <div className="flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-semibold" style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}>
                  <span>وضع الاختبار في أخطائي والمميّزة بنجمة فقط</span>
                  <button
                    type="button"
                    onClick={() => {
                      setOnlyMistakesQuiz(false);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className="underline"
                  >
                    عرض الكل
                  </button>
                </div>
              )}

              {visibleDeck.length > 0 ? (
                <div className="space-y-3.5">
                  {visibleDeck.map((q) => {
                    const isRevealed = Boolean(revealedIds[q.id]);
                    const isCorrect = recall.correctIds.includes(q.id);
                    const isWrong = recall.wrongIds.includes(q.id);
                    const isStarred = recall.starredIds.includes(q.id);
                    return (
                      <div
                        key={q.id}
                        className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                      >
                        {/* Meta bar: Years + Category + Star */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span
                              className="rounded-full px-2.5 py-0.5 font-semibold"
                              style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--ink-secondary)' }}
                            >
                              {q.category}
                            </span>
                            {q.years.map((yr) => (
                              <span
                                key={yr}
                                className="rounded-full px-2 py-0.5 font-semibold tabular-nums"
                                style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                              >
                                {yr}
                              </span>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleStar(q.id)}
                            aria-label="حفظ في دفتر أخطائي"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border"
                            style={{ borderColor: 'var(--border)' }}
                          >
                            <Star
                              className="h-4 w-4"
                              style={{
                                color: isStarred ? '#F59E0B' : 'var(--ink-muted)',
                                fill: isStarred ? '#F59E0B' : 'none',
                              }}
                              aria-hidden="true"
                            />
                          </button>
                        </div>

                        {/* Verse / Poetry / Sentence */}
                        <p className="font-reading text-xl sm:text-2xl leading-[1.85] selectable-text">
                          {q.text}
                        </p>

                        {/* Ministerial Question (only if distinct from text) */}
                        {q.question !== q.text && (
                          <div className="text-sm font-semibold" style={{ color: 'var(--accent-text)' }}>
                            س: {q.question}
                          </div>
                        )}

                        {/* Active Recall Reveal Button (Zero Spoilers!) */}
                        {!isRevealed ? (
                          <button
                            type="button"
                            onClick={() => setRevealedIds((prev) => ({ ...prev, [q.id]: true }))}
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                            style={{ backgroundColor: 'var(--brand)' }}
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                            <span>عرض الجواب والسبب الوزاري</span>
                          </button>
                        ) : (
                          <div className="space-y-3 border-t pt-3.5" style={{ borderColor: 'var(--border)' }}>
                            <div className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: 'var(--brand-soft)' }}>
                              <div className="text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
                                الجواب والسبب الوزاري
                              </div>
                              <p className="text-sm font-semibold leading-relaxed selectable-text">{q.answer}</p>
                            </div>

                            {/* Self-rating buttons */}
                            <div className="grid grid-cols-2 gap-2.5">
                              <button
                                type="button"
                                onClick={() => markAnswer(q.id, true)}
                                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-semibold transition-opacity"
                                style={{
                                  borderColor: 'var(--ok)',
                                  backgroundColor: isCorrect ? 'var(--ok)' : 'var(--ok-soft)',
                                  color: isCorrect ? '#FFFFFF' : 'var(--ok)',
                                }}
                              >
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                <span>أصبتُ</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => markAnswer(q.id, false)}
                                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-semibold transition-opacity"
                                style={{
                                  borderColor: 'var(--danger)',
                                  backgroundColor: isWrong ? 'var(--danger)' : 'var(--danger-soft)',
                                  color: isWrong ? '#FFFFFF' : 'var(--danger)',
                                }}
                              >
                                <XCircle className="h-4 w-4" aria-hidden="true" />
                                <span>أخطأتُ</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {recallDeck.length > visibleCount && (
                    <button
                      type="button"
                      onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                      className="min-h-[44px] w-full rounded-xl border px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-85"
                      style={{
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--surface)',
                        color: 'var(--accent-text)',
                      }}
                    >
                      تحميل المزيد ({Math.min(PAGE_SIZE, recallDeck.length - visibleCount)} من أصل {recallDeck.length - visibleCount} متبقٍ)
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border p-6 text-center text-sm" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)', color: 'var(--ink-secondary)' }}>
                  لا توجد أسئلة مطابقة لهذا البحث أو القسم حالياً.
                </div>
              )}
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
                          setVisibleCount(PAGE_SIZE);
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
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold" style={{ color: 'var(--accent-text)' }}>
                            {q.years.join('، ')}
                          </span>
                          <span style={{ color: 'var(--ink-muted)' }}>· {q.category}</span>
                        </div>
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
                      <p className="font-reading text-xl font-bold">{q.text}</p>
                      {q.question !== q.text && (
                        <p className="text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                          س: {q.question}
                        </p>
                      )}
                      <div className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        <strong style={{ color: 'var(--ink)' }}>ج: </strong>
                        {q.answer}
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
