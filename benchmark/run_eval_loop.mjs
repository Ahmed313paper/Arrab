#!/usr/bin/env node
/**
 * ARRAB فيز Lab v2 — Automated Evaluation, Perturbation, Calibration & Self-Improvement Runner.
 *
 * Strictly isolated inside benchmark/. Run via `npx tsx benchmark/run_eval_loop.mjs ...`.
 * Zero imports from benchmark/ exist inside src/.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

import {
  ENGINE_VERSION,
  analyzeWithLocalEngine,
  clearEngineCache,
} from '../src/lib/engine/arrabEngine.ts';
import { routeInput } from '../src/lib/router.ts';
import { VERIFIED_CORPUS_SEED } from '../src/data/corpusSeed.ts';
import { LEXICON_SEED } from '../src/data/lexiconSeed.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATASETS_DIR = path.join(__dirname, 'datasets');
const REPORTS_DIR = path.join(__dirname, 'reports');
const EXPORTS_DIR = path.join(__dirname, 'exports');

const HISTORY_PATH = path.join(REPORTS_DIR, 'history.jsonl');
const BASELINE_PATH = path.join(REPORTS_DIR, 'baseline.json');
const PREVIOUS_PATH = path.join(REPORTS_DIR, 'previous.json');
const REPORT_HTML_PATH = path.join(REPORTS_DIR, 'report.html');
const HARD_JSONL_PATH = path.join(EXPORTS_DIR, 'hard_examples.jsonl');

fs.mkdirSync(REPORTS_DIR, { recursive: true });
fs.mkdirSync(EXPORTS_DIR, { recursive: true });

// ============================================================================
// CLI Argument Parsing
// ============================================================================
function parseArgs(argv) {
  const opts = {
    split: 'dev', // dev (runs dev + val), val, holdout, real_bugs, all
    mode: 'rules', // rules | hybrid | with-memory
    reveal: false,
    saveBaseline: false,
    compareBaseline: false,
    exportJsonl: false,
    label: '',
  };
  for (const arg of argv) {
    if (arg.startsWith('--split=')) opts.split = arg.slice(8);
    else if (arg.startsWith('--mode=')) opts.mode = arg.slice(7);
    else if (arg === '--reveal') opts.reveal = true;
    else if (arg === '--save-baseline') opts.saveBaseline = true;
    else if (arg === '--compare-baseline') opts.compareBaseline = true;
    else if (arg === '--export-jsonl') opts.exportJsonl = true;
    else if (arg.startsWith('--label=')) opts.label = arg.slice(8);
  }
  return opts;
}

function getGitSha() {
  try {
    return execSync('git rev-parse --short=7 HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function stripDiacriticsAndPunct(text) {
  return String(text || '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[.,،؛:؟!«»"'()[\]{}<>|/\\…]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasDiacritics(text) {
  return /[\u064B-\u065F\u0670]/.test(String(text || ''));
}

// ============================================================================
// Role / Case / Sign Extraction & Matching
// ============================================================================
function normalizeArabicText(s) {
  return String(s || '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

function matchesRole(word, expectedRole, validAlternatives = []) {
  const candidates = [expectedRole, ...validAlternatives];
  const combined = normalizeArabicText(`${word.shortTag} ${word.examSummary}`);

  for (const rawRole of candidates) {
    const r = normalizeArabicText(rawRole);
    if (!r) continue;
    // Direct substring checks with disambiguation
    if (r === 'مفعول به ثان') {
      if (combined.includes('مفعول به ثان')) return true;
      continue;
    }
    if (r === 'مفعول به اول') {
      if (combined.includes('مفعول به اول')) return true;
      continue;
    }
    if (r === 'مفعول به') {
      if (
        combined.includes('مفعول به') &&
        !combined.includes('مفعول مطلق') &&
        !combined.includes('مفعول لاجله')
      ) {
        return true;
      }
      continue;
    }
    if (r === 'نائب فاعل') {
      if (combined.includes('نائب فاعل')) return true;
      continue;
    }
    if (r === 'فاعل') {
      if (combined.includes('فاعل') && !combined.includes('نائب فاعل')) return true;
      continue;
    }
    if (r === 'اسم كان') {
      if (
        combined.includes('اسم كان') ||
        /اسم (اصبح|امسي|ظل|صار|ليس|ما زال|بات|اضحي)/.test(combined)
      ) {
        return true;
      }
      continue;
    }
    if (r === 'خبر كان') {
      if (
        combined.includes('خبر كان') ||
        /خبر (اصبح|امسي|ظل|صار|ليس|ما زال|بات|اضحي)/.test(combined)
      ) {
        return true;
      }
      continue;
    }
    if (r === 'اسم ان') {
      if (
        combined.includes('اسم ان') ||
        /اسم (كان|لكن|ليت|لعل)/.test(combined)
      ) {
        return true;
      }
      continue;
    }
    if (r === 'خبر ان') {
      if (
        combined.includes('خبر ان') ||
        /خبر (كان|لكن|ليت|لعل)/.test(combined)
      ) {
        return true;
      }
      continue;
    }
    if (r === 'خبر') {
      if (
        combined.includes('خبر') &&
        !combined.includes('خبر كان') &&
        !combined.includes('خبر ان') &&
        !/خبر (اصبح|امسي|ظل|صار|ليس|ليت|لعل|لكن)/.test(combined)
      ) {
        return true;
      }
      continue;
    }
    if (r === 'نعت') {
      if (combined.includes('نعت') || combined.includes('صفه')) return true;
      continue;
    }
    if (r === 'بدل مطابق') {
      if (combined.includes('بدل')) return true;
      continue;
    }
    if (r === 'توكيد معنوي') {
      if (combined.includes('توكيد')) return true;
      continue;
    }
    if (r === 'فعل ماض') {
      if (combined.includes('فعل ماض')) return true;
      continue;
    }
    if (r === 'فعل مضارع') {
      if (combined.includes('فعل مضارع')) return true;
      continue;
    }
    if (r === 'فعل امر') {
      if (combined.includes('فعل امر')) return true;
      continue;
    }
    if (r === 'لا النافيه') {
      if (combined.includes('لا النافيه') || (combined.includes('حرف نفي') && !combined.includes('نهي'))) {
        return true;
      }
      continue;
    }
    if (r === 'لا الناهيه') {
      if (combined.includes('لا الناهيه') || combined.includes('حرف نهي')) return true;
      continue;
    }
    if (combined.includes(r)) return true;
  }
  return false;
}

function matchesCase(word, expectedCase) {
  const summary = normalizeArabicText(`${word.shortTag} ${word.examSummary}`);
  if (expectedCase === 'مرفوع') {
    return (
      word.role === 'nominative' ||
      summary.includes('مرفوع') ||
      summary.includes('في محل رفع')
    );
  }
  if (expectedCase === 'منصوب') {
    return (
      word.role === 'accusative' ||
      summary.includes('منصوب') ||
      summary.includes('في محل نصب')
    );
  }
  if (expectedCase === 'مجرور') {
    return (
      word.role === 'genitive' ||
      summary.includes('مجرور') ||
      summary.includes('في محل جر')
    );
  }
  if (expectedCase === 'مجزوم') {
    return summary.includes('مجزوم') || summary.includes('في محل جزم');
  }
  if (expectedCase === 'مبني') {
    return word.role === 'indeclinable' || summary.includes('مبني');
  }
  return false;
}

function matchesSign(word, expectedSign) {
  const summary = normalizeArabicText(word.examSummary);
  const s = normalizeArabicText(expectedSign);
  if (s === 'الضمه') return summary.includes('الضمه') && !summary.includes('المقدره');
  if (s === 'الفتحه') return summary.includes('الفتحه') && !summary.includes('نيابه') && !summary.includes('المقدره');
  if (s === 'الكسره') return summary.includes('الكسره') && !summary.includes('نيابه') && !summary.includes('المقدره');
  if (s === 'الضمه المقدره') return summary.includes('الضمه المقدره');
  if (s === 'الفتحه المقدره') return summary.includes('الفتحه المقدره');
  if (s === 'الكسره المقدره') return summary.includes('الكسره المقدره');
  if (s === 'الكسره نيابه عن الفتحه') return summary.includes('الكسره نيابه');
  if (s === 'الفتحه نيابه عن الكسره') return summary.includes('الفتحه نيابه');
  if (s === 'الالف') return summary.includes('الالف');
  if (s === 'الواو') return summary.includes('الواو');
  if (s === 'الياء') return summary.includes('الياء');
  if (s === 'ثبوت النون') return summary.includes('ثبوت النون');
  if (s === 'حذف النون') return summary.includes('حذف النون');
  if (s === 'حذف حرف العله') return summary.includes('حذف حرف العله');
  if (s === 'السكون') return summary.includes('السكون');
  if (s === 'الفتح') return summary.includes('الفتح');
  if (s === 'الضم') return summary.includes('الضم');
  if (s === 'الكسر') return summary.includes('الكسر');
  return summary.includes(s);
}

// ============================================================================
// Hard Contradictions & Cross-Word Consistency Checks
// ============================================================================
function detectHardContradictions(words) {
  const issues = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const sumNorm = normalizeArabicText(w.examSummary);
    const isIndec = w.role === 'indeclinable' || sumNorm.includes('مبني');

    // 1. Word ending in tanween fath (اً / ً) labeled مرفوع or مجرور
    if (!isIndec && /(\u064B|اً|ًا)$/.test(w.surface)) {
      if (w.role === 'nominative' || sumNorm.includes('مرفوع وعلامه رفعه الضمه')) {
        issues.push({
          wordIndex: i,
          surface: w.surface,
          code: 'tanween_fath_marked_marfu',
          detail: `«${w.surface}» ينتهي بتنوين فتح لكنه أُعرب مرفوعاً (${w.shortTag})`,
        });
      } else if (w.role === 'genitive' || sumNorm.includes('مجرور وعلامه جره الكسره')) {
        issues.push({
          wordIndex: i,
          surface: w.surface,
          code: 'tanween_fath_marked_majrur',
          detail: `«${w.surface}» ينتهي بتنوين فتح لكنه أُعرب مجروراً (${w.shortTag})`,
        });
      }
    }

    // 2. Explicit tanween damm (ٌ) labeled منصوب or مجرور
    if (!isIndec && /\u064C$/.test(w.surface) && (w.role === 'accusative' || w.role === 'genitive')) {
      issues.push({
        wordIndex: i,
        surface: w.surface,
        code: 'tanween_damm_case_clash',
        detail: `«${w.surface}» منوّن بالضم لكنه أُعرب ${w.shortTag}`,
      });
    }

    // 3. Badge case != examSummary primary case
    const firstClause = sumNorm.split(/[؛،.]/)[0] || sumNorm;
    if (w.role === 'nominative' && (firstClause.includes('منصوب') || firstClause.includes('مجرور')) && !firstClause.includes('مرفوع')) {
      issues.push({
        wordIndex: i,
        surface: w.surface,
        code: 'case_vs_summary_mismatch',
        detail: `الشارة nominative تناقض الملخص الامتحاني لـ«${w.surface}»`,
      });
    } else if (w.role === 'accusative' && (firstClause.includes('مرفوع') || firstClause.includes('مجرور')) && !firstClause.includes('منصوب')) {
      issues.push({
        wordIndex: i,
        surface: w.surface,
        code: 'case_vs_summary_mismatch',
        detail: `الشارة accusative تناقض الملخص الامتحاني لـ«${w.surface}»`,
      });
    } else if (w.role === 'genitive' && (firstClause.includes('مرفوع') || firstClause.includes('منصوب')) && !firstClause.includes('مجرور')) {
      issues.push({
        wordIndex: i,
        surface: w.surface,
        code: 'case_vs_summary_mismatch',
        detail: `الشارة genitive تناقض الملخص الامتحاني لـ«${w.surface}»`,
      });
    }
  }
  return issues;
}

function detectCrossWordConsistencyErrors(words) {
  const issues = [];
  let verbCount = 0;
  let subjectCount = 0;
  let hasNasikhOnly = false;
  let hasNonNasikhVerb = false;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const tag = normalizeArabicText(w.shortTag);
    const prevTag = i > 0 ? normalizeArabicText(words[i - 1].shortTag) : '';

    if (tag.includes('فعل ناسخ') || tag.includes('حرف ناسخ')) {
      hasNasikhOnly = true;
    } else if (w.lexicon?.wordClass === 'verb' || tag.includes('فعل')) {
      verbCount++;
      hasNonNasikhVerb = true;
    }

    if (tag.includes('فاعل') && !tag.includes('نائب فاعل')) {
      subjectCount++;
    }

    // Preposition followed by non-genitive declinable noun
    if (
      prevTag.includes('حرف جر') &&
      w.role !== 'genitive' &&
      w.role !== 'indeclinable' &&
      !tag.includes('مجرور') &&
      !tag.includes('ضمير') &&
      !tag.includes('اشاره') &&
      !tag.includes('موصول')
    ) {
      issues.push({
        code: 'prep_followed_by_non_genitive',
        detail: `حرف الجر «${words[i - 1].surface}» تلاه «${w.surface}» بغير الجر (${w.shortTag})`,
      });
    }

    // Direct object attached to كان / إنّ when no regular verb exists
    if (hasNasikhOnly && !hasNonNasikhVerb && tag.includes('مفعول به')) {
      issues.push({
        code: 'object_on_nasikh',
        detail: `أُعرب «${w.surface}» مفعولاً به في جملة ناسخة بلا فعل متعدٍ`,
      });
    }
  }

  if (verbCount === 1 && subjectCount > 1) {
    issues.push({
      code: 'duplicate_subject_single_verb',
      detail: `وُجد ${subjectCount} فاعل لفعل واحد في الجملة`,
    });
  }

  return issues;
}

// ============================================================================
// Error Cluster Classifier
// ============================================================================
function classifyErrorCluster(item, target, word, outcome, hardContradictions) {
  if (!word) return 'token_alignment_mismatch';
  const hcForTarget = hardContradictions.find((h) => h.wordIndex === target.wordIndex);
  if (hcForTarget) return hcForTarget.code;

  if (outcome.confidence === 'low') return 'low_confidence_abstention';

  const expRole = target.expectedRole;
  const expSign = target.expectedSign;
  const gotTag = normalizeArabicText(word.shortTag);

  if (expRole === 'حال') {
    if (gotTag.includes('فاعل') || gotTag.includes('مبتدا') || gotTag.includes('خبر')) {
      return 'hidden_subject_hal_missed';
    }
    if (gotTag.includes('مفعول به')) return 'hal_confused_with_object';
    return 'hal_missed';
  }
  if (expRole === 'مفعول لأجله') return 'mafoul_liajlih_missed';
  if (expRole === 'تمييز') return 'tamyiz_missed';
  if (expRole === 'نائب فاعل') return 'passive_naib_fail_missed';
  if (expRole === 'مفعول به ثان') return 'ditransitive_second_obj_missed';
  if (expRole === 'بدل مطابق') return 'badal_missed';
  if (expRole === 'توكيد معنوي') return 'tawkid_missed';
  if (expRole === 'نعت') return 'naat_missed';
  if (expRole === 'مستثنى') return 'exception_missed';
  if (expRole === 'منادى') return 'vocative_missed';
  if (expRole === 'خبر كان' || expRole === 'اسم كان') return 'kana_sister_missed';
  if (expRole === 'خبر إن' || expRole === 'اسم إن') return 'inna_sister_missed';
  if (expSign === 'الفتحة نيابة عن الكسرة') return 'diptote_genitive_sign_missed';
  if (expSign === 'حذف حرف العلة') return 'weak_jussive_sign_missed';
  if (expSign === 'ثبوت النون' || expSign === 'حذف النون') return 'five_verbs_sign_missed';
  if (expSign.includes('المقدرة')) return 'estimated_vowel_sign_missed';
  if (expRole === 'فعل مضارع' && (target.expectedCase === 'منصوب' || target.expectedCase === 'مجزوم')) {
    return 'present_mood_missed';
  }
  return `other_${item.category}`;
}

// ============================================================================
// Split Evaluator
// ============================================================================
function runEngineForMode(sentence, mode) {
  if (mode === 'rules') {
    clearEngineCache();
    return analyzeWithLocalEngine(sentence, 'prose');
  }
  if (mode === 'with-memory') {
    // Verify routing with a synthetic neighboring userEntry does not corrupt this sentence
    const neighborEntry = {
      id: 'mem_probe_neighbor',
      kind: 'prose',
      title: 'الكتاب مفيد جدا',
      vocalizedText: 'الكتاب مفيد جدا',
      normalizedText: 'الكتاب مفيد جدا',
      source: 'imported_json',
      words: [],
      sentences: [],
      createdAt: '',
      updatedAt: '',
    };
    const routed = routeInput({
      text: sentence,
      modeHint: 'prose',
      corpusEntries: VERIFIED_CORPUS_SEED,
      userEntries: [neighborEntry],
      lexiconItems: LEXICON_SEED,
    });
    if (routed.type === 'entry_hit') {
      return {
        entry: routed.entry,
        confidence: 'high',
        ambiguities: [],
        recognizedWords: [],
      };
    }
    return analyzeWithLocalEngine(sentence, 'prose');
  }
  // hybrid fallback (honestly handled at top-level)
  clearEngineCache();
  return analyzeWithLocalEngine(sentence, 'prose');
}

function evaluateSplit(splitName, items, mode) {
  let totalTargets = 0;
  let roleHits = 0;
  let caseHits = 0;
  let signHits = 0;
  let fullTargetHits = 0;

  let hardContradictionCount = 0;
  let crossWordErrorCount = 0;

  let highConfTargets = 0;
  let highConfCorrect = 0;
  let errorItems = 0;
  let abstainedErrorItems = 0;

  // Perturbation / Diacritics Gap tracking
  let vowelledTargets = 0;
  let vowelledHits = 0;
  let unvowelledTwinHits = 0;

  const latenciesMs = [];
  const categoryStats = {};
  const errorClusters = {};
  const pairOutcome = new Map(); // pairId -> { total, passed, ids }
  const itemResults = [];

  for (const item of items) {
    const t0 = performance.now();
    const outcome = runEngineForMode(item.sentence, mode);
    const dt = performance.now() - t0;
    latenciesMs.push(dt);

    const words = outcome.entry.words || [];
    const hardContradictions = detectHardContradictions(words);
    const crossErrors = detectCrossWordConsistencyErrors(words);

    hardContradictionCount += hardContradictions.length;
    crossWordErrorCount += crossErrors.length;

    const isUncertain =
      outcome.confidence !== 'high' || (outcome.ambiguities && outcome.ambiguities.length > 0);
    const isHighConf = !isUncertain;

    if (!categoryStats[item.category]) {
      categoryStats[item.category] = { total: 0, passed: 0, roleHits: 0, caseHits: 0, signHits: 0 };
    }

    let itemAllPassed = true;
    const targetDetails = [];
    const itemClusters = [];

    for (const target of item.targets) {
      totalTargets++;
      categoryStats[item.category].total++;
      const w = words[target.wordIndex];

      const roleOk = w ? matchesRole(w, target.expectedRole, target.validAlternatives || []) : false;
      const caseOk = w ? matchesCase(w, target.expectedCase) : false;
      const signOk = w ? matchesSign(w, target.expectedSign) : false;
      const allOk = roleOk && caseOk && signOk;

      if (roleOk) {
        roleHits++;
        categoryStats[item.category].roleHits++;
      }
      if (caseOk) {
        caseHits++;
        categoryStats[item.category].caseHits++;
      }
      if (signOk) {
        signHits++;
        categoryStats[item.category].signHits++;
      }
      if (allOk) {
        fullTargetHits++;
        categoryStats[item.category].passed++;
      } else {
        itemAllPassed = false;
        const cluster = classifyErrorCluster(item, target, w, outcome, hardContradictions);
        errorClusters[cluster] = (errorClusters[cluster] || 0) + 1;
        itemClusters.push(cluster);
      }

      if (isHighConf) {
        highConfTargets++;
        if (allOk) highConfCorrect++;
      }

      targetDetails.push({
        wordIndex: target.wordIndex,
        surface: w?.surface || '∅',
        expected: `${target.expectedRole} (${target.expectedCase} / ${target.expectedSign})`,
        gotShortTag: w?.shortTag || '∅',
        gotRole: w?.role || '∅',
        gotSummary: w?.examSummary || '∅',
        roleOk,
        caseOk,
        signOk,
        passed: allOk,
      });
    }

    if (!itemAllPassed) {
      errorItems++;
      if (isUncertain) abstainedErrorItems++;
    }

    // Minimal pairs aggregation
    if (item.pairId) {
      if (!pairOutcome.has(item.pairId)) {
        pairOutcome.set(item.pairId, { pairId: item.pairId, total: 0, passed: 0, ids: [] });
      }
      const p = pairOutcome.get(item.pairId);
      p.total++;
      if (itemAllPassed) p.passed++;
      p.ids.push(item.id);
    }

    // Auto-Perturbation: stripped twin for vowelled sentences
    if (hasDiacritics(item.sentence)) {
      const stripped = stripDiacriticsAndPunct(item.sentence);
      const twinOutcome = runEngineForMode(stripped, mode);
      const twinWords = twinOutcome.entry.words || [];
      for (const target of item.targets) {
        vowelledTargets++;
        const wOrig = words[target.wordIndex];
        const wTwin = twinWords[target.wordIndex];
        const origOk =
          wOrig &&
          matchesRole(wOrig, target.expectedRole, target.validAlternatives || []) &&
          matchesCase(wOrig, target.expectedCase) &&
          matchesSign(wOrig, target.expectedSign);
        const twinOk =
          wTwin &&
          matchesRole(wTwin, target.expectedRole, target.validAlternatives || []) &&
          matchesCase(wTwin, target.expectedCase) &&
          matchesSign(wTwin, target.expectedSign);
        if (origOk) vowelledHits++;
        if (twinOk) unvowelledTwinHits++;
      }
    }

    itemResults.push({
      id: item.id,
      split: splitName,
      category: item.category,
      difficulty: item.difficulty,
      pairId: item.pairId || null,
      reviewStatus: item.reviewStatus,
      sentence: item.sentence,
      confidence: outcome.confidence,
      ambiguities: outcome.ambiguities,
      passed: itemAllPassed,
      clusters: Array.from(new Set(itemClusters)),
      hardContradictions,
      crossErrors,
      targets: targetDetails,
      latencyMs: Number(dt.toFixed(3)),
    });
  }

  latenciesMs.sort((a, b) => a - b);
  const avgMs =
    latenciesMs.length > 0
      ? latenciesMs.reduce((a, b) => a + b, 0) / latenciesMs.length
      : 0;
  const p95Ms =
    latenciesMs.length > 0
      ? latenciesMs[Math.min(latenciesMs.length - 1, Math.floor(latenciesMs.length * 0.95))]
      : 0;

  const minimalPairsList = Array.from(pairOutcome.values()).map((p) => ({
    ...p,
    allPassed: p.total > 0 && p.passed === p.total,
  }));
  const minimalPairsPassed = minimalPairsList.filter((p) => p.allPassed).length;

  const pct = (n, d) => (d > 0 ? Number(((n / d) * 100).toFixed(2)) : 0);

  const vowelledPct = pct(vowelledHits, vowelledTargets);
  const unvowelledPct = pct(unvowelledTwinHits, vowelledTargets);

  const metrics = {
    split: splitName,
    sentences: items.length,
    targets: totalTargets,
    overallPct: pct(fullTargetHits, totalTargets),
    rolePct: pct(roleHits, totalTargets),
    casePct: pct(caseHits, totalTargets),
    signPct: pct(signHits, totalTargets),
    minimalPairsTotal: minimalPairsList.length,
    minimalPairsPassed,
    minimalPairsPct: pct(minimalPairsPassed, minimalPairsList.length),
    hardContradictions: hardContradictionCount,
    hardContradictionsPct: pct(hardContradictionCount, totalTargets),
    crossWordErrors: crossWordErrorCount,
    highConfTargets,
    highConfPrecisionPct: pct(highConfCorrect, highConfTargets),
    errorItems,
    abstainedErrorItems,
    abstentionRecallPct: pct(abstainedErrorItems, errorItems),
    vowelledPct,
    unvowelledPct,
    diacriticsGapPct: Number((vowelledPct - unvowelledPct).toFixed(2)),
    avgMs: Number(avgMs.toFixed(3)),
    p95Ms: Number(p95Ms.toFixed(3)),
  };

  const sortedClusters = Object.entries(errorClusters)
    .sort((a, b) => b[1] - a[1])
    .map(([cluster, count]) => ({ cluster, count }));

  return {
    metrics,
    categoryStats,
    minimalPairs: minimalPairsList,
    errorClusters: sortedClusters,
    itemResults,
  };
}

// ============================================================================
// JSONL Export (Matches scripts/neural/train_and_export_onnx.py Schema)
// ============================================================================
function mapRoleToUdPos(expectedRole) {
  if (expectedRole.startsWith('فعل')) return 'VERB';
  if (expectedRole.startsWith('حرف') || expectedRole.startsWith('لا ') || expectedRole === 'أداة شرط') {
    return 'PART';
  }
  if (expectedRole === 'نعت') return 'ADJ';
  if (expectedRole.startsWith('ظرف')) return 'ADV';
  if (expectedRole === 'اسم إشارة' || expectedRole === 'اسم موصول') return 'PRON';
  return 'NOUN';
}

function mapCaseToUdCase(expectedCase, expectedRole) {
  if (expectedRole.startsWith('فعل')) return 'VERB';
  if (expectedCase === 'مرفوع') return 'NOM';
  if (expectedCase === 'منصوب') return 'ACC';
  if (expectedCase === 'مجرور') return 'GEN';
  return 'INDEC';
}

function mapRoleToUdDep(expectedRole) {
  const map = {
    مبتدأ: 'nsubj',
    فاعل: 'nsubj',
    'نائب فاعل': 'nsubj',
    'اسم كان': 'nsubj',
    'اسم إن': 'nsubj',
    'مفعول به': 'obj',
    'مفعول به أول': 'obj',
    'مفعول به ثان': 'iobj',
    'مفعول مطلق': 'obl',
    'مفعول لأجله': 'obl',
    حال: 'advcl',
    'ظرف زمان': 'advmod',
    'ظرف مكان': 'advmod',
    نعت: 'amod',
    'مضاف إليه': 'nmod',
    'اسم مجرور': 'obl',
    'اسم معطوف': 'conj',
    'حرف جر': 'case',
    'حرف عطف': 'cc',
  };
  return map[expectedRole] || 'dep';
}

function exportHardExamplesJsonl(devResult, bugsResult) {
  const failing = [...(devResult?.itemResults || []), ...(bugsResult?.itemResults || [])].filter(
    (r) => !r.passed || r.confidence !== 'high' || r.hardContradictions.length > 0
  );

  const lines = failing.map((r) => {
    const words = r.sentence
      .replace(/[.,،؛:؟!«»"'()[\]{}<>|/\\…]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    const pos = words.map(() => 'X');
    const caseArr = words.map(() => 'INDEC');
    const dep = words.map(() => 'dep');

    for (const t of r.targets) {
      if (t.wordIndex >= 0 && t.wordIndex < words.length) {
        const expRole = t.expected.split(' (')[0];
        const expCase = (t.expected.match(/\(([^/]+)\s*\//) || [])[1]?.trim() || 'مبني';
        pos[t.wordIndex] = mapRoleToUdPos(expRole);
        caseArr[t.wordIndex] = mapCaseToUdCase(expCase, expRole);
        dep[t.wordIndex] = mapRoleToUdDep(expRole);
      }
    }

    return JSON.stringify({
      id: r.id,
      split: r.split,
      category: r.category,
      difficulty: r.difficulty,
      reviewStatus: r.reviewStatus,
      sentence: r.sentence,
      words,
      pos,
      case: caseArr,
      dep,
      clusters: r.clusters,
      confidence: r.confidence,
      hardContradictions: r.hardContradictions,
      targets: r.targets,
      reason: !r.passed
        ? 'eval_failure'
        : r.hardContradictions.length > 0
        ? 'hard_contradiction'
        : 'uncertain_abstention',
    });
  });

  fs.writeFileSync(HARD_JSONL_PATH, lines.join('\n') + (lines.length ? '\n' : ''), 'utf8');
  return lines.length;
}

// ============================================================================
// Regression Diff (Fixed vs Regressed — NEVER prints holdout sentences)
// ============================================================================
function computeDiff(currentItems, baselineItems) {
  if (!Array.isArray(baselineItems)) return { fixed: [], regressed: [] };
  const baseMap = new Map(baselineItems.map((x) => [x.id, x.passed]));
  const fixed = [];
  const regressed = [];
  for (const cur of currentItems) {
    if (!baseMap.has(cur.id)) continue;
    const prevPassed = baseMap.get(cur.id);
    if (!prevPassed && cur.passed) fixed.push(cur.id);
    if (prevPassed && !cur.passed) regressed.push(cur.id);
  }
  return { fixed, regressed };
}

// ============================================================================
// Self-Contained RTL HTML Report Generator
// ============================================================================
function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function generateHtmlReport(snapshot, historyRows, diff) {
  const dev = snapshot.splits.dev;
  const val = snapshot.splits.val;
  const bugs = snapshot.splits.real_bugs;
  const holdout = snapshot.splits.holdout;

  const devItems = dev ? dev.itemResults : [];
  const clusters = dev ? dev.errorClusters : [];
  const pairs = [...(dev?.minimalPairs || []), ...(val?.minimalPairs || [])];

  const catEntries = dev
    ? Object.entries(dev.categoryStats).map(([cat, st]) => ({
        cat,
        pct: st.total ? ((st.passed / st.total) * 100).toFixed(1) : '0.0',
        passed: st.passed,
        total: st.total,
      }))
    : [];

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>ARRAB فيز Lab v2 — تقرير التقييم الذاتي</title>
<style>
  :root {
    --brand: #9D174D; --accent: #F472B6; --bg: #0E0A0D; --surface: #171116;
    --border: #2B1F27; --ink: #F7F2F5; --muted: #BCA9B3;
    --ok: #34D399; --warn: #FBBF24; --bad: #F87171;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; background: var(--bg); color: var(--ink); line-height: 1.6; }
  .wrap { max-width: 1180px; margin: 0 auto; padding: 24px 16px 64px; }
  header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; border-bottom: 1px solid var(--border); padding-bottom: 16px; margin-bottom: 24px; }
  h1 { margin: 0; font-size: 22px; color: var(--accent); }
  .meta { font-size: 13px; color: var(--muted); direction: ltr; font-family: ui-monospace, monospace; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 24px; }
  .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 16px; }
  .card h2 { margin: 0 0 8px; font-size: 14px; color: var(--muted); }
  .big { font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .sub { font-size: 12px; color: var(--muted); margin-top: 4px; }
  section { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 18px; margin-bottom: 20px; }
  section h3 { margin: 0 0 14px; font-size: 16px; color: var(--accent); }
  .bar-row { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; font-size: 13px; }
  .bar-label { width: 140px; flex-shrink: 0; }
  .bar-track { flex: 1; height: 10px; background: #261B23; border-radius: 99px; overflow: hidden; }
  .bar-fill { height: 100%; background: var(--brand); }
  .bar-val { width: 95px; text-align: left; font-variant-numeric: tabular-nums; color: var(--muted); }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { padding: 8px 10px; border-bottom: 1px solid var(--border); text-align: right; vertical-align: top; }
  th { color: var(--muted); font-weight: 600; background: #1D151B; }
  .ok { color: var(--ok); font-weight: 600; }
  .bad { color: var(--bad); font-weight: 600; }
  .warn { color: var(--warn); font-weight: 600; }
  .pill { display: inline-block; padding: 2px 8px; border-radius: 99px; font-size: 11px; background: #2A1D26; color: var(--ink); margin-left: 4px; }
  .controls { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
  select, button { background: #221820; color: var(--ink); border: 1px solid var(--border); border-radius: 8px; padding: 6px 10px; font-size: 12px; cursor: pointer; }
  .ltr { direction: ltr; font-family: ui-monospace, monospace; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>ARRAB فيز Lab v2 — تقرير تقييم محرّك فيز ${escapeHtml(snapshot.engineVersion)}</h1>
      <div class="sub">تقييم مضاد للتكيّف المفرط (Dev / Val / Holdout / Real Bugs)</div>
    </div>
    <div class="meta">${escapeHtml(snapshot.timestamp)} · ${escapeHtml(snapshot.gitSha)} · mode=${escapeHtml(snapshot.mode)}</div>
  </header>

  <div class="grid">
    ${dev ? `<div class="card"><h2>Dev Overall (120)</h2><div class="big">${dev.metrics.overallPct}%</div><div class="sub">Role ${dev.metrics.rolePct}% · Case ${dev.metrics.casePct}% · Sign ${dev.metrics.signPct}%</div><div class="sub">High-Conf Precision: ${dev.metrics.highConfPrecisionPct}% · Abstain Recall: ${dev.metrics.abstentionRecallPct}%</div></div>` : ''}
    ${val ? `<div class="card"><h2>Val Gate (40)</h2><div class="big">${val.metrics.overallPct}%</div><div class="sub">Role ${val.metrics.rolePct}% · Case ${val.metrics.casePct}% · Sign ${val.metrics.signPct}%</div><div class="sub">High-Conf Precision: ${val.metrics.highConfPrecisionPct}% · Pairs: ${val.metrics.minimalPairsPct}%</div></div>` : ''}
    ${holdout ? `<div class="card"><h2>Holdout (Locked)</h2><div class="big">${holdout.metrics.overallPct}%</div><div class="sub">Role ${holdout.metrics.rolePct}% · Case ${holdout.metrics.casePct}% · Sign ${holdout.metrics.signPct}%</div><div class="sub">إجمالي فقط — النصوص مخفية لمنع التسرّب</div></div>` : ''}
    ${bugs ? `<div class="card"><h2>Real Bugs (${bugs.metrics.sentences})</h2><div class="big">${bugs.metrics.overallPct}%</div><div class="sub">Contradictions: ${bugs.metrics.hardContradictions} · Avg: ${bugs.metrics.avgMs} ms</div></div>` : ''}
    ${dev ? `<div class="card"><h2>Diacritics Gap &amp; Latency</h2><div class="big">${dev.metrics.diacriticsGapPct}%</div><div class="sub">Vowelled ${dev.metrics.vowelledPct}% vs Unvowelled ${dev.metrics.unvowelledPct}%</div><div class="sub">Avg ${dev.metrics.avgMs} ms · p95 ${dev.metrics.p95Ms} ms</div></div>` : ''}
  </div>

  <section>
    <h3>سجل التطور التاريخي (history.jsonl)</h3>
    <div style="overflow-x:auto">
      <table>
        <thead><tr><th>الوقت</th><th>Commit</th><th>الوسم</th><th>Split</th><th>Overall%</th><th>High-Conf%</th><th>Pairs%</th><th>Contradictions</th><th>Gap%</th><th>p95 ms</th></tr></thead>
        <tbody>
          ${historyRows.slice(-15).reverse().map((h) => `<tr>
            <td class="ltr">${escapeHtml(h.timestamp.slice(0, 19))}</td>
            <td class="ltr">${escapeHtml(h.gitSha)}</td>
            <td>${escapeHtml(h.label || '-')}</td>
            <td class="ltr">${escapeHtml(h.split)}</td>
            <td><strong>${h.overallPct}%</strong></td>
            <td>${h.highConfPrecisionPct}%</td>
            <td>${h.minimalPairsPct}%</td>
            <td class="${h.hardContradictions > 0 ? 'bad' : 'ok'}">${h.hardContradictions}</td>
            <td>${h.diacriticsGapPct}%</td>
            <td class="ltr">${h.p95Ms}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h3>الدقة حسب التصنيف (Dev)</h3>
    ${catEntries.map((c) => `<div class="bar-row"><div class="bar-label">${escapeHtml(c.cat)}</div><div class="bar-track"><div class="bar-fill" style="width:${c.pct}%"></div></div><div class="bar-val">${c.pct}% (${c.passed}/${c.total})</div></div>`).join('')}
  </section>

  <section>
    <h3>الأزواج الدنيا (Minimal Pairs — Dev &amp; Val)</h3>
    <table>
      <thead><tr><th>Pair ID</th><th>الحالة</th><th>الناجح / الكل</th><th>المعرّفات</th></tr></thead>
      <tbody>
        ${pairs.map((p) => `<tr><td class="ltr">${escapeHtml(p.pairId)}</td><td class="${p.allPassed ? 'ok' : 'bad'}">${p.allPassed ? 'PASS' : 'FAIL'}</td><td>${p.passed}/${p.total}</td><td class="ltr">${escapeHtml(p.ids.join(', '))}</td></tr>`).join('')}
      </tbody>
    </table>
  </section>

  <section>
    <h3>فرق التراجع والتحسّن (Fixed vs Regressed)</h3>
    <p><span class="ok">Fixed (${diff.fixed.length}):</span> <span class="ltr">${escapeHtml(diff.fixed.join(', ') || '—')}</span></p>
    <p><span class="bad">Regressed (${diff.regressed.length}):</span> <span class="ltr">${escapeHtml(diff.regressed.join(', ') || '—')}</span></p>
  </section>

  <section>
    <h3>تفاصيل أخطاء Dev والفلاتر</h3>
    <div class="controls">
      <select id="fStatus"><option value="all">كل الحالات</option><option value="fail">الفاشلة فقط</option><option value="pass">الناجحة فقط</option></select>
      <select id="fReview"><option value="all">كل المراجعة</option><option value="needs_review">needs_review فقط</option><option value="verified">verified فقط</option></select>
      <select id="fCluster"><option value="all">كل عناقيد الأخطاء</option>${clusters.map((c) => `<option value="${escapeHtml(c.cluster)}">${escapeHtml(c.cluster)} (${c.count})</option>`).join('')}</select>
    </div>
    <div style="overflow-x:auto">
      <table id="devTable">
        <thead><tr><th>ID</th><th>الجملة</th><th>الثقة</th><th>العنقود</th><th>النتيجة</th></tr></thead>
        <tbody>
          ${devItems.map((it) => `<tr data-pass="${it.passed ? 'pass' : 'fail'}" data-review="${escapeHtml(it.reviewStatus)}" data-clusters="${escapeHtml(it.clusters.join(','))}">
            <td class="ltr">${escapeHtml(it.id)}</td>
            <td><strong>${escapeHtml(it.sentence)}</strong><div class="sub">${it.targets.map((t) => `${escapeHtml(t.surface)}: متوقع [${escapeHtml(t.expected)}] ← فعلي [${escapeHtml(t.gotShortTag)}]`).join('<br/>')}</div></td>
            <td class="ltr">${escapeHtml(it.confidence)}</td>
            <td class="ltr">${escapeHtml(it.clusters.join(', ') || '—')}</td>
            <td class="${it.passed ? 'ok' : 'bad'}">${it.passed ? 'PASS' : 'FAIL'}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </section>
</div>
<script>
  const fS = document.getElementById('fStatus'), fR = document.getElementById('fReview'), fC = document.getElementById('fCluster');
  function applyFilters() {
    const s = fS.value, r = fR.value, c = fC.value;
    document.querySelectorAll('#devTable tbody tr').forEach(tr => {
      const okS = s === 'all' || tr.dataset.pass === s;
      const okR = r === 'all' || tr.dataset.review === r;
      const okC = c === 'all' || (tr.dataset.clusters || '').split(',').includes(c);
      tr.style.display = (okS && okR && okC) ? '' : 'none';
    });
  }
  fS.addEventListener('change', applyFilters);
  fR.addEventListener('change', applyFilters);
  fC.addEventListener('change', applyFilters);
</script>
</body>
</html>`;

  fs.writeFileSync(REPORT_HTML_PATH, html, 'utf8');
}

// ============================================================================
// Main Execution
// ============================================================================
function loadSplit(name) {
  return JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, `${name}.json`), 'utf8'));
}

function appendHistory(record) {
  fs.appendFileSync(HISTORY_PATH, JSON.stringify(record) + '\n', 'utf8');
}

function readHistory() {
  if (!fs.existsSync(HISTORY_PATH)) return [];
  return fs
    .readFileSync(HISTORY_PATH, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function printMetricsSummary(title, m) {
  console.log(`\n=== ${title} ===`);
  console.log(
    `  Sentences: ${m.sentences} | Targets: ${m.targets} | Overall: ${m.overallPct}% (Role ${m.rolePct}% | Case ${m.casePct}% | Sign ${m.signPct}%)`
  );
  console.log(
    `  Minimal Pairs: ${m.minimalPairsPassed}/${m.minimalPairsTotal} (${m.minimalPairsPct}%) | Hard Contradictions: ${m.hardContradictions} (${m.hardContradictionsPct}%) | Cross-Word Errors: ${m.crossWordErrors}`
  );
  console.log(
    `  High-Conf Precision: ${m.highConfPrecisionPct}% (${m.highConfTargets} targets) | Abstention Recall: ${m.abstentionRecallPct}% (${m.abstainedErrorItems}/${m.errorItems} errors)`
  );
  console.log(
    `  Diacritics Gap: ${m.diacriticsGapPct}% (Vowelled ${m.vowelledPct}% vs Unvowelled ${m.unvowelledPct}%) | Latency: avg ${m.avgMs} ms, p95 ${m.p95Ms} ms`
  );
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const gitSha = getGitSha();
  const timestamp = new Date().toISOString();

  console.log(`ARRAB فيز Lab v2 | Engine v${ENGINE_VERSION} | mode=${opts.mode} | split=${opts.split} | sha=${gitSha}`);

  if (opts.mode === 'hybrid') {
    console.log(
      '⚠ Hybrid mode skipped honestly: no local .onnx model pack weights are bundled in Node (modelStore uses browser IndexedDB/Cache API). Falling back is disabled in --mode=hybrid.'
    );
    process.exit(0);
  }

  const splitsToRun =
    opts.split === 'dev'
      ? ['dev', 'val']
      : opts.split === 'all'
      ? ['dev', 'val', 'real_bugs', 'holdout']
      : [opts.split];

  const results = {};
  for (const sp of splitsToRun) {
    const items = loadSplit(sp);
    results[sp] = evaluateSplit(sp, items, opts.mode);
  }

  // Print metrics (HOLDING OUT holdout sentences unless --reveal is passed!)
  for (const sp of splitsToRun) {
    const res = results[sp];
    printMetricsSummary(`${sp.toUpperCase()} (${opts.mode})`, res.metrics);

    if (sp === 'dev') {
      console.log('\n  Top Error Clusters (dev):');
      for (const c of res.errorClusters.slice(0, 8)) {
        console.log(`    - ${c.cluster}: ${c.count}`);
      }
    }

    if (sp === 'real_bugs') {
      console.log('\n  Real Bugs Details:');
      for (const it of res.itemResults) {
        console.log(`    [${it.passed ? 'PASS' : 'FAIL'}] ${it.id} (${it.confidence}): ${it.sentence}`);
        for (const t of it.targets) {
          console.log(
            `       -> «${t.surface}»: expected [${t.expected}] | got [${t.gotShortTag}] (${t.gotRole}) | summary: ${t.gotSummary}`
          );
        }
      }
    }

    if (sp === 'holdout' && opts.reveal) {
      console.log('\n  [REVEALED HOLDOUT FAILURES]:');
      for (const it of res.itemResults.filter((x) => !x.passed)) {
        console.log(`    [FAIL] ${it.id}: ${it.sentence}`);
      }
    }

    // Append to iteration ledger
    appendHistory({
      timestamp,
      gitSha,
      label: opts.label || (opts.saveBaseline ? 'baseline' : sp),
      mode: opts.mode,
      ...res.metrics,
    });
  }

  // Build snapshot (strip holdout sentences before saving to disk)
  const snapshot = {
    timestamp,
    gitSha,
    engineVersion: ENGINE_VERSION,
    mode: opts.mode,
    splits: {},
  };
  for (const sp of splitsToRun) {
    snapshot.splits[sp] =
      sp === 'holdout'
        ? {
            metrics: results[sp].metrics,
            minimalPairs: results[sp].minimalPairs,
            itemResults: results[sp].itemResults.map((x) => ({
              id: x.id,
              passed: x.passed,
              confidence: x.confidence,
            })),
          }
        : results[sp];
  }

  // Compare against baseline/previous
  const baseline = fs.existsSync(BASELINE_PATH)
    ? JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'))
    : null;
  const diff =
    results.dev && baseline?.splits?.dev
      ? computeDiff(results.dev.itemResults, baseline.splits.dev.itemResults)
      : { fixed: [], regressed: [] };

  if (baseline && (diff.fixed.length > 0 || diff.regressed.length > 0)) {
    console.log(`\nDiff vs baseline (dev): Fixed=${diff.fixed.length} [${diff.fixed.join(', ')}] | Regressed=${diff.regressed.length} [${diff.regressed.join(', ')}]`);
  }

  // Save baseline or previous snapshot & regenerate RTL HTML report
  if (opts.saveBaseline) {
    // Merge into existing baseline if running splits sequentially
    const merged = baseline ? { ...baseline, timestamp, gitSha, splits: { ...baseline.splits, ...snapshot.splits } } : snapshot;
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(merged, null, 2), 'utf8');
    console.log(`\n✔ Saved baseline snapshot to ${path.relative(process.cwd(), BASELINE_PATH)}`);
  }
  const prevMerged = fs.existsSync(PREVIOUS_PATH)
    ? { ...JSON.parse(fs.readFileSync(PREVIOUS_PATH, 'utf8')), timestamp, gitSha, splits: { ...JSON.parse(fs.readFileSync(PREVIOUS_PATH, 'utf8')).splits, ...snapshot.splits } }
    : snapshot;
  fs.writeFileSync(PREVIOUS_PATH, JSON.stringify(prevMerged, null, 2), 'utf8');

  // Export hard_examples.jsonl if requested
  if (opts.exportJsonl) {
    const devForExport = results.dev || prevMerged.splits.dev;
    const bugsForExport = results.real_bugs || prevMerged.splits.real_bugs;
    const count = exportHardExamplesJsonl(devForExport, bugsForExport);
    console.log(`✔ Exported ${count} hard/uncertain examples to ${path.relative(process.cwd(), HARD_JSONL_PATH)}`);
  }

  // Always regenerate self-contained RTL HTML report from latest merged state + history
  const historyRows = readHistory();
  generateHtmlReport(prevMerged, historyRows, diff);
  console.log(`✔ Updated RTL report at ${path.relative(process.cwd(), REPORT_HTML_PATH)}`);

  // Acceptance Gate (--compare-baseline)
  if (opts.compareBaseline && baseline) {
    const gateFailures = [];

    if (results.dev && baseline.splits.dev) {
      if (results.dev.metrics.hardContradictions > baseline.splits.dev.metrics.hardContradictions) {
        gateFailures.push(
          `Dev Hard Contradictions increased (${baseline.splits.dev.metrics.hardContradictions} -> ${results.dev.metrics.hardContradictions})`
        );
      }
      if (
        baseline.splits.dev.metrics.p95Ms > 0 &&
        results.dev.metrics.p95Ms > baseline.splits.dev.metrics.p95Ms * 2
      ) {
        gateFailures.push(
          `Dev p95 latency spiked >2x (${baseline.splits.dev.metrics.p95Ms}ms -> ${results.dev.metrics.p95Ms}ms)`
        );
      }
    }

    if (results.val && baseline.splits.val) {
      const ovDelta = results.val.metrics.overallPct - baseline.splits.val.metrics.overallPct;
      const hcDelta =
        results.val.metrics.highConfPrecisionPct - baseline.splits.val.metrics.highConfPrecisionPct;
      if (ovDelta < -0.5) {
        gateFailures.push(`Val Overall% dropped by ${ovDelta.toFixed(2)}% (limit -0.5%)`);
      }
      if (hcDelta < -0.5) {
        gateFailures.push(`Val High-Conf Precision% dropped by ${hcDelta.toFixed(2)}% (limit -0.5%)`);
      }
      if (results.val.metrics.hardContradictions > baseline.splits.val.metrics.hardContradictions) {
        gateFailures.push(
          `Val Hard Contradictions increased (${baseline.splits.val.metrics.hardContradictions} -> ${results.val.metrics.hardContradictions})`
        );
      }
    }

    if (results.real_bugs && baseline.splits.real_bugs) {
      const prevFails = baseline.splits.real_bugs.metrics.errorItems;
      const curFails = results.real_bugs.metrics.errorItems;
      if (curFails > prevFails) {
        gateFailures.push(`real_bugs failures increased (${prevFails} -> ${curFails})`);
      }
    }

    if (gateFailures.length > 0) {
      console.error('\n✖ ACCEPTANCE GATE FAILED:');
      for (const f of gateFailures) console.error(`  - ${f}`);
      process.exit(1);
    } else {
      console.log('\n✔ Acceptance Gate PASSED.');
    }
  }
}

main();
