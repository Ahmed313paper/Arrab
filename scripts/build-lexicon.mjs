#!/usr/bin/env node
/**
 * Reproducible Offline Lexicon Expansion Script for ARRAB (عَرّاب) — Phase 5
 *
 * Reads the already-bundled Quranic Arabic Corpus v0.4 morphology files in
 * public/data/quran/surahs/001.json..114.json and extracts all unique verified
 * lemmas/forms, roots, and compact POS/feature tags into public/data/lexicon/index.json.
 *
 * Loaded lazily at runtime (NOT imported into Vite's main JS chunk).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SURAHS_DIR = path.join(ROOT, 'public', 'data', 'quran', 'surahs');
const LEXICON_DIR = path.join(ROOT, 'public', 'data', 'lexicon');

const ARABIC_DIACRITICS_RE =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED\u0640]/g;

function normalizeArabic(input) {
  return String(input || '')
    .replace(/([^\u0649\u0648\u0627\s])[\u064B-\u065F]*\u0670/g, '$1ا')
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\u0621-\u063A\u0641-\u064A0-9\s]/g, '')
    .trim();
}

function normalizeRoot(root) {
  return normalizeArabic(String(root || '').replace(/[-.\s]/g, ''));
}

function formatRootHyphenated(rootRaw) {
  const letters = Array.from(String(rootRaw || '').replace(/[^ء-ي]/g, ''));
  return letters.length >= 2 ? letters.join('-') : '';
}

function inferWordClass(shortTag) {
  if (shortTag.includes('فعل')) return 'verb';
  if (shortTag.includes('علم')) return 'proper_noun';
  if (
    shortTag.includes('حرف') ||
    shortTag.includes('أداة') ||
    shortTag.includes('ضمير') ||
    shortTag.includes('إشارة') ||
    shortTag.includes('موصول')
  ) {
    return 'particle';
  }
  return 'noun';
}

function main() {
  if (!fs.existsSync(SURAHS_DIR)) {
    throw new Error(`Missing ${SURAHS_DIR}. Run scripts/build-corpora.mjs first.`);
  }
  fs.mkdirSync(LEXICON_DIR, { recursive: true });

  const files = fs
    .readdirSync(SURAHS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  // Deduplicate by normalized lemma (preferring vocalized lemma over raw surface)
  const byNorm = new Map();
  const rootSet = new Set();

  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(SURAHS_DIR, file), 'utf8'));
    for (const words of Object.values(data)) {
      if (!Array.isArray(words)) continue;
      for (const tuple of words) {
        const [surface, role, shortTag, summary, rootRaw, lemmaRaw] = tuple;
        const display = (lemmaRaw && lemmaRaw.trim()) || String(surface || '').trim();
        const norm = normalizeArabic(display);
        if (!norm || norm.length < 2) continue;

        const rootFormatted = formatRootHyphenated(rootRaw);
        const normRoot = normalizeRoot(rootRaw);
        if (normRoot.length >= 3) rootSet.add(normRoot);

        const wordClass = inferWordClass(String(shortTag || ''));
        const isIndeclinable = wordClass === 'particle' ? 1 : 0;

        if (!byNorm.has(norm)) {
          const meaning = rootFormatted
            ? `${summary || shortTag} (الجذر: ${rootFormatted})`
            : summary || shortTag || 'لفظ عربي موثّق';
          // Compact tuple:
          // [surface, normalized, root, normalizedRoot, wordClass, shortTag, role, isIndeclinable, meaning]
          byNorm.set(norm, [
            display,
            norm,
            rootFormatted,
            normRoot,
            wordClass,
            shortTag || 'اسم',
            role || 'nominative',
            isIndeclinable,
            meaning,
          ]);
        }
      }
    }
  }

  const entries = Array.from(byNorm.values());
  const payload = {
    schemaVersion: 1,
    source: 'Quranic Arabic Corpus v0.4 (mustafa0x/quran-morphology)',
    entryCount: entries.length,
    rootCount: rootSet.size,
    entries,
  };

  const outPath = path.join(LEXICON_DIR, 'index.json');
  fs.writeFileSync(outPath, JSON.stringify(payload), 'utf8');
  const sizeBytes = fs.statSync(outPath).size;
  console.log(
    `✓ Wrote ${entries.length} unique verified lexicon entries (${rootSet.size} unique roots) to public/data/lexicon/index.json (${(
      sizeBytes / 1024
    ).toFixed(1)} KB).`
  );
}

main();
