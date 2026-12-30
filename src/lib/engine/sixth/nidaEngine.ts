/**
 * ARRAB Phase 8.5 — Iraqi Sixth Scientific Ministerial Nida Engine (أسلوب النداء).
 * Strictly general, rule-based, offline, zero imports from benchmark/.
 */

import type { SixthStyleType } from '../../../types/arrab';
import { cleanExamQuestion } from './questionCleaner';

export interface SimpleSixthResult {
  cleanedText: string;
  removedWrappers: string[];
  styleType: SixthStyleType;
  roleKey: string;
  typeLabel: string;
  targetItem: string;
  toolLabel?: string;
  ministerialReason: string;
  overlappingStyles: string[];
  confidence: 'high' | 'medium';
}

const AR_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

function normWord(w: string): string {
  return w
    .replace(AR_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[.,،؛:؟!«»"'()[\]{}<>|/\\…﴿﴾]/g, '')
    .trim();
}

function splitTokens(s: string): string[] {
  return s
    .replace(/[.,،؛:«»"'()[\]{}<>|/\\…﴿﴾]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/[؟!]+$/g, '').trim())
    .filter(Boolean);
}

const PROPER_NAMES = new Set(['نوح', 'زكريا', 'محمد', 'احمد', 'علي', 'موسي', 'عيسي', 'يوسف', 'بغداد', 'ابراهيم']);
const MURAKHKHAM = new Set(['بثين', 'صاح', 'اميم', 'فاطم', 'عبل', 'جعف']);
const MUSHTAQ = new Set(['نبي', 'رسول', 'مسلم', 'مؤمن', 'طالب', 'كاتب', 'كريم', 'عظيم', 'مسافر', 'مجتهد', 'ظالم', 'عالم', 'قارئ']);

export function hasNidaCue(rawText: string): boolean {
  const toks = splitTokens(rawText).map(normWord);
  if (!toks.length) return false;
  if (toks.includes('اللهم')) return true;
  const f = toks[0];
  return f === 'يا' || f === 'ايا' || f === 'هيا' || (f === 'اي' && toks.length >= 2) || f === 'ابغداد' || f === 'اجارتنا';
}

export function analyzeNida(rawText: string): SimpleSixthResult {
  const { cleanedText: cleaned, removedWrappers } = cleanExamQuestion(rawText);
  const tokensRaw = splitTokens(cleaned);
  const tokens = tokensRaw.map(normWord);
  const overlaps: string[] = [];

  // 1. اللهمَّ (ميم مشددة عوض عن يا)
  if (tokens.includes('اللهم')) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'nida',
      roleKey: 'nida_allahumma',
      typeLabel: 'منادى علم مفرد (اللهمَّ)',
      targetItem: 'اللهمَّ',
      toolLabel: 'محذوفة (عُوّض عنها بالميم المشددة)',
      ministerialReason: 'لفظ الجلالة منادى علم مفرد مبني على الضم في محل نصب، والميم المشددة عوض عن حرف النداء المحذوف «يا»',
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // Locate vocative particle
  let toolIdx = tokens.findIndex((t) => t === 'يا' || t === 'ايا' || t === 'هيا' || t === 'اي');
  let toolNorm = toolIdx >= 0 ? tokens[toolIdx] : '';
  if (toolIdx < 0 && tokens[0]?.startsWith('ا') && (tokens[0] === 'ابغداد' || tokens[0] === 'اجارتنا')) {
    const stem = tokensRaw[0].slice(1);
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'nida',
      roleKey: 'nida_mufrad',
      typeLabel: 'منادى مبني (الهمزة لنداء القريب)',
      targetItem: stem,
      toolLabel: 'الهمزة (لنداء القريب)',
      ministerialReason: `الهمزة أداة نداء للقريب؛ والمنادى (${stem}) مبني على ما يُرفع به في محل نصب`,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  const toolLabel =
    toolNorm === 'ايا' || toolNorm === 'هيا'
      ? `${tokensRaw[toolIdx]} (لنداء البعيد)`
      : toolNorm === 'اي'
      ? `${tokensRaw[toolIdx]} (لنداء القريب)`
      : 'يا (لنداء القريب والبعيد)';

  const munadaIdx = toolIdx >= 0 ? toolIdx + 1 : 0;
  const munada = tokens[munadaIdx] || '';
  const munadaRaw = tokensRaw[munadaIdx] || '';
  const nextTok = tokens[munadaIdx + 1] || '';
  const nextRaw = tokensRaw[munadaIdx + 1] || '';

  // 2. يا أيّها / يا أيّتها + جامد (بدل) vs مشتق (نعت)
  if ((munada === 'ايها' || munada === 'ايتها') && nextTok) {
    const bare = nextTok.replace(/^ال/, '');
    const isMushtaq = MUSHTAQ.has(bare);
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'nida',
      roleKey: isMushtaq ? 'nida_ayyuha_naat' : 'nida_ayyuha_badal',
      typeLabel: isMushtaq ? 'يا أيّها + مشتق (نعت مرفوع)' : 'يا أيّها + جامد (بدل مرفوع)',
      targetItem: nextRaw,
      toolLabel,
      ministerialReason: isMushtaq
        ? `«أيّ» منادى مبني على الضم، و(${nextRaw}) نعت مرفوع لأنه اسم مشتق`
        : `«أيّ» منادى مبني على الضم، و(${nextRaw}) بدل مرفوع لأنه اسم جامد`,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // 3. يا أبتِ / يا أمّتِ / يا أبي / يا أمّي
  if (/^(ابت|امت|ابي|امي|ابانا)$/.test(munada)) {
    const isTa = munada === 'ابت' || munada === 'امت';
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'nida',
      roleKey: 'nida_mudaf',
      typeLabel: 'منادى معرب منصوب (مضاف)',
      targetItem: munadaRaw,
      toolLabel,
      ministerialReason: isTa
        ? `منادى مضاف منصوب بالفتحة المقدرة، وحُذفت ياء المتكلم وعُوّض عنها بالتاء المكسورة`
        : `منادى مضاف منصوب (بالفتحة المقدرة أو الألف في الأسماء الخمسة مثل أبانا)`,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // 4. مرخّم (يا بثينُ / يا صاحِ)
  if (MURAKHKHAM.has(munada)) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'nida',
      roleKey: 'nida_murakhkham',
      typeLabel: 'منادى مرخّم (مبني في محل نصب)',
      targetItem: munadaRaw,
      toolLabel,
      ministerialReason: `منادى مرخّم (حُذف آخره للتخفيف) مبني على الضم المقدر على الحرف المحذوف أو الكسر في محل نصب`,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // 5. علم مفرد
  if (PROPER_NAMES.has(munada)) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'nida',
      roleKey: 'nida_mufrad',
      typeLabel: 'منادى مبني (علم مفرد)',
      targetItem: munadaRaw,
      toolLabel,
      ministerialReason: `منادى علم مفرد مبني على الضم (أو ما يُرفع به) في محل نصب`,
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // 6. شبيه بالمضاف (منوّن بالنصب مثل ظالماً الفقراءَ / رافعاً رايةَ / غائباً بلقائه)
  if (/\u064B/.test(munadaRaw) && nextTok && !['و', 'يا'].includes(nextTok)) {
    if (nextRaw.startsWith('و') || nextTok === 'في') {
      return {
        cleanedText: cleaned,
        removedWrappers,
        styleType: 'nida',
        roleKey: 'nida_nakira_ghayr',
        typeLabel: 'منادى معرب منصوب (نكرة غير مقصودة)',
        targetItem: munadaRaw,
        toolLabel,
        ministerialReason: 'منادى نكرة غير مقصودة معرب منصوب بالفتحة الظاهرة',
        overlappingStyles: overlaps,
        confidence: 'high',
      };
    }
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'nida',
      roleKey: 'nida_shabih',
      typeLabel: 'منادى معرب منصوب (شبيه بالمضاف)',
      targetItem: `${munadaRaw} ${nextRaw}`,
      toolLabel,
      ministerialReason: 'منادى شبيه بالمضاف (منوّن وتلاه معمول أو جار ومجرور يتمّم معناه) فهو معرب منصوب',
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // 7. مضاف (مثل يا حبيبي / يا صاحبي السجن / يا ظالم الفقراء)
  if (/(ي|نا|كم|هم|ها|ه|ك)$/.test(munada) && munada.length >= 4 && !PROPER_NAMES.has(munada)) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'nida',
      roleKey: 'nida_mudaf',
      typeLabel: 'منادى معرب منصوب (مضاف)',
      targetItem: munadaRaw,
      toolLabel,
      ministerialReason: 'منادى مضاف إلى ضمير أو اسم بعده فهو معرب منصوب',
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // 8. نكرة غير مقصودة (منونة بالنصب)
  if (/\u064B/.test(munadaRaw)) {
    return {
      cleanedText: cleaned,
      removedWrappers,
      styleType: 'nida',
      roleKey: 'nida_nakira_ghayr',
      typeLabel: 'منادى معرب منصوب (نكرة غير مقصودة)',
      targetItem: munadaRaw,
      toolLabel,
      ministerialReason: 'منادى نكرة غير مقصودة معرب منصوب وعلامة نصبه الفتحة الظاهرة',
      overlappingStyles: overlaps,
      confidence: 'high',
    };
  }

  // 9. نكرة مقصودة (default مبني على الضم مثل يا قلبُ / يا جبالُ / يا منازلُ)
  return {
    cleanedText: cleaned,
    removedWrappers,
    styleType: 'nida',
    roleKey: 'nida_nakira_maqsuda',
    typeLabel: 'منادى مبني (نكرة مقصودة)',
    targetItem: munadaRaw,
    toolLabel,
    ministerialReason: 'منادى نكرة مقصودة مبني على الضم (أو ما يُرفع به) في محل نصب',
    overlappingStyles: overlaps,
    confidence: 'medium',
  };
}
