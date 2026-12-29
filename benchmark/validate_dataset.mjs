#!/usr/bin/env node
/**
 * ARRAB فيز Lab v2 — Dataset Integrity & Anti-Leakage Validator.
 * Strictly isolated inside benchmark/ (zero imports from src/).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATASETS_DIR = path.join(__dirname, 'datasets');
const SPLITS = ['dev', 'val', 'holdout', 'real_bugs'];

const VALID_DIFFICULTIES = new Set(['basic', 'intermediate', 'exam_hard']);
const VALID_REVIEW_STATUS = new Set(['verified', 'needs_review']);

const VALID_ROLES = new Set([
  'مبتدأ',
  'خبر',
  'فاعل',
  'نائب فاعل',
  'مفعول به',
  'مفعول به أول',
  'مفعول به ثان',
  'مفعول مطلق',
  'مفعول لأجله',
  'حال',
  'ظرف زمان',
  'ظرف مكان',
  'نعت',
  'اسم معطوف',
  'توكيد معنوي',
  'بدل مطابق',
  'مضاف إليه',
  'اسم مجرور',
  'اسم كان',
  'خبر كان',
  'اسم إن',
  'خبر إن',
  'منادى',
  'مستثنى',
  'تمييز',
  'فعل ماض',
  'فعل مضارع',
  'فعل أمر',
  'حرف جر',
  'حرف نصب',
  'حرف جزم',
  'حرف عطف',
  'حرف ناسخ',
  'لا النافية',
  'لا الناهية',
  'اسم إشارة',
  'اسم موصول',
  'أداة شرط',
]);

const VALID_CASES = new Set(['مرفوع', 'منصوب', 'مجرور', 'مجزوم', 'مبني']);

const VALID_SIGNS = new Set([
  'الضمة',
  'الفتحة',
  'الكسرة',
  'السكون',
  'الألف',
  'الواو',
  'الياء',
  'الكسرة نيابة عن الفتحة',
  'الفتحة نيابة عن الكسرة',
  'ثبوت النون',
  'حذف النون',
  'حذف حرف العلة',
  'الضمة المقدرة',
  'الفتحة المقدرة',
  'الكسرة المقدرة',
  'الفتح',
  'الضم',
  'الكسر',
]);

export function normalizeForLeakage(sentence) {
  return String(sentence || '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[.,،؛:؟!«»"'()[\]{}<>|/\\…\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeSentence(sentence) {
  return String(sentence || '')
    .replace(/[.,،؛:؟!«»"'()[\]{}<>|/\\…]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

function validateAll() {
  const errors = [];
  const warnings = [];
  const seenIds = new Map();
  const seenSentences = new Map(); // normalized -> { split, id, sentence }
  const pairGroups = new Map(); // pairId -> Array<{ split, id }>
  const splitCounts = {};
  let totalItems = 0;
  let totalTargets = 0;

  for (const split of SPLITS) {
    const filePath = path.join(DATASETS_DIR, `${split}.json`);
    if (!fs.existsSync(filePath)) {
      errors.push(`Missing dataset file: ${filePath}`);
      continue;
    }

    let items;
    try {
      items = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (err) {
      errors.push(`Invalid JSON in ${split}.json: ${err.message}`);
      continue;
    }

    if (!Array.isArray(items)) {
      errors.push(`${split}.json must contain a JSON array`);
      continue;
    }

    splitCounts[split] = items.length;
    totalItems += items.length;

    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const ctx = `${split}.json[${idx}] (${item?.id || 'no-id'})`;

      if (!item || typeof item !== 'object') {
        errors.push(`${ctx}: item must be an object`);
        continue;
      }
      if (!item.id || typeof item.id !== 'string') {
        errors.push(`${ctx}: missing string id`);
      } else if (seenIds.has(item.id)) {
        errors.push(`${ctx}: duplicate id "${item.id}" (already in ${seenIds.get(item.id)})`);
      } else {
        seenIds.set(item.id, split);
      }

      if (!item.category || typeof item.category !== 'string') {
        errors.push(`${ctx}: missing category`);
      }
      if (!VALID_DIFFICULTIES.has(item.difficulty)) {
        errors.push(`${ctx}: invalid difficulty "${item.difficulty}"`);
      }
      if (!VALID_REVIEW_STATUS.has(item.reviewStatus)) {
        errors.push(`${ctx}: invalid reviewStatus "${item.reviewStatus}"`);
      }
      if (!item.sentence || typeof item.sentence !== 'string') {
        errors.push(`${ctx}: missing sentence`);
        continue;
      }

      // Zero leakage check across all splits (normalized without diacritics/punctuation)
      const norm = normalizeForLeakage(item.sentence);
      if (seenSentences.has(norm)) {
        const prev = seenSentences.get(norm);
        errors.push(
          `LEAKAGE/DUPLICATE: "${item.id}" (${split}) duplicates "${prev.id}" (${prev.split}) after normalization`
        );
      } else {
        seenSentences.set(norm, { split, id: item.id, sentence: item.sentence });
      }

      if (item.pairId) {
        if (!pairGroups.has(item.pairId)) pairGroups.set(item.pairId, []);
        pairGroups.get(item.pairId).push({ split, id: item.id });
      }

      const words = tokenizeSentence(item.sentence);
      if (!Array.isArray(item.targets) || item.targets.length === 0) {
        errors.push(`${ctx}: targets[] must be a non-empty array`);
        continue;
      }

      for (let tIdx = 0; tIdx < item.targets.length; tIdx++) {
        const t = item.targets[tIdx];
        totalTargets++;
        const tCtx = `${ctx}.targets[${tIdx}]`;
        if (typeof t.wordIndex !== 'number' || t.wordIndex < 0 || t.wordIndex >= words.length) {
          errors.push(
            `${tCtx}: wordIndex ${t.wordIndex} out of bounds (sentence has ${words.length} tokens)`
          );
        }
        if (!VALID_ROLES.has(t.expectedRole)) {
          errors.push(`${tCtx}: unknown expectedRole "${t.expectedRole}"`);
        }
        if (!VALID_CASES.has(t.expectedCase)) {
          errors.push(`${tCtx}: unknown expectedCase "${t.expectedCase}"`);
        }
        if (!VALID_SIGNS.has(t.expectedSign)) {
          errors.push(`${tCtx}: unknown expectedSign "${t.expectedSign}"`);
        }
        if (t.validAlternatives !== undefined && !Array.isArray(t.validAlternatives)) {
          errors.push(`${tCtx}: validAlternatives must be an array if provided`);
        }
      }
    }
  }

  // Minimal pairs integrity check: each pairId must have >= 2 sentences AND live within a single split
  for (const [pairId, members] of pairGroups.entries()) {
    if (members.length < 2) {
      errors.push(`minimalPair "${pairId}" has only ${members.length} sentence (needs >= 2)`);
    }
    const splitsUsed = new Set(members.map((m) => m.split));
    if (splitsUsed.size > 1) {
      errors.push(
        `minimalPair "${pairId}" spans multiple splits (${Array.from(splitsUsed).join(', ')}) — keep each pair inside one split`
      );
    }
  }

  if (warnings.length > 0) {
    console.warn(`Warnings (${warnings.length}):`);
    for (const w of warnings) console.warn(`  - ${w}`);
  }

  if (errors.length > 0) {
    console.error(`Dataset validation FAILED with ${errors.length} error(s):`);
    for (const e of errors) console.error(`  ✖ ${e}`);
    process.exit(1);
  }

  console.log(
    `✔ Dataset validation PASSED: ${totalItems} sentences, ${totalTargets} targets, ${pairGroups.size} minimal pairs, 0 leakage.`
  );
  console.log(
    `  Splits: dev=${splitCounts.dev || 0}, val=${splitCounts.val || 0}, holdout=${splitCounts.holdout || 0}, real_bugs=${splitCounts.real_bugs || 0}`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  validateAll();
}
