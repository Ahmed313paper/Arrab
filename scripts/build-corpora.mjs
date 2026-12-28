#!/usr/bin/env node
/**
 * Reproducible Offline Corpus Builder for ARRAB (عَرّاب) — MIRVA
 *
 * Fetches ONLY real, verifiable, open-licensed datasets:
 *   1. Quran Uthmani text (114 surahs / 6,236 ayahs) — Tanzil Uthmani / AlQuran Cloud
 *   2. Quranic Arabic Corpus v0.4 Morphology — mustafa0x/quran-morphology
 *   3. Classical Arabic Poetry — ARBML Ashaar (Hugging Face datasets-server)
 *
 * Outputs lazy-loaded static JSON files under public/data/ (NOT imported into Vite's JS bundle).
 * Never fabricates verses, ayahs, or i'rab.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const QURAN_DIR = path.join(ROOT, 'public', 'data', 'quran');
const QURAN_SURAHS_DIR = path.join(QURAN_DIR, 'surahs');
const POETRY_DIR = path.join(ROOT, 'public', 'data', 'poetry');

const ARABIC_DIACRITICS_RE =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED\u0640]/g;

function normalizeArabic(input) {
  return String(input || '')
    // Keep dagger alef (\u0670) as 'ا' when it represents an omitted Uthmani alif (not after ى/و/ا)
    .replace(/([^\u0649\u0648\u0627\s])[\u064B-\u065F]*\u0670/g, '$1ا')
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\u0621-\u063A\u0641-\u064A0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchWithTimeout(url, timeoutMs = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'ARRAB-MIRVA-CorpusBuilder/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

const POS_AR = {
  N: 'اسم',
  PN: 'اسم علم',
  ADJ: 'صفة / نعت',
  V: 'فعل',
  P: 'حرف جر',
  CONJ: 'حرف عطف',
  DET: 'أل التعريف',
  PRON: 'ضمير',
  DEM: 'اسم إشارة',
  REL: 'اسم موصول',
  NEG: 'حرف نفي',
  INTG: 'أداة استفهام',
  COND: 'أداة شرط',
  VOC: 'حرف نداء',
  ACC: 'حرف ناسخ',
  RES: 'أداة حصر',
  CERT: 'حرف تحقيق',
  EMPH: 'لام التوكيد',
  PRP: 'لام التعليل',
  FUT: 'حرف استقبال',
  SUB: 'حرف مصدري',
  T: 'ظرف زمان',
  LOC: 'ظرف مكان',
  REM: 'حرف استئناف',
  EXH: 'حرف تحضيض',
  INC: 'حرف ابتداء',
  SUR: 'حرف فجاءة',
  SUP: 'حرف زائد',
  EXP: 'أداة استثناء',
  PRO: 'حرف نهي',
  ANS: 'حرف جواب',
  AMD: 'حرف استدراك',
  AVR: 'حرف ردع',
  CAUS: 'حرف سببية',
  COM: 'واو المعية',
  EQ: 'حرف تسوية',
  EXL: 'حرف تفصيل',
  IMP: 'فعل أمر',
  IMPN: 'اسم فعل',
  INL: 'حروف مقطعة',
  INT: 'حرف تفسير',
  PREV: 'كافة',
  RET: 'حرف إضراب',
  RSLT: 'فاء واقعة في جواب الشرط',
};

function parseMorphFeatures(tag, featuresRaw) {
  const parts = String(featuresRaw || '').split('|').filter(Boolean);
  let root = '';
  let lemma = '';
  let role = 'indeclinable';
  const notes = [];

  if (tag === 'V') role = 'verb_particle';
  else if (tag === 'P' || tag === 'CONJ' || tag === 'NEG' || tag === 'VOC' || tag === 'ACC') {
    role = 'verb_particle';
  }

  for (const p of parts) {
    if (p.startsWith('ROOT:')) root = p.slice(5);
    else if (p.startsWith('LEM:')) lemma = p.slice(4);
    else if (p === 'NOM') {
      role = 'nominative';
      notes.push('مرفوع');
    } else if (p === 'ACC') {
      role = 'accusative';
      notes.push('منصوب');
    } else if (p === 'GEN') {
      role = 'genitive';
      notes.push('مجرور');
    } else if (p === 'PERF') notes.push('فعل ماضٍ');
    else if (p === 'IMPF') notes.push('فعل مضارع');
    else if (p === 'IMPV') notes.push('فعل أمر');
    else if (p === 'PASS') notes.push('مبني للمجهول');
    else if (p === 'SUBJ') notes.push('منصوب');
    else if (p === 'JUS') notes.push('مجزوم');
    else if (p === 'INDEF') notes.push('نكرة');
    else if (p === 'DEF') notes.push('معرفة');
    else if (p === 'ACT_PCPL') notes.push('اسم فاعل');
    else if (p === 'PASS_PCPL') notes.push('اسم مفعول');
    else if (p === 'VN') notes.push('مصدر');
  }

  const posAr = POS_AR[tag] || tag;
  return { posAr, root, lemma, role, notes };
}

async function buildQuranCorpus() {
  console.log('[1/3] Fetching verbatim Uthmani Quran (114 surahs / 6,236 ayahs)...');
  fs.mkdirSync(QURAN_SURAHS_DIR, { recursive: true });

  const res = await fetchWithTimeout('https://api.alquran.cloud/v1/quran/quran-uthmani', 45000);
  const payload = await res.json();
  const surahsRaw = payload?.data?.surahs;
  if (!Array.isArray(surahsRaw) || surahsRaw.length !== 114) {
    throw new Error(`Expected 114 surahs, got ${surahsRaw?.length ?? 0}`);
  }

  const surahsMeta = [];
  const ayahsIndex = [];
  let totalAyahs = 0;
  let verified2169 = false;

  for (const s of surahsRaw) {
    const surahNum = Number(s.number);
    surahsMeta.push({
      n: surahNum,
      ar: s.name,
      en: s.englishName,
      count: s.ayahs.length,
    });
    for (const a of s.ayahs) {
      const ayahNum = Number(a.numberInSurah);
      const text = String(a.text || '').trim();
      const norm = normalizeArabic(text);
      ayahsIndex.push([surahNum, ayahNum, text, norm]);
      totalAyahs += 1;
      if (surahNum === 21 && ayahNum === 69 && norm.includes('نار كوني بردا وسلاما علي ابراهيم')) {
        verified2169 = true;
      }
    }
  }

  if (totalAyahs !== 6236) {
    throw new Error(`Expected 6236 ayahs, got ${totalAyahs}`);
  }
  if (!verified2169) {
    throw new Error('Integrity check failed: Surah 21 Ayah 69 not verified!');
  }

  console.log(`  ✓ Verified ${surahsMeta.length} surahs and ${totalAyahs} ayahs (including 21:69).`);

  // Fetch Quranic Arabic Corpus v0.4 morphology
  console.log('[2/3] Fetching Quranic Arabic Corpus v0.4 morphology (mustafa0x/quran-morphology)...');
  const morphRes = await fetchWithTimeout(
    'https://raw.githubusercontent.com/mustafa0x/quran-morphology/master/quran-morphology.txt',
    60000
  );
  const morphText = await morphRes.text();
  const morphLines = morphText.split(/\r?\n/);

  // Group by surah -> ayah -> wordIndex -> segments[]
  const bySurah = new Map();
  let morphWordCount = 0;

  for (const line of morphLines) {
    if (!line || line.startsWith('#')) continue;
    const cols = line.split('\t');
    if (cols.length < 4) continue;
    const loc = cols[0].split(':');
    if (loc.length < 4) continue;
    const surah = Number(loc[0]);
    const ayah = Number(loc[1]);
    const wordIdx = Number(loc[2]);
    const form = cols[1];
    const tag = cols[2];
    const features = cols[3];

    if (!bySurah.has(surah)) bySurah.set(surah, new Map());
    const surahMap = bySurah.get(surah);
    if (!surahMap.has(ayah)) surahMap.set(ayah, new Map());
    const ayahMap = surahMap.get(ayah);
    if (!ayahMap.has(wordIdx)) {
      ayahMap.set(wordIdx, []);
      morphWordCount += 1;
    }
    ayahMap.get(wordIdx).push({ form, tag, features });
  }

  // Write compact per-surah morphology JSON files
  for (let sNum = 1; sNum <= 114; sNum++) {
    const surahMap = bySurah.get(sNum) || new Map();
    const out = {};
    for (const [ayahNum, wordMap] of surahMap.entries()) {
      const sortedWords = Array.from(wordMap.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([, segs]) => {
          const surface = segs.map((x) => x.form).join('');
          // Pick stem segment as primary grammatical head
          const stem =
            segs.find((x) => x.features.includes('STEM')) ||
            segs.find((x) => x.tag === 'V' || x.tag === 'N' || x.tag === 'PN' || x.tag === 'ADJ') ||
            segs[0];
          const head = parseMorphFeatures(stem.tag, stem.features);
          const morphParts = segs.map((x) => {
            const p = parseMorphFeatures(x.tag, x.features);
            return [x.form, p.posAr];
          });
          const summaryParts = [head.posAr, ...head.notes].filter(Boolean);
          // Compact tuple: [surface, role, shortTag, summary, root, lemma, morphParts]
          return [
            surface,
            head.role,
            head.posAr,
            summaryParts.join(' — '),
            head.root || '',
            head.lemma || '',
            morphParts,
          ];
        });
      out[String(ayahNum)] = sortedWords;
    }
    const file = path.join(QURAN_SURAHS_DIR, `${String(sNum).padStart(3, '0')}.json`);
    fs.writeFileSync(file, JSON.stringify(out), 'utf8');
  }

  const indexPayload = {
    schemaVersion: 1,
    source: 'Tanzil Uthmani (AlQuran Cloud) + Quranic Arabic Corpus v0.4 (mustafa0x/quran-morphology)',
    surahCount: surahsMeta.length,
    ayahCount: totalAyahs,
    morphologyWordCount: morphWordCount,
    surahs: surahsMeta,
    ayahs: ayahsIndex,
  };
  fs.writeFileSync(path.join(QURAN_DIR, 'index.json'), JSON.stringify(indexPayload), 'utf8');
  console.log(`  ✓ Wrote 114 surah morphology files (${morphWordCount} words) + quran/index.json.`);

  return { surahs: surahsMeta.length, ayahs: totalAyahs, morphWords: morphWordCount };
}

async function buildPoetryCorpus() {
  console.log('[3/3] Fetching classical Arabic poetry from ARBML Ashaar (Hugging Face /rows)...');
  fs.mkdirSync(POETRY_DIR, { recursive: true });

  const poems = [];
  const seenKey = new Set();
  let totalVerses = 0;

  // Paginate fast /rows endpoint across diverse classical eras/poets (500 rows -> ~200+ clean classical poems)
  const OFFSETS = [0, 100, 500, 1500, 3000];

  for (const offset of OFFSETS) {
    try {
      const url = `https://datasets-server.huggingface.co/rows?dataset=arbml%2Fashaar&config=default&split=train&offset=${offset}&length=100`;
      const res = await fetchWithTimeout(url, 25000);
      const data = await res.json();
      const rows = data?.rows || [];

      for (const item of rows) {
        const row = item?.row;
        if (!row) continue;
        const poet = String(row['poet name'] || '').trim();
        const title = String(row['poem title'] || '').trim();
        const meter = String(row['poem meter'] || '').trim();
        const era = String(row['poet era'] || '').trim();
        const rawVerses = Array.isArray(row['poem verses']) ? row['poem verses'] : [];
        if (!poet || rawVerses.length < 4) continue;

        // Pair hemistichs [first, second] cleanly (up to 12 verses per poem for compact offline APK size)
        const verses = [];
        for (let i = 0; i + 1 < rawVerses.length && verses.length < 12; i += 2) {
          const h1 = String(rawVerses[i] || '').trim();
          const h2 = String(rawVerses[i + 1] || '').trim();
          if (!h1 || !h2 || h1.length < 6 || h2.length < 6) continue;
          const combined = `${h1} ... ${h2}`;
          verses.push([h1, h2, normalizeArabic(`${h1} ${h2}`), combined]);
        }
        if (verses.length < 2) continue;

        const key = `${poet}::${verses[0][2]}`;
        if (seenKey.has(key)) continue;
        seenKey.add(key);

        poems.push({
          id: `ashaar_${poems.length + 1}`,
          poet,
          title: title || `${poet} — ${verses[0][0].slice(0, 36)}`,
          meter: meter || undefined,
          era: era || undefined,
          verses,
        });
        totalVerses += verses.length;
      }
    } catch (err) {
      console.warn(`  ! Skipped offset ${offset}: ${err.message}`);
    }
  }

  const poetryIndex = {
    schemaVersion: 1,
    source: 'ARBML Ashaar Classical Arabic Poetry Dataset (arbml/ashaar)',
    poemCount: poems.length,
    verseCount: totalVerses,
    poems,
  };
  fs.writeFileSync(path.join(POETRY_DIR, 'index.json'), JSON.stringify(poetryIndex), 'utf8');
  console.log(`  ✓ Wrote ${poems.length} classical poems (${totalVerses} verses) to poetry/index.json.`);
  return { poems: poems.length, verses: totalVerses };
}

function getDirSizeBytes(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += getDirSizeBytes(full);
    else total += fs.statSync(full).size;
  }
  return total;
}

async function main() {
  const qStats = await buildQuranCorpus();
  const pStats = await buildPoetryCorpus();
  const bytes = getDirSizeBytes(path.join(ROOT, 'public', 'data'));
  const mb = (bytes / (1024 * 1024)).toFixed(2);
  console.log('\n=== CORPUS BUILD SUMMARY ===');
  console.log(`Quran:  ${qStats.surahs} surahs, ${qStats.ayahs} ayahs, ${qStats.morphWords} morphology words`);
  console.log(`Poetry: ${pStats.poems} poems, ${pStats.verses} verses`);
  console.log(`Total size in public/data/: ${mb} MB (${bytes} bytes)`);
}

main().catch((err) => {
  console.error('Corpus build failed:', err);
  process.exit(1);
});
