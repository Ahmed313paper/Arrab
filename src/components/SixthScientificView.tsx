import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  FileSearch,
  BookOpenCheck,
  ArrowLeftRight,
  Brain,
  ClipboardList,
  Copy,
  Star,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Wand2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ExamSimulator, type ExamQuestion, type ExamStyleOption } from './sixth/ExamSimulator';
import { analyzeIstifham, type IstifhamAnalysisResult } from '../lib/engine/sixth/istifhamEngine';
import { analyzeNafi, hasNafiCue, type NafiAnalysisResult } from '../lib/engine/sixth/nafiEngine';
import { analyzeTaqdim, hasTaqdimCue, type TaqdimAnalysisResult } from '../lib/engine/sixth/taqdimEngine';
import { analyzeTawkid, hasTawkidCue, type TawkidAnalysisResult } from '../lib/engine/sixth/tawkidEngine';
import { analyzeNida, hasNidaCue, type SimpleSixthResult } from '../lib/engine/sixth/nidaEngine';
import { analyzeTaajjub, hasTaajjubCue } from '../lib/engine/sixth/taajjubEngine';
import { analyzeMadhDham, hasMadhDhamCue } from '../lib/engine/sixth/madhDhamEngine';
import { analyzeTamanniTarajji, hasTamanniTarajjiCue } from '../lib/engine/sixth/tamanniTarajjiEngine';
import { analyzeArdTahdid, hasArdTahdidCue } from '../lib/engine/sixth/ardTahdidEngine';
import { analyzeTahdhirIghra, hasTahdhirIghraCue } from '../lib/engine/sixth/tahdhirIghraEngine';
import istifhamBankRaw from '../data/sixth/istifhamBank.json';
import nafiBankRaw from '../data/sixth/nafiBank.json';
import taqdimBankRaw from '../data/sixth/taqdimBank.json';
import tawkidBankRaw from '../data/sixth/tawkidBank.json';
import remainingBankRaw from '../data/sixth/remainingBank.json';
import { CURRICULUM_TOPICS_2026, TOPIC_DETAILS, type ActiveBankTopic } from '../data/sixth/curriculumContent';

export const SIXTH_PORTAL_TITLE = 'بوابة السادس العلمي';
export const SIXTH_TAB_LABEL = 'السادس';

type SixthStation = 'parser' | 'curriculum' | 'pairs' | 'recall' | 'exam';

type BankTopic = ActiveBankTopic;
type ParserTopic = 'auto' | BankTopic;

interface BankQuestion {
  id: string;
  category: string;
  years: string[];
  text: string;
  question: string;
  answer: string;
  topic?: BankTopic;
  style?: BankTopic;
}

const ISTIFHAM_QUESTIONS: BankQuestion[] = (istifhamBankRaw as BankQuestion[]).map((q) => ({ ...q, topic: 'istifham' }));
const NAFI_QUESTIONS: BankQuestion[] = (nafiBankRaw as BankQuestion[]).map((q) => ({ ...q, topic: 'nafi' }));
const TAQDIM_QUESTIONS: BankQuestion[] = (taqdimBankRaw as BankQuestion[]).map((q) => ({ ...q, topic: 'taqdim' }));
const TAWKID_QUESTIONS: BankQuestion[] = (tawkidBankRaw as BankQuestion[]).map((q) => ({ ...q, topic: 'tawkid' }));
const REMAINING_QUESTIONS: BankQuestion[] = (remainingBankRaw as BankQuestion[]).map((q) => ({
  ...q,
  topic: q.style ?? 'nida',
}));
const ALL_BANK_QUESTIONS: BankQuestion[] = [
  ...ISTIFHAM_QUESTIONS,
  ...NAFI_QUESTIONS,
  ...TAQDIM_QUESTIONS,
  ...TAWKID_QUESTIONS,
  ...REMAINING_QUESTIONS,
];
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
  {
    id: 'mp_taqdim_1',
    topic: 'taqdim',
    title: 'نكرة غير مخصصة vs نكرة مخصصة بالوصف',
    leftText: 'فِي قُلُوبِهِمْ مَرَضٌ',
    leftLabel: 'خبر مقدم وجوباً',
    leftReason: 'الخبر شبه جملة والمبتدأ «مرضٌ» نكرة غير مخصصة.',
    rightText: 'وَلَهُمْ عَذَابٌ أَلِيمٌ',
    rightLabel: 'خبر مقدم جوازاً',
    rightReason: 'المبتدأ «عذابٌ» نكرة مخصصة بالصفة المفردة «أليمٌ».',
  },
  {
    id: 'mp_taqdim_2',
    topic: 'taqdim',
    title: 'حذف شبه الجملة الناعتة',
    leftText: 'لكل داء دواء',
    leftLabel: 'خبر مقدم وجوباً',
    leftReason: 'لا توجد صفة بعد «دواء»، فهي نكرة غير مخصصة.',
    rightText: 'لكل داء دواء عند عالمه',
    rightLabel: 'خبر مقدم جوازاً',
    rightReason: 'شبه الجملة «عند عالمه» نعت خصّص النكرة «دواء».',
  },
  {
    id: 'mp_taqdim_3',
    topic: 'taqdim',
    title: 'قصر الموصوف على الصفة vs الصفة على الموصوف',
    leftText: 'ما المتنبي إلا شاعر',
    leftLabel: 'لا تقديم (قصر الموصوف على الصفة)',
    leftReason: 'المبتدأ «المتنبي» متقدم في موضعه الأصلي.',
    rightText: 'ما شاعر إلا المتنبي',
    rightLabel: 'خبر مقدم وجوباً (قصر الصفة على الموصوف)',
    rightReason: 'الخبر «شاعر» مقصور على المبتدأ بالنفي والاستثناء المفرغ.',
  },
  {
    id: 'mp_taqdim_4',
    topic: 'taqdim',
    title: 'أثر حذف الفاء من فعل الأمر',
    leftText: 'التشاؤم فتجنب',
    leftLabel: 'مفعول به مقدم وجوباً',
    leftReason: 'فعله فعل أمر مقترن بالفاء الرابطة (العناية والاهتمام).',
    rightText: 'التشاؤم تجنب',
    rightLabel: 'مفعول به مقدم جوازاً',
    rightReason: 'حُذفت الفاء فلا يوجد ما يوجب التقديم (التوكيد بالقصر).',
  },
  {
    id: 'mp_taqdim_5',
    topic: 'taqdim',
    title: 'نكرة غير مخصصة vs مخصصة بجملة فعلية',
    leftText: 'لِكُلِّ أُمَّةٍ رَسُولٌ',
    leftLabel: 'خبر مقدم وجوباً',
    leftReason: '«رسولٌ» نكرة غير مخصصة لا وصف بعدها ولا إضافة.',
    rightText: 'لِكُلِّ امْرِئٍ مِنْهُمْ يَوْمَئِذٍ شَأْنٌ يُغْنِيهِ',
    rightLabel: 'خبر مقدم جوازاً',
    rightReason: '«شأنٌ» مخصصة بالجملة الفعلية «يغنيه» في محل رفع نعت.',
  },
  {
    id: 'mp_taqdim_6',
    topic: 'taqdim',
    title: 'نكرة مخصصة بشبه جملة vs غير مخصصة',
    leftText: 'لَهُمْ مِنْ فَوْقِهِمْ ظُلَلٌ مِنَ النَّارِ',
    leftLabel: 'خبر مقدم جوازاً',
    leftReason: '«ظللٌ» مخصصة بشبه الجملة الناعتة «من النار».',
    rightText: 'وَمِنْ تَحْتِهِمْ ظُلَلٌ',
    rightLabel: 'خبر مقدم وجوباً',
    rightReason: '«ظللٌ» نكرة غير مخصصة بعد شبه الجملة.',
  },
  {
    id: 'mp_tawkid_1',
    topic: 'tawkid',
    title: 'كلاهما مع خبر مفرد vs خبر مثنى',
    leftText: 'الكتابان كلاهما مفيد',
    leftLabel: 'ليس توكيداً (مبتدأ ثانٍ)',
    leftReason: 'الخبر مفرد فلا يصح حذف «كلاهما».',
    rightText: 'الكتابان كلاهما مفيدان',
    rightLabel: 'توكيد معنوي مرفوع بالألف',
    rightReason: 'الخبر مثنى ويصح حذف «كلاهما» مع الضمير العائد.',
  },
  {
    id: 'mp_tawkid_2',
    topic: 'tawkid',
    title: 'مصدر مؤكد لفعله vs مضاف لبيان النوع',
    leftText: 'فاز المتسابق فوزاً',
    leftLabel: 'توكيد بالمصدر (مفعول مطلق)',
    leftReason: 'غير موصوف وغير مضاف ولا دال على العدد.',
    rightText: 'فاز المتسابق فوز الأبطال',
    rightLabel: 'ليس توكيداً (بيان نوع)',
    rightReason: 'المصدر مضاف لبيان النوع فلا يفيد التوكيد.',
  },
  {
    id: 'mp_tawkid_3',
    topic: 'tawkid',
    title: 'لَتَنْصُرَنَّ (لام مفتوحة) vs لِتَنْصُرَنَّ (لام مكسورة)',
    leftText: 'لَتَنْصُرَنَّ الحقَّ',
    leftLabel: 'نون توكيد واجبة (لام القسم)',
    leftReason: 'اللام مفتوحة وجواب قسم بلا فاصل مثبت مستقبل.',
    rightText: 'لِتَنْصُرَنَّ الحقَّ',
    rightLabel: 'نون توكيد جائزة (لام الأمر)',
    rightReason: 'اللام مكسورة دالة على الطلب (الأمر).',
  },
  {
    id: 'mp_tawkid_4',
    topic: 'tawkid',
    title: 'نون التوكيد: مبني على الفتح vs معرب',
    leftText: 'فَلَا تَكُونَنَّ مِنَ الْمُمْتَرِينَ',
    leftLabel: 'مبني على الفتح (اتصال مباشر)',
    leftReason: 'اتصلت النون بالفعل مباشرة دون فاصل.',
    rightText: 'فَلَا تَمُوتُنَّ إِلَّا وَأَنتُم مُّسْلِمُونَ',
    rightLabel: 'معرب (وجود فاصل)',
    rightReason: 'فُصل بواو الجماعة المحذوفة لالتقاء الساكنين.',
  },
  {
    id: 'mp_tawkid_5',
    topic: 'tawkid',
    title: 'نفسه (توكيد معنوي) vs نفسه (فاعل)',
    leftText: 'حضر المدير نفسه',
    leftLabel: 'توكيد معنوي مرفوع',
    leftReason: 'يصح حذفها وتوفرت شروط التوكيد المعنوي الثلاثة.',
    rightText: 'فَطَوَّعَتْ لَهُ نَفْسُهُ',
    rightLabel: 'ليس توكيداً (فاعل مرفوع)',
    rightReason: 'ركن أساسي لا يصح حذفه من الجملة.',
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

const TAQDIM_RECALL_TOPICS = [
  'الكل',
  'الخبر وجوباً: الصدارة',
  'الخبر وجوباً: ضمير في المبتدأ',
  'الخبر وجوباً: نكرة غير مخصصة',
  'الخبر وجوباً: القصر',
  'الخبر جوازاً والتحويل',
  'المفعول به وجوباً: الصدارة وإياك',
  'المفعول به وجوباً: أمّا والفاء',
  'المفعول به جوازاً والجمع',
];

const TAWKID_RECALL_TOPICS = [
  'الكل',
  'التوكيد المعنوي',
  'التوكيد اللفظي',
  'نون التوكيد',
  'إنّ واللام وقد',
  'التوكيد بالقصر',
  'المصدر والنعت العددي',
  'الحروف الزائدة',
  'توكيدات جامعة',
];

interface SixthScientificViewProps {
  onExit: () => void;
  onCopy: (text: string) => void;
  onRegisterBackHandler?: (fn: () => boolean) => void;
}

export const SixthScientificView: React.FC<SixthScientificViewProps> = ({
  onExit,
  onCopy,
  onRegisterBackHandler,
}) => {
  const [station, setStation] = useState<SixthStation>('parser');
  const [showHalo, setShowHalo] = useState(true);
  const [examCanvasActive, setExamCanvasActive] = useState(false);
  const examBackHandlerRef = React.useRef<(() => boolean) | null>(null);

  // Station 1 — Instant Parser state
  const [inputText, setInputText] = useState('');
  const [parserTopic, setParserTopic] = useState<ParserTopic>('auto');
  const [parsed, setParsed] = useState<IstifhamAnalysisResult | null>(null);
  const [parsedNafi, setParsedNafi] = useState<NafiAnalysisResult | null>(null);
  const [parsedTaqdim, setParsedTaqdim] = useState<TaqdimAnalysisResult | null>(null);
  const [parsedTawkid, setParsedTawkid] = useState<TawkidAnalysisResult | null>(null);
  const [parsedSimple, setParsedSimple] = useState<SimpleSixthResult | null>(null);

  // Station 2 — Curriculum card grid & independent Topic Detail View
  const [selectedCurriculumTopic, setSelectedCurriculumTopic] = useState<BankTopic | null>(null);
  const [openSection, setOpenSection] = useState<'axes' | 'rules' | 'decision' | 'examples' | 'all'>('all');

  // Station 3 — Pairs filter
  const [pairsFilter, setPairsFilter] = useState<'all' | BankTopic>('all');

  // Station 4/5 — Active Recall & Mistakes state
  const [bankTopic, setBankTopic] = useState<'all' | BankTopic>('istifham');
  const [recall, setRecall] = useState<RecallState>(() => loadRecallState());
  const [topicFilter, setTopicFilter] = useState<string>('الكل');
  const [recallSearch, setRecallSearch] = useState<string>('');
  const [recallOnlyStarred, setRecallOnlyStarred] = useState<boolean>(false);
  const [recallFilterOpen, setRecallFilterOpen] = useState<boolean>(false);
  const [onlyMistakesQuiz, setOnlyMistakesQuiz] = useState(false);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Dismiss Focus Halo overlay after animation completes
  useEffect(() => {
    const t = window.setTimeout(() => setShowHalo(false), 1250);
    return () => window.clearTimeout(t);
  }, []);

  // Unified live back handler registered with App.tsx (highest priority: Exam Canvas -> Filter Sheet -> Curriculum Detail)
  const sixthBackRef = React.useRef<() => boolean>(() => false);
  sixthBackRef.current = () => {
    if (recallFilterOpen) {
      setRecallFilterOpen(false);
      return true;
    }
    if (station === 'exam' && examBackHandlerRef.current && examBackHandlerRef.current()) {
      return true;
    }
    if (station === 'curriculum' && selectedCurriculumTopic) {
      setSelectedCurriculumTopic(null);
      return true;
    }
    return false;
  };

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    onRegisterBackHandler(() => sixthBackRef.current());
    return () => onRegisterBackHandler(() => false);
  }, [onRegisterBackHandler]);

  // Back-button / Escape handling (desktop web fallback)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (sixthBackRef.current()) {
          e.preventDefault();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleHeaderBack = () => {
    if (station === 'curriculum' && selectedCurriculumTopic) {
      setSelectedCurriculumTopic(null);
      return;
    }
    onExit();
  };

  const updateRecall = (next: RecallState) => {
    setRecall(next);
    saveRecallState(next);
  };

  const resolveParserTopic = (text: string, mode: ParserTopic): BankTopic => {
    if (mode !== 'auto') return mode;
    if (hasNidaCue(text) && !hasTaajjubCue(text)) return 'nida';
    if (hasTaajjubCue(text)) return 'taajjub';
    if (hasMadhDhamCue(text)) return 'madh_dham';
    if (hasTamanniTarajjiCue(text)) return 'tamanni_tarajji';
    if (hasArdTahdidCue(text)) return 'ard_tahdid';
    if (hasTahdhirIghraCue(text)) return 'tahdhir_ighra';
    const hasK = hasTawkidCue(text);
    const hasT = hasTaqdimCue(text);
    const hasQ = text.includes('؟') || /(^|\s)(هل|أ|كيف|متى|أين|أيان|أنى|ماذا|من ذا|أي)(\s|$)/.test(text);
    const hasN = hasNafiCue(text);
    if (hasK && !hasQ) return 'tawkid';
    if (hasT && !hasN) return 'taqdim';
    if (hasN && !hasQ) return 'nafi';
    if (hasT) return 'taqdim';
    if (hasK) return 'tawkid';
    return 'istifham';
  };

  const runParse = (overrideText?: string, forceMode?: ParserTopic) => {
    const target = (overrideText ?? inputText).trim();
    if (!target) return;
    if (overrideText !== undefined) setInputText(overrideText);
    const mode = resolveParserTopic(target, forceMode ?? parserTopic);
    setParsed(null);
    setParsedNafi(null);
    setParsedTaqdim(null);
    setParsedTawkid(null);
    setParsedSimple(null);
    if (mode === 'nida') {
      setParsedSimple(analyzeNida(target));
    } else if (mode === 'taajjub') {
      setParsedSimple(analyzeTaajjub(target));
    } else if (mode === 'madh_dham') {
      setParsedSimple(analyzeMadhDham(target));
    } else if (mode === 'tamanni_tarajji') {
      setParsedSimple(analyzeTamanniTarajji(target));
    } else if (mode === 'ard_tahdid') {
      setParsedSimple(analyzeArdTahdid(target));
    } else if (mode === 'tahdhir_ighra') {
      setParsedSimple(analyzeTahdhirIghra(target));
    } else if (mode === 'tawkid') {
      setParsedTawkid(analyzeTawkid(target));
    } else if (mode === 'taqdim') {
      setParsedTaqdim(analyzeTaqdim(target));
    } else if (mode === 'nafi') {
      setParsedNafi(analyzeNafi(target));
    } else {
      const iRes = analyzeIstifham(target);
      if (hasNafiCue(target) && !iRes.overlappingStyles.includes('نفي')) {
        iRes.overlappingStyles = [...iRes.overlappingStyles, 'نفي'];
      }
      setParsed(iRes);
    }
  };

  const openInParser = (example: string, mode?: BankTopic) => {
    setStation('parser');
    if (mode) setParserTopic(mode);
    setInputText(example);
    runParse(example, mode ?? parserTopic);
  };

  const activeBank =
    onlyMistakesQuiz || bankTopic === 'all'
      ? ALL_BANK_QUESTIONS
      : bankTopic === 'tawkid'
      ? TAWKID_QUESTIONS
      : bankTopic === 'taqdim'
      ? TAQDIM_QUESTIONS
      : bankTopic === 'nafi'
      ? NAFI_QUESTIONS
      : bankTopic === 'istifham'
      ? ISTIFHAM_QUESTIONS
      : REMAINING_QUESTIONS.filter((q) => q.style === bankTopic);
  const activeSubTopics =
    bankTopic === 'tawkid'
      ? TAWKID_RECALL_TOPICS
      : bankTopic === 'taqdim'
      ? TAQDIM_RECALL_TOPICS
      : bankTopic === 'nafi'
      ? NAFI_RECALL_TOPICS
      : bankTopic === 'istifham'
      ? ISTIFHAM_RECALL_TOPICS
      : ['الكل'];

  // Active Recall / Ministerial Browser filtered deck
  const recallDeck = useMemo(() => {
    const qNorm = normalizeForSearch(recallSearch.trim());
    return activeBank.filter((q) => {
      if (recallOnlyStarred && !recall.starredIds.includes(q.id)) return false;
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
  }, [activeBank, onlyMistakesQuiz, recall.starredIds, recall.wrongIds, recallOnlyStarred, recallSearch, topicFilter]);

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

  const removeWrongId = (id: string) => {
    updateRecall({
      ...recall,
      wrongIds: recall.wrongIds.filter((x) => x !== id),
    });
  };

  const examQuestions = useMemo<ExamQuestion[]>(
    () =>
      ALL_BANK_QUESTIONS.map((q) => ({
        id: q.id,
        category: q.category,
        years: q.years,
        text: q.text,
        question: q.question,
        answer: q.answer,
        topic: (q.topic ?? q.style ?? 'istifham') as ActiveBankTopic,
      })),
    []
  );

  const examStyleOptions = useMemo<ExamStyleOption[]>(
    () =>
      CURRICULUM_TOPICS_2026.filter((t) => t.active && t.bankTopic).map((t) => ({
        id: t.bankTopic!,
        label: t.title,
        count: examQuestions.filter((q) => q.topic === t.bankTopic).length,
      })),
    [examQuestions]
  );

  const stations: Array<{ id: SixthStation; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'parser', label: 'المحلّل', icon: FileSearch },
    { id: 'curriculum', label: 'المنهج', icon: BookOpenCheck },
    { id: 'pairs', label: 'التوائم', icon: ArrowLeftRight },
    { id: 'recall', label: 'الوزاريات', icon: Brain },
    { id: 'exam', label: 'امتحان', icon: ClipboardList },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
      dir="rtl"
    >
      {/* Non-blocking Focus Halo Entrance Animation */}
      {showHalo && <div className="sixth-focus-halo no-print" aria-hidden="true" />}

      {/* Dedicated RTL Top Focus Header: Title RIGHT, Exit Arrow LEFT (hidden during Full-Focus Exam Canvas) */}
      {!examCanvasActive && (
      <header
        className="shrink-0 z-30 border-b no-print overflow-visible"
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
            onClick={handleHeaderBack}
            aria-label={
              station === 'curriculum' && selectedCurriculumTopic
                ? 'العودة إلى قائمة المنهج'
                : 'الخروج من بوابة السادس العلمي'
            }
            className="flex min-w-[40px] min-h-[40px] items-center justify-center rounded-full border shrink-0 transition-opacity hover:opacity-80"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* 5-Station Equal Grid Switcher — Arabic descender-safe (no overflow-hidden, generous line-height) */}
        <nav
          aria-label="محطات بوابة السادس العلمي"
          className="grid grid-cols-5 w-full border-t overflow-visible"
          style={{ borderColor: 'var(--border)' }}
        >
          {stations.map((st) => {
            const Icon = st.icon;
            const active = station === st.id;
            const badge = st.id === 'exam' ? recall.wrongIds.length : 0;
            return (
              <button
                key={st.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStation(st.id);
                  if (st.id !== 'recall') setOnlyMistakesQuiz(false);
                }}
                className="flex min-h-[68px] flex-col items-center justify-center gap-1 px-0.5 pt-2 pb-2.5 text-[11px] font-medium transition-opacity overflow-visible"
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
                <span className="whitespace-nowrap leading-[1.5] overflow-visible">{st.label}</span>
              </button>
            );
          })}
        </nav>
      </header>
      )}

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
                  <div className="flex flex-wrap items-center gap-1">
                    {([
                      { id: 'auto', label: 'تلقائي' },
                      { id: 'istifham', label: 'استفهام' },
                      { id: 'nafi', label: 'نفي' },
                      { id: 'taqdim', label: 'تقديم' },
                      { id: 'tawkid', label: 'توكيد' },
                      { id: 'nida', label: 'نداء' },
                      { id: 'taajjub', label: 'تعجب' },
                      { id: 'madh_dham', label: 'مدح وذم' },
                      { id: 'ard_tahdid', label: 'عرض وتحضيض' },
                      { id: 'tamanni_tarajji', label: 'تمنٍّ وترجٍّ' },
                      { id: 'tahdhir_ighra', label: 'تحذير وإغراء' },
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
                    <FileSearch className="h-4 w-4" aria-hidden="true" />
                    <span>حلّل وزارياً</span>
                  </button>
                  {inputText && (
                    <button
                      type="button"
                      onClick={() => {
                        setInputText('');
                        setParsed(null);
                        setParsedNafi(null);
                        setParsedTaqdim(null);
                        setParsedTawkid(null);
                        setParsedSimple(null);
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
                  {(parserTopic === 'tawkid'
                    ? [
                        'الكتابان كلاهما مفيدان',
                        'فاز المتسابق فوزاً',
                        'لَتَنْصُرَنَّ الحقَّ',
                        'فَلَا تَكُونَنَّ مِنَ الْمُمْتَرِينَ',
                        'لَيْسَ كَمِثْلِهِ شَيْءٌ',
                      ]
                    : parserTopic === 'taqdim'
                    ? [
                        'لِكُلِّ أُمَّةٍ حَضَارَتُهَا',
                        'فِي قُلُوبِهِمْ مَرَضٌ',
                        'وَلَهُمْ عَذَابٌ أَلِيمٌ',
                        'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
                        'ثوابها للفضيلة',
                      ]
                    : parserTopic === 'nafi'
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
                        'لِكُلِّ أُمَّةٍ حَضَارَتُهَا',
                        'مَا هَٰذَا بَشَرًا',
                      ]
                  ).map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => openInParser(ex, parserTopic === 'auto' ? undefined : parserTopic)}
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

              {/* ── TAQDIM ANALYSIS RESULT CARD ── */}
              {parsedTaqdim && (
                <div className="space-y-4">
                  {parsedTaqdim.removedWrappers.length > 0 && (
                    <div
                      className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold"
                      style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                    >
                      <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تم تنظيف: {parsedTaqdim.removedWrappers.join(' · ')}</span>
                    </div>
                  )}

                  <div
                    className="rounded-2xl border p-5 space-y-4"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
                      <div className="space-y-1">
                        <div className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                          أسلوب التقديم والتأخير · المتقدم: <strong style={{ color: 'var(--accent-text)' }}>{parsedTaqdim.targetItem || '—'}</strong>
                        </div>
                        <p className="font-reading text-2xl leading-relaxed">{parsedTaqdim.cleanedText}</p>
                      </div>
                      <span
                        className="rounded-full px-3 py-1 text-xs font-bold shrink-0"
                        style={{
                          backgroundColor: parsedTaqdim.ruling === 'خطأ نحوي' ? 'var(--danger-soft)' : 'var(--brand-soft)',
                          color: parsedTaqdim.ruling === 'خطأ نحوي' ? 'var(--danger)' : 'var(--accent-text)',
                        }}
                      >
                        {parsedTaqdim.typeLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--bg)' }}>
                        <div className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>نوع التقديم</div>
                        <div className="text-sm font-bold mt-0.5">{parsedTaqdim.presentationType}</div>
                      </div>
                      <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--bg)' }}>
                        <div className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>الحكم الوزاري</div>
                        <div className="text-sm font-bold mt-0.5">{parsedTaqdim.ruling}</div>
                      </div>
                    </div>

                    <div className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: 'var(--brand-soft)' }}>
                      <div className="text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
                        السبب الوزاري المعتمد
                      </div>
                      <p className="text-sm font-semibold leading-relaxed">{parsedTaqdim.ministerialReason}</p>
                    </div>

                    {parsedTaqdim.purpose && (
                      <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                        <strong style={{ color: 'var(--ink)' }}>الغرض / الفائدة البلاغية: </strong>
                        <span className="font-semibold" style={{ color: 'var(--accent-text)' }}>{parsedTaqdim.purpose}</span>
                      </div>
                    )}

                    {parsedTaqdim.secondaryPresentation && (
                      <div className="rounded-xl border p-3.5 text-xs space-y-1" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}>
                        <div className="font-bold" style={{ color: 'var(--accent-text)' }}>التقديم الثاني في الجملة</div>
                        <p>
                          <strong>{parsedTaqdim.secondaryPresentation.targetItem}</strong> — {parsedTaqdim.secondaryPresentation.presentationType} ({parsedTaqdim.secondaryPresentation.ruling}) · السبب: {parsedTaqdim.secondaryPresentation.reason} · الغرض: {parsedTaqdim.secondaryPresentation.purpose}
                        </p>
                      </div>
                    )}

                    {parsedTaqdim.conversionHint && (
                      <div className="text-xs rounded-lg px-3 py-2" style={{ backgroundColor: 'var(--bg)', color: 'var(--ink-secondary)' }}>
                        <strong style={{ color: 'var(--ok)' }}>التحويل والتصحيح: </strong>
                        {parsedTaqdim.conversionHint}
                      </div>
                    )}

                    {parsedTaqdim.overlappingStyles.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--warn)' }} aria-hidden="true" />
                        <span style={{ color: 'var(--ink-secondary)' }}>تداخل أساليب:</span>
                        {parsedTaqdim.overlappingStyles.map((st) => (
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
                            `[بلاغ السادس العلمي - التقديم والتأخير]\nالسؤال: ${parsedTaqdim.cleanedText}\nالنوع: ${parsedTaqdim.typeLabel}\nالسبب: ${parsedTaqdim.ministerialReason}${parsedTaqdim.purpose ? `\nالغرض: ${parsedTaqdim.purpose}` : ''}`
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

                  {parsedTaqdim.minimalPairHint && (
                    <div
                      className="rounded-xl border p-4 space-y-1.5"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                    >
                      <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
                        <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>التوأم الخادع</span>
                      </div>
                      <p className="font-reading text-lg font-bold">{parsedTaqdim.minimalPairHint.twin}</p>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {parsedTaqdim.minimalPairHint.difference}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* ── TAWKID ANALYSIS RESULT CARD ── */}
              {parsedTawkid && (
                <div className="space-y-4">
                  {parsedTawkid.removedWrappers.length > 0 && (
                    <div
                      className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold"
                      style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                    >
                      <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تم تنظيف: {parsedTawkid.removedWrappers.join(' · ')}</span>
                    </div>
                  )}

                  <div
                    className="rounded-2xl border p-5 space-y-4"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
                      <div className="space-y-1">
                        <div className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                          {parsedTawkid.methodLabel} · الموضع: <strong style={{ color: 'var(--accent-text)' }}>{parsedTawkid.targetItem || '—'}</strong>
                        </div>
                        <p className="font-reading text-2xl leading-relaxed">{parsedTawkid.cleanedText}</p>
                      </div>
                      <span
                        className="rounded-full px-3 py-1 text-xs font-bold shrink-0"
                        style={{
                          backgroundColor: parsedTawkid.roleKey === 'lafzi_error' ? 'var(--danger-soft)' : 'var(--brand-soft)',
                          color: parsedTawkid.roleKey === 'lafzi_error' ? 'var(--danger)' : 'var(--accent-text)',
                        }}
                      >
                        {parsedTawkid.typeLabel}
                      </span>
                    </div>

                    {(parsedTawkid.ruling || parsedTawkid.verbState) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        {parsedTawkid.ruling && (
                          <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--bg)' }}>
                            <div className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>حكم التوكيد</div>
                            <div className="text-sm font-bold mt-0.5">{parsedTawkid.ruling}</div>
                          </div>
                        )}
                        {parsedTawkid.verbState && (
                          <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--bg)' }}>
                            <div className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>حالة الفعل</div>
                            <div className="text-sm font-bold mt-0.5">{parsedTawkid.verbState}</div>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: 'var(--brand-soft)' }}>
                      <div className="text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
                        السبب الوزاري المعتمد
                      </div>
                      <p className="text-sm font-semibold leading-relaxed">{parsedTawkid.ministerialReason}</p>
                    </div>

                    {parsedTawkid.conversionHint && (
                      <div className="text-xs rounded-lg px-3 py-2" style={{ backgroundColor: 'var(--bg)', color: 'var(--ink-secondary)' }}>
                        <strong style={{ color: 'var(--ok)' }}>التحويل والتصحيح: </strong>
                        {parsedTawkid.conversionHint}
                      </div>
                    )}

                    {parsedTawkid.overlappingStyles.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--warn)' }} aria-hidden="true" />
                        <span style={{ color: 'var(--ink-secondary)' }}>تداخل أساليب:</span>
                        {parsedTawkid.overlappingStyles.map((st) => (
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
                            `[بلاغ السادس العلمي - التوكيد]\nالسؤال: ${parsedTawkid.cleanedText}\nالطريقة: ${parsedTawkid.typeLabel}\nالسبب: ${parsedTawkid.ministerialReason}`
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

                  {parsedTawkid.minimalPairHint && (
                    <div
                      className="rounded-xl border p-4 space-y-1.5"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                    >
                      <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
                        <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>التوأم الخادع</span>
                      </div>
                      <p className="font-reading text-lg font-bold">{parsedTawkid.minimalPairHint.twin}</p>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {parsedTawkid.minimalPairHint.difference}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* ── REMAINING 6 STYLES UNIFIED RESULT CARD ── */}
              {parsedSimple && (
                <div className="space-y-4">
                  {parsedSimple.removedWrappers.length > 0 && (
                    <div
                      className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold"
                      style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                    >
                      <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تم تنظيف: {parsedSimple.removedWrappers.join(' · ')}</span>
                    </div>
                  )}

                  <div
                    className="rounded-2xl border p-5 space-y-4"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
                      <div className="space-y-1">
                        <div className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                          الموضع: <strong style={{ color: 'var(--accent-text)' }}>{parsedSimple.targetItem || '—'}</strong>
                        </div>
                        <p className="font-reading text-2xl leading-relaxed">{parsedSimple.cleanedText}</p>
                      </div>
                      <span
                        className="rounded-full px-3 py-1 text-xs font-bold shrink-0"
                        style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                      >
                        {parsedSimple.typeLabel}
                      </span>
                    </div>

                    {parsedSimple.toolLabel && (
                      <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                        <strong style={{ color: 'var(--ink)' }}>الأداة / الأركان: </strong>
                        {parsedSimple.toolLabel}
                      </div>
                    )}

                    <div className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: 'var(--brand-soft)' }}>
                      <div className="text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
                        السبب الوزاري المعتمد
                      </div>
                      <p className="text-sm font-semibold leading-relaxed">{parsedSimple.ministerialReason}</p>
                    </div>

                    {parsedSimple.overlappingStyles.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--warn)' }} aria-hidden="true" />
                        <span style={{ color: 'var(--ink-secondary)' }}>تداخل أساليب:</span>
                        {parsedSimple.overlappingStyles.map((st) => (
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
                            `[بلاغ السادس العلمي]\nالسؤال: ${parsedSimple.cleanedText}\nالنوع: ${parsedSimple.typeLabel}\nالسبب: ${parsedSimple.ministerialReason}`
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
                </div>
              )}
            </div>
          )}

          {/* ── STATION 2: 10 Curriculum Cards Grid & Independent Topic Detail View ── */}
          {station === 'curriculum' && !selectedCurriculumTopic && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-base sm:text-lg font-bold">فهرس منهج القواعد – السادس الإعدادي</h2>
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {CURRICULUM_TOPICS_2026.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    disabled={!topic.active}
                    onClick={() => {
                      if (topic.active && topic.bankTopic) {
                        setSelectedCurriculumTopic(topic.bankTopic);
                        setOpenSection('all');
                      }
                    }}
                    className="group flex min-h-[92px] items-center justify-between gap-4 rounded-2xl border px-5 py-5 text-start transition-opacity disabled:opacity-65 hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: topic.active ? 'var(--brand-soft-border)' : 'var(--border)',
                    }}
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold tabular-nums"
                        style={{
                          backgroundColor: topic.active ? 'var(--brand-soft)' : 'var(--surface-subtle)',
                          color: topic.active ? 'var(--accent-text)' : 'var(--ink-muted)',
                        }}
                      >
                        {topic.num}
                      </span>
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="text-lg font-bold leading-snug" style={{ color: 'var(--ink)' }}>
                          {topic.title}
                        </div>
                        <div className="text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                          الوزن الوزاري: {topic.weight}
                        </div>
                      </div>
                    </div>
                    {topic.active && (
                      <ChevronLeft
                        className="h-6 w-6 shrink-0 transition-transform group-hover:-translate-x-0.5"
                        style={{ color: 'var(--accent-text)' }}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {station === 'curriculum' && selectedCurriculumTopic && (() => {
            const detail = TOPIC_DETAILS[selectedCurriculumTopic];
            const sectionOpen = (sec: 'axes' | 'rules' | 'decision' | 'examples') =>
              openSection === 'all' || openSection === sec;
            const toggleSec = (sec: 'axes' | 'rules' | 'decision' | 'examples') =>
              setOpenSection((prev) => (prev === sec ? 'all' : sec));
            return (
              <div className="space-y-4">
                {/* RTL Sub-header: Title RIGHT, Return to Curriculum LEFT */}
                <div
                  className="flex items-center justify-between gap-3 rounded-2xl border p-4"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <div className="min-w-0 space-y-0.5">
                    <h2 className="text-base sm:text-lg font-bold truncate" style={{ color: 'var(--accent-text)' }}>
                      {detail.title}
                    </h2>
                    <div className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                      الوزن الوزاري التقريبي: {detail.weight}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCurriculumTopic(null)}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-85"
                    style={{
                      borderColor: 'var(--brand-soft-border)',
                      backgroundColor: 'var(--brand-soft)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <span>العودة إلى المنهج</span>
                    <ArrowRight className="h-3.5 w-3.5 rotate-180" aria-hidden="true" />
                  </button>
                </div>

                {/* Brief Overview */}
                <p className="text-xs leading-relaxed px-1" style={{ color: 'var(--ink-secondary)' }}>
                  {detail.overview}
                </p>

                {/* 1. Table of Contents / Sub-axes */}
                <div
                  className="rounded-2xl border overflow-hidden"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => toggleSec('axes')}
                    className="flex w-full items-center justify-between gap-2 p-4 text-sm font-bold"
                  >
                    <span>1. فهرس المحتويات والمحاور</span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${sectionOpen('axes') ? 'rotate-180' : ''}`}
                      style={{ color: 'var(--ink-muted)' }}
                    />
                  </button>
                  {sectionOpen('axes') && (
                    <div className="border-t px-4 py-3 space-y-2" style={{ borderColor: 'var(--border)' }}>
                      {detail.axes.map((ax, i) => (
                        <div key={ax} className="flex items-start gap-2.5 text-xs">
                          <span
                            className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                            style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                          >
                            {i + 1}
                          </span>
                          <span className="leading-relaxed">{ax}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. Official Rules & Ministerial Reasons */}
                <div
                  className="rounded-2xl border overflow-hidden"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => toggleSec('rules')}
                    className="flex w-full items-center justify-between gap-2 p-4 text-sm font-bold"
                  >
                    <span>2. الشرح والقواعد الرسمية</span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${sectionOpen('rules') ? 'rotate-180' : ''}`}
                      style={{ color: 'var(--ink-muted)' }}
                    />
                  </button>
                  {sectionOpen('rules') && (
                    <div className="border-t p-4 space-y-3" style={{ borderColor: 'var(--border)' }}>
                      {detail.rules.map((rc) => (
                        <div
                          key={rc.title}
                          className="rounded-xl border p-3.5 space-y-2"
                          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                        >
                          <div className="text-sm font-bold" style={{ color: 'var(--accent-text)' }}>
                            {rc.title}
                          </div>
                          <p className="text-xs leading-relaxed">{rc.rule}</p>
                          <div className="rounded-lg p-2.5 text-xs" style={{ backgroundColor: 'var(--brand-soft)' }}>
                            <strong style={{ color: 'var(--accent-text)' }}>السبب الوزاري: </strong>
                            <span>{rc.reason}</span>
                          </div>
                          {rc.purpose && (
                            <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                              <strong style={{ color: 'var(--ink)' }}>الغرض / الفائدة البلاغية: </strong>
                              {rc.purpose}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => openInParser(rc.example, detail.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold hover:opacity-80"
                            style={{ color: 'var(--accent-text)' }}
                          >
                            <span className="font-reading text-base">{rc.example}</span>
                            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 3. 4-Step Quick Decision Map */}
                <div
                  className="rounded-2xl border overflow-hidden"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => toggleSec('decision')}
                    className="flex w-full items-center justify-between gap-2 p-4 text-sm font-bold"
                  >
                    <span>3. خريطة القرار السريعة (4 خطوات)</span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${sectionOpen('decision') ? 'rotate-180' : ''}`}
                      style={{ color: 'var(--ink-muted)' }}
                    />
                  </button>
                  {sectionOpen('decision') && (
                    <div className="border-t p-4 space-y-3" style={{ borderColor: 'var(--border)' }}>
                      {detail.decisionSteps.map((row) => (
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
                                onClick={() => openInParser(row.example, detail.id)}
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
                  )}
                </div>

                {/* 4. Clickable Live Examples */}
                <div
                  className="rounded-2xl border overflow-hidden"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <button
                    type="button"
                    onClick={() => toggleSec('examples')}
                    className="flex w-full items-center justify-between gap-2 p-4 text-sm font-bold"
                  >
                    <span>4. أمثلة حيّة قابلة للنقر (تفتح المحلّل فوراً)</span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${sectionOpen('examples') ? 'rotate-180' : ''}`}
                      style={{ color: 'var(--ink-muted)' }}
                    />
                  </button>
                  {sectionOpen('examples') && (
                    <div className="border-t p-4 flex flex-wrap gap-2" style={{ borderColor: 'var(--border)' }}>
                      {detail.liveExamples.map((ex) => (
                        <button
                          key={ex}
                          type="button"
                          onClick={() => openInParser(ex, detail.id)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold hover:opacity-85"
                          style={{
                            borderColor: 'var(--border)',
                            backgroundColor: 'var(--bg)',
                            color: 'var(--ink)',
                          }}
                        >
                          <FileSearch className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
                          <span className="font-reading text-base">{ex}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Bottom Quick Shortcuts */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPairsFilter(detail.id);
                      setStation('pairs');
                    }}
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-opacity hover:opacity-85"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--ink)',
                    }}
                  >
                    <ArrowLeftRight className="h-4 w-4" style={{ color: 'var(--accent-text)' }} />
                    <span>توائم هذا الباب</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBankTopic(detail.id);
                      setTopicFilter('الكل');
                      setVisibleCount(PAGE_SIZE);
                      setOnlyMistakesQuiz(false);
                      setStation('recall');
                    }}
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: 'var(--brand)' }}
                  >
                    <Brain className="h-4 w-4" />
                    <span>وزاريات هذا الباب</span>
                  </button>
                </div>
              </div>
            );
          })()}

          {/* ── STATION 3: Minimal Pairs Bank ── */}
          {station === 'pairs' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {([
                  { id: 'all', label: 'الكل' },
                  { id: 'istifham', label: 'الاستفهام' },
                  { id: 'nafi', label: 'النفي' },
                  { id: 'taqdim', label: 'التقديم والتأخير' },
                  { id: 'tawkid', label: 'التوكيد' },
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
              {MINIMAL_PAIRS.filter((mp) => pairsFilter === 'all' || mp.topic === pairsFilter || (pairsFilter === 'istifham' && !mp.topic)).map((mp) => {
                const mpTopic: BankTopic = mp.topic ?? 'istifham';
                const mpBadge =
                  mpTopic === 'tawkid'
                    ? 'توكيد'
                    : mpTopic === 'taqdim'
                    ? 'تقديم وتأخير'
                    : mpTopic === 'nafi'
                    ? 'نفي'
                    : 'استفهام';
                return (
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
                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0"
                      style={{ backgroundColor: 'var(--surface-subtle)', color: 'var(--ink-secondary)' }}
                    >
                      {mpBadge}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => openInParser(mp.leftText, mpTopic)}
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
                      onClick={() => openInParser(mp.rightText, mpTopic)}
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
                );
              })}
            </div>
          )}

          {/* ── STATION 4: Clean Ministerial Browser (Search, Filter Sheet & Star — No Exam Clutter) ── */}
          {station === 'recall' && (() => {
            const styleOptionsList: Array<{ id: 'all' | BankTopic; label: string; count: number }> = [
              { id: 'all', label: 'الكل', count: ALL_BANK_QUESTIONS.length },
              { id: 'istifham', label: 'الاستفهام', count: ISTIFHAM_QUESTIONS.length },
              { id: 'nafi', label: 'النفي', count: NAFI_QUESTIONS.length },
              { id: 'taqdim', label: 'التقديم والتأخير', count: TAQDIM_QUESTIONS.length },
              { id: 'tawkid', label: 'التوكيد', count: TAWKID_QUESTIONS.length },
              { id: 'nida', label: 'النداء', count: REMAINING_QUESTIONS.filter((q) => q.style === 'nida').length },
              { id: 'taajjub', label: 'التعجب', count: REMAINING_QUESTIONS.filter((q) => q.style === 'taajjub').length },
              { id: 'madh_dham', label: 'المدح والذم', count: REMAINING_QUESTIONS.filter((q) => q.style === 'madh_dham').length },
              { id: 'ard_tahdid', label: 'العرض والتحضيض', count: REMAINING_QUESTIONS.filter((q) => q.style === 'ard_tahdid').length },
              { id: 'tamanni_tarajji', label: 'التمني والترجي', count: REMAINING_QUESTIONS.filter((q) => q.style === 'tamanni_tarajji').length },
              { id: 'tahdhir_ighra', label: 'التحذير والإغراء', count: REMAINING_QUESTIONS.filter((q) => q.style === 'tahdhir_ighra').length },
            ];
            const currentStyleLabel =
              styleOptionsList.find((o) => o.id === bankTopic)?.label || 'الكل';
            const activeFilterCount =
              (topicFilter !== 'الكل' ? 1 : 0) + (recallOnlyStarred ? 1 : 0) + (bankTopic !== 'all' ? 1 : 0);
            const allVisibleRevealed =
              visibleDeck.length > 0 && visibleDeck.every((q) => Boolean(revealedIds[q.id]));

            const toggleRevealAll = () => {
              if (allVisibleRevealed) {
                setRevealedIds((prev) => {
                  const next = { ...prev };
                  for (const q of visibleDeck) delete next[q.id];
                  return next;
                });
              } else {
                setRevealedIds((prev) => {
                  const next = { ...prev };
                  for (const q of visibleDeck) next[q.id] = true;
                  return next;
                });
              }
            };

            return (
              <div className="space-y-3.5">
                {/* Clean Single-Row Top Bar: Search + Filter Button */}
                <div className="flex items-center gap-2">
                  <div
                    className="flex flex-1 min-w-0 items-center gap-2 rounded-xl border px-3 min-h-[44px]"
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
                      placeholder="ابحث في النص أو السنة أو الأداة..."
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

                  <button
                    type="button"
                    onClick={() => setRecallFilterOpen(true)}
                    className="relative inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-opacity hover:opacity-85"
                    style={{
                      backgroundColor: activeFilterCount > 0 ? 'var(--brand-soft)' : 'var(--surface)',
                      borderColor: activeFilterCount > 0 ? 'var(--brand-soft-border)' : 'var(--border)',
                      color: activeFilterCount > 0 ? 'var(--accent-text)' : 'var(--ink)',
                    }}
                  >
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                    <span>تصفية</span>
                    {activeFilterCount > 0 && (
                      <span
                        className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white tabular-nums"
                        style={{ backgroundColor: 'var(--brand)' }}
                      >
                        {activeFilterCount}
                      </span>
                    )}
                  </button>
                </div>

                {/* Quiet Status Row: RIGHT count + removable chips | LEFT Saved ★ & Reveal/Hide All */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0" style={{ color: 'var(--ink-secondary)' }}>
                    <span className="font-semibold tabular-nums">
                      {currentStyleLabel} • {recallDeck.length} سؤالاً
                    </span>
                    {topicFilter !== 'الكل' && (
                      <button
                        type="button"
                        onClick={() => {
                          setTopicFilter('الكل');
                          setVisibleCount(PAGE_SIZE);
                        }}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--accent-text)' }}
                      >
                        <span>{topicFilter}</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {recallOnlyStarred && (
                      <button
                        type="button"
                        onClick={() => {
                          setRecallOnlyStarred(false);
                          setVisibleCount(PAGE_SIZE);
                        }}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
                      >
                        <span>المحفوظة ★</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setRecallOnlyStarred((v) => !v);
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className="rounded-lg px-2 py-1 text-[11px] font-semibold transition-opacity"
                      style={{
                        backgroundColor: recallOnlyStarred ? 'var(--brand-soft)' : 'transparent',
                        color: recallOnlyStarred ? 'var(--accent-text)' : 'var(--ink-secondary)',
                      }}
                    >
                      المحفوظة ★ ({recall.starredIds.length})
                    </button>
                    {visibleDeck.length > 0 && (
                      <button
                        type="button"
                        onClick={toggleRevealAll}
                        className="rounded-lg px-2 py-1 text-[11px] font-semibold hover:opacity-80"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        {allVisibleRevealed ? 'إخفاء الكل' : 'إظهار الكل'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Calm Reference Cards */}
                {visibleDeck.length > 0 ? (
                  <div className="space-y-3">
                    {visibleDeck.map((q) => {
                      const isRevealed = Boolean(revealedIds[q.id]);
                      const isStarred = recall.starredIds.includes(q.id);
                      return (
                        <div
                          key={q.id}
                          className="rounded-2xl border p-4 sm:p-5 space-y-3"
                          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                        >
                          {/* Meta Bar: Quiet Category + Years + Star */}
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
                                  className="rounded-full px-2 py-0.5 font-medium tabular-nums"
                                  style={{ backgroundColor: 'var(--bg)', color: 'var(--ink-muted)' }}
                                >
                                  {yr}
                                </span>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleStar(q.id)}
                              aria-label="حفظ السؤال"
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
                          <p
                            className="font-reading text-xl sm:text-2xl leading-[1.88] selectable-text"
                            style={{ color: 'var(--ink)' }}
                          >
                            {q.text}
                          </p>

                          {/* Ministerial Question in warm gold */}
                          {q.question !== q.text && (
                            <div className="text-sm font-semibold" style={{ color: '#E6B85C' }}>
                              س: {q.question}
                            </div>
                          )}

                          {/* Calm Subtle Toggle Row */}
                          <button
                            type="button"
                            onClick={() => setRevealedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-85"
                            style={{
                              borderColor: 'var(--border)',
                              backgroundColor: 'var(--bg)',
                              color: isRevealed ? 'var(--accent-text)' : 'var(--ink-secondary)',
                            }}
                          >
                            <span>{isRevealed ? 'إخفاء الجواب' : 'عرض الجواب'}</span>
                            {isRevealed ? (
                              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>

                          {isRevealed && (
                            <div className="space-y-2.5 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                              <div className="rounded-xl p-3.5 space-y-1" style={{ backgroundColor: 'var(--brand-soft)' }}>
                                <div className="text-[11px] font-bold" style={{ color: 'var(--accent-text)' }}>
                                  الجواب والسبب الوزاري
                                </div>
                                <p className="text-sm font-semibold leading-relaxed selectable-text">{q.answer}</p>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onCopy(`${q.text}\nس: ${q.question}\nج: ${q.answer}`)
                                  }
                                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold hover:opacity-85"
                                  style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
                                >
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>نسخ</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openInParser(q.text, q.topic ?? q.style ?? 'istifham')
                                  }
                                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold hover:opacity-85"
                                  style={{ borderColor: 'var(--brand-soft-border)', color: 'var(--accent-text)' }}
                                >
                                  <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>تحليل في المحلّل</span>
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
                    لا توجد أسئلة مطابقة لهذا البحث أو التصفية حالياً.
                  </div>
                )}

                {/* Bottom Filter Sheet / Drawer */}
                {recallFilterOpen && (
                  <div
                    className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center"
                    style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
                    onClick={() => setRecallFilterOpen(false)}
                  >
                    <div
                      className="w-full sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border p-5 space-y-5"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold">تصفية بنك الوزاريات</h3>
                        <button
                          type="button"
                          aria-label="إغلاق التصفية"
                          onClick={() => setRecallFilterOpen(false)}
                          className="flex h-9 w-9 items-center justify-center rounded-full border"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Style Picker (grid-cols-2, zero clipping) */}
                      <div className="space-y-2">
                        <div className="text-xs font-bold" style={{ color: 'var(--ink-secondary)' }}>
                          الأسلوب
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {styleOptionsList.map((opt) => {
                            const selected = bankTopic === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => {
                                  setBankTopic(opt.id);
                                  setTopicFilter('الكل');
                                  setVisibleCount(PAGE_SIZE);
                                }}
                                className="flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold"
                                style={{
                                  borderColor: selected ? 'var(--brand)' : 'var(--border)',
                                  backgroundColor: selected ? 'var(--brand)' : 'var(--bg)',
                                  color: selected ? '#FFFFFF' : 'var(--ink)',
                                }}
                              >
                                <span className="truncate">{opt.label}</span>
                                <span className="tabular-nums opacity-80">{opt.count}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Sub-topics (flex-wrap, no horizontal clipping) */}
                      {activeSubTopics.length > 1 && (
                        <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
                          <div className="text-xs font-bold" style={{ color: 'var(--ink-secondary)' }}>
                            المحور الفرعي
                          </div>
                          <div className="flex flex-wrap gap-1.5">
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
                                  className="min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold"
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
                        </div>
                      )}

                      {/* Saved Only Toggle */}
                      <label
                        className="flex items-center justify-between gap-4 border-t pt-4 cursor-pointer"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <span className="text-sm font-semibold">المحفوظة فقط ★ ({recall.starredIds.length})</span>
                        <input
                          type="checkbox"
                          checked={recallOnlyStarred}
                          onChange={(e) => {
                            setRecallOnlyStarred(e.target.checked);
                            setVisibleCount(PAGE_SIZE);
                          }}
                          className="h-5 w-5 accent-[#9D174D]"
                        />
                      </label>

                      {/* Action Buttons */}
                      <div className="grid grid-cols-2 gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setBankTopic('all');
                            setTopicFilter('الكل');
                            setRecallOnlyStarred(false);
                            setRecallSearch('');
                            setVisibleCount(PAGE_SIZE);
                          }}
                          className="min-h-[44px] rounded-xl border text-xs font-bold"
                          style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
                        >
                          إعادة ضبط
                        </button>
                        <button
                          type="button"
                          onClick={() => setRecallFilterOpen(false)}
                          className="min-h-[44px] rounded-xl text-xs font-bold text-white"
                          style={{ backgroundColor: 'var(--brand)' }}
                        >
                          عرض النتائج ({recallDeck.length})
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* ── STATION 5: Full Exam Simulator (امتحان) ── */}
          {station === 'exam' && (
            <ExamSimulator
              allQuestions={examQuestions}
              styleOptions={examStyleOptions}
              wrongIds={recall.wrongIds}
              onRecordAnswer={markAnswer}
              onRemoveWrongId={removeWrongId}
              onExamActiveChange={setExamCanvasActive}
              onRegisterBackHandler={(fn) => {
                examBackHandlerRef.current = fn;
              }}
            />
          )}
        </div>
      </main>
    </div>
  );
};
