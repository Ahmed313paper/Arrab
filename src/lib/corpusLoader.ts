import type { GrammarEntry, GrammarRole, LexiconSeedItem, WordAnalysis, WordClass } from '../types/arrab';
import { registerCorpusLexiconHints, type CorpusLexiconHint } from './engine/morphology';

export interface QuranSurahMeta {
  n: number;
  ar: string;
  en: string;
  count: number;
}

export interface QuranIndexPayload {
  schemaVersion: number;
  source: string;
  surahCount: number;
  ayahCount: number;
  morphologyWordCount: number;
  surahs: QuranSurahMeta[];
  /** [surahNumber, ayahNumber, uthmaniText, normalizedText] */
  ayahs: Array<[number, number, string, string]>;
}

export interface PoetryPoemRecord {
  id: string;
  poet: string;
  title: string;
  meter?: string;
  era?: string;
  /** [firstHemistich, secondHemistich, normalizedCombined, formattedCombined] */
  verses: Array<[string, string, string, string]>;
}

export interface PoetryIndexPayload {
  schemaVersion: number;
  source: string;
  poemCount: number;
  verseCount: number;
  poems: PoetryPoemRecord[];
}

export interface QuranSearchHit {
  surah: number;
  ayah: number;
  surahName: string;
  text: string;
  normalized: string;
  score: number;
  fuzzy: boolean;
}

export interface PoetrySearchHit {
  poemId: string;
  poet: string;
  title: string;
  meter?: string;
  era?: string;
  firstHemistich: string;
  secondHemistich: string;
  combined: string;
  normalized: string;
}

type SurahMorphTuple = [
  surface: string,
  role: string,
  shortTag: string,
  summary: string,
  root: string,
  lemma: string,
  morphParts: Array<[string, string]>
];

const ARABIC_DIACRITICS_RE =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED\u0640]/g;

let quranIndexCache: QuranIndexPayload | null = null;
let quranIndexPromise: Promise<QuranIndexPayload | null> | null = null;
let poetryIndexCache: PoetryIndexPayload | null = null;
let poetryIndexPromise: Promise<PoetryIndexPayload | null> | null = null;
const surahMorphCache = new Map<number, Record<string, SurahMorphTuple[]>>();

export function normalizeQuranSearchText(input: string): string {
  return String(input || '')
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

/**
 * Bounded Levenshtein distance <= 1 check (fast O(n), no matrix allocation).
 */
export function isEditDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (la < 2 || lb < 2) return false;

  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      edits++;
      if (edits > 1) return false;
      if (la > lb) i++;
      else if (lb > la) j++;
      else {
        i++;
        j++;
      }
    }
  }
  if (i < la || j < lb) edits++;
  return edits <= 1;
}

/**
 * Prepare search tokens so Uthmani joined vocatives (e.g. "يانار" vs "يا نار") match cleanly.
 */
function expandVocativeTokens(normalized: string): string[] {
  const raw = normalized.split(' ').filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const tok = raw[i];
    if (tok === 'يا' && i + 1 < raw.length) {
      out.push(`يا${raw[i + 1]}`);
      i++;
    } else {
      out.push(tok);
    }
  }
  return out;
}

/**
 * Pure, synchronous search over a loaded QuranIndexPayload (tested in unit tests).
 * Supports exact normalized substring match + fuzzy token matching (edit distance <= 1).
 */
export function searchQuranIndex(
  index: QuranIndexPayload,
  query: string,
  limit = 8
): QuranSearchHit[] {
  const qNorm = normalizeQuranSearchText(query);
  if (!qNorm || qNorm.length < 3) return [];

  const qJoined = expandVocativeTokens(qNorm).join(' ');
  const qTokens = expandVocativeTokens(qNorm);
  if (qTokens.length === 0) return [];

  const surahMap = new Map<number, string>();
  for (const s of index.surahs) surahMap.set(s.n, s.ar);

  const hits: QuranSearchHit[] = [];

  for (const [surah, ayah, text, norm] of index.ayahs) {
    // 1. Exact substring match (direct or vocative-joined)
    if (norm === qNorm || norm === qJoined) {
      hits.push({
        surah,
        ayah,
        surahName: surahMap.get(surah) || `سورة ${surah}`,
        text,
        normalized: norm,
        score: 2.0,
        fuzzy: false,
      });
      continue;
    }
    if (norm.includes(qNorm) || norm.includes(qJoined)) {
      hits.push({
        surah,
        ayah,
        surahName: surahMap.get(surah) || `سورة ${surah}`,
        text,
        normalized: norm,
        score: 1.5,
        fuzzy: false,
      });
      continue;
    }

    // 2. Fuzzy token match (requires >= 2 query tokens to avoid noisy single-word hits)
    if (qTokens.length >= 2) {
      const aTokens = expandVocativeTokens(norm);
      if (aTokens.length < qTokens.length) continue;

      let matched = 0;
      let exactTokens = 0;
      let cursor = 0;

      for (const qt of qTokens) {
        let foundIdx = -1;
        let isExact = false;
        for (let k = cursor; k < aTokens.length; k++) {
          const at = aTokens[k];
          if (at === qt) {
            foundIdx = k;
            isExact = true;
            break;
          }
          if (isEditDistanceAtMostOne(qt, at)) {
            foundIdx = k;
            break;
          }
        }
        if (foundIdx !== -1) {
          matched++;
          if (isExact) exactTokens++;
          cursor = foundIdx + 1;
        }
      }

      const ratio = matched / qTokens.length;
      const minRequired = qTokens.length <= 2 ? 1.0 : 0.75;
      if (ratio >= minRequired && matched >= 2) {
        hits.push({
          surah,
          ayah,
          surahName: surahMap.get(surah) || `سورة ${surah}`,
          text,
          normalized: norm,
          score: ratio + exactTokens * 0.05,
          fuzzy: exactTokens < qTokens.length,
        });
      }
    }
  }

  hits.sort((a, b) => b.score - a.score || a.surah - b.surah || a.ayah - b.ayah);
  return hits.slice(0, limit);
}

export async function loadQuranIndex(): Promise<QuranIndexPayload | null> {
  if (quranIndexCache) return quranIndexCache;
  if (!quranIndexPromise) {
    quranIndexPromise = fetch('/data/quran/index.json')
      .then((res) => (res.ok ? (res.json() as Promise<QuranIndexPayload>) : null))
      .then((data) => {
        if (data && Array.isArray(data.ayahs) && data.ayahs.length > 0) {
          quranIndexCache = data;
          return data;
        }
        return null;
      })
      .catch(() => null);
  }
  return quranIndexPromise;
}

export async function loadPoetryIndex(): Promise<PoetryIndexPayload | null> {
  if (poetryIndexCache) return poetryIndexCache;
  if (!poetryIndexPromise) {
    poetryIndexPromise = fetch('/data/poetry/index.json')
      .then((res) => (res.ok ? (res.json() as Promise<PoetryIndexPayload>) : null))
      .then((data) => {
        if (data && Array.isArray(data.poems)) {
          poetryIndexCache = data;
          return data;
        }
        return null;
      })
      .catch(() => null);
  }
  return poetryIndexPromise;
}

export function searchPoetryIndex(
  index: PoetryIndexPayload,
  query: string,
  limit = 12
): PoetrySearchHit[] {
  const qNorm = normalizeQuranSearchText(query);
  if (!qNorm || qNorm.length < 2) return [];

  const hits: PoetrySearchHit[] = [];
  for (const poem of index.poems) {
    const poetMatch = normalizeQuranSearchText(poem.poet).includes(qNorm);
    const titleMatch = normalizeQuranSearchText(poem.title).includes(qNorm);

    for (const [h1, h2, vNorm, combined] of poem.verses) {
      if (vNorm.includes(qNorm) || poetMatch || titleMatch) {
        hits.push({
          poemId: poem.id,
          poet: poem.poet,
          title: poem.title,
          meter: poem.meter,
          era: poem.era,
          firstHemistich: h1,
          secondHemistich: h2,
          combined,
          normalized: vNorm,
        });
        if (hits.length >= limit) return hits;
        if (poetMatch || titleMatch) break; // Show 1 lead verse per poem on poet/title query
      }
    }
  }
  return hits;
}

function mapRole(role: string): GrammarRole {
  if (
    role === 'nominative' ||
    role === 'accusative' ||
    role === 'genitive' ||
    role === 'verb_particle' ||
    role === 'indeclinable'
  ) {
    return role;
  }
  return 'indeclinable';
}

function mapWordClass(shortTag: string): WordClass {
  if (shortTag.includes('فعل')) return 'verb';
  if (shortTag.includes('علم')) return 'proper_noun';
  if (shortTag.includes('حرف') || shortTag.includes('أداة') || shortTag.includes('ضمير')) {
    return 'particle';
  }
  return 'noun';
}

export async function loadSurahMorphology(
  surahNum: number
): Promise<Record<string, SurahMorphTuple[]> | null> {
  if (surahMorphCache.has(surahNum)) return surahMorphCache.get(surahNum)!;
  try {
    const padded = String(surahNum).padStart(3, '0');
    const res = await fetch(`/data/quran/surahs/${padded}.json`);
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, SurahMorphTuple[]>;
    surahMorphCache.set(surahNum, data);
    return data;
  } catch {
    return null;
  }
}

export async function buildQuranEntryFromCorpus(
  hit: QuranSearchHit
): Promise<GrammarEntry> {
  const morphData = await loadSurahMorphology(hit.surah);
  const rawWords = morphData?.[String(hit.ayah)] || [];

  const words: WordAnalysis[] =
    rawWords.length > 0
      ? rawWords.map(([surface, role, shortTag, summary, root, lemma, morphParts], idx) => ({
          id: `q_${hit.surah}_${hit.ayah}_w${idx + 1}`,
          surface,
          normalized: normalizeQuranSearchText(surface),
          role: mapRole(role),
          shortTag,
          examSummary: summary || shortTag,
          morphemes: morphParts.map(([seg, segRole]) => ({
            segment: seg,
            role: segRole,
          })),
          reasoning: lemma
            ? `التحليل الصرفي والنحوي من مدوّنة القرآن الكريم (الأصل المعجمي: ${lemma}${root ? `، الجذر: ${root}` : ''}).`
            : 'التحليل الصرفي والنحوي من مدوّنة القرآن الكريم (Quranic Arabic Corpus v0.4).',
          alternatives: [],
          lexicon: {
            contextualMeaning: lemma ? `الأصل المعجمي: ${lemma}` : shortTag,
            root: root || undefined,
            wordClass: mapWordClass(shortTag),
          },
        }))
      : hit.text.split(/\s+/).map((surface, idx) => ({
          id: `q_${hit.surah}_${hit.ayah}_w${idx + 1}`,
          surface,
          normalized: normalizeQuranSearchText(surface),
          role: 'indeclinable',
          shortTag: 'لفظ قرآني',
          examSummary: 'نص قرآني موثّق بالرسم العثماني (Tanzil).',
          morphemes: [{ segment: surface, role: 'لفظ قرآني' }],
          reasoning: 'النص القرآني محفوظ حرفياً من مشروع تنزيل (Tanzil Uthmani).',
          alternatives: [],
          lexicon: {
            contextualMeaning: surface,
            wordClass: 'noun',
          },
        }));

  const now = new Date().toISOString();
  return {
    id: `q_${hit.surah}_${hit.ayah}`,
    kind: 'quran',
    title: `${hit.surahName} — الآية ${hit.ayah}`,
    vocalizedText: hit.text,
    normalizedText: hit.normalized,
    source: 'verified_local',
    sourceNote: hit.fuzzy
      ? 'طوبقت بالآية الكريمة · Tanzil Uthmani + Quranic Arabic Corpus v0.4'
      : 'Tanzil Uthmani + Quranic Arabic Corpus v0.4',
    surahNumber: hit.surah,
    surahName: hit.surahName,
    ayahNumber: hit.ayah,
    words,
    sentences: [],
    createdAt: now,
    updatedAt: now,
  };
}

export interface ExpandedLexiconPayload {
  schemaVersion: number;
  source: string;
  entryCount: number;
  rootCount: number;
  /** [surface, normalized, root, normalizedRoot, wordClass, shortTag, role, isIndeclinable, meaning] */
  entries: Array<[string, string, string, string, string, string, string, number, string]>;
}

let expandedLexiconCache: ExpandedLexiconPayload | null = null;
let expandedLexiconPromise: Promise<ExpandedLexiconPayload | null> | null = null;

/**
 * Deduplicates "سورة" when formatting Quran reader subtitles
 * (e.g., "سُورَةُ الأَنْبِيَاءِ" -> "سُورَةُ الأَنْبِيَاءِ · آية 69", never "سورة سُورَةُ الأَنْبِيَاءِ").
 */
export function formatSurahSubtitle(
  surahName: string,
  ayahNumber: number | undefined,
  lang: 'ar' | 'en'
): string {
  const cleanName = surahName.trim();
  const normStart = normalizeQuranSearchText(cleanName);
  const hasSurahPrefix = normStart.startsWith('سوره') || /^surah\b/i.test(cleanName);
  const surahPart =
    lang === 'ar'
      ? hasSurahPrefix
        ? cleanName
        : `سورة ${cleanName}`
      : hasSurahPrefix
      ? cleanName
      : `Surah ${cleanName}`;
  if (ayahNumber === undefined) return surahPart;
  return lang === 'ar' ? `${surahPart} · آية ${ayahNumber}` : `${surahPart} · Ayah ${ayahNumber}`;
}

export async function loadExpandedLexicon(): Promise<ExpandedLexiconPayload | null> {
  if (expandedLexiconCache) return expandedLexiconCache;
  if (!expandedLexiconPromise) {
    expandedLexiconPromise = fetch('/data/lexicon/index.json')
      .then((res) => (res.ok ? (res.json() as Promise<ExpandedLexiconPayload>) : null))
      .then((data) => {
        if (data && Array.isArray(data.entries) && data.entries.length > 0) {
          expandedLexiconCache = data;
          const hintMap = new Map<string, CorpusLexiconHint>();
          for (const [surface, normalized, root, , wordClass, shortTag, , , meaning] of data.entries) {
            if (!hintMap.has(normalized)) {
              hintMap.set(normalized, {
                surface,
                normalized,
                root: root || undefined,
                wordClass: (wordClass === 'verb' || wordClass === 'particle' || wordClass === 'proper_noun'
                  ? wordClass
                  : 'noun') as CorpusLexiconHint['wordClass'],
                shortTag,
                meaning,
              });
            }
          }
          registerCorpusLexiconHints(hintMap);
          return data;
        }
        return null;
      })
      .catch(() => null);
  }
  return expandedLexiconPromise;
}

export function mapExpandedLexiconToItems(payload: ExpandedLexiconPayload): LexiconSeedItem[] {
  return payload.entries.map(
    ([surface, normalized, root, normalizedRoot, wordClass, shortTag, role, isIndeclinable, meaning], idx) => ({
      id: `exp_lex_${normalized}_${idx}`,
      surface,
      normalized,
      root: root || undefined,
      normalizedRoot: normalizedRoot || undefined,
      wordClass: (wordClass === 'verb' || wordClass === 'particle' || wordClass === 'proper_noun'
        ? wordClass
        : 'noun') as WordClass,
      isIndeclinable: Boolean(isIndeclinable),
      shortTag,
      role: mapRole(role),
      contextualMeaning: meaning,
      source: 'verified_local',
    })
  );
}

/**
 * Privacy-first external search helper (opens browser only on explicit user tap; zero scraping).
 */
export function openOnlineSearch(
  query: string,
  kind: 'irab' | 'quran' | 'poetry' = 'irab'
): void {
  const clean = query.trim();
  if (!clean) return;
  const searchQuery =
    kind === 'irab'
      ? `إعراب ${clean}`
      : kind === 'quran'
      ? `إعراب الآية ${clean}`
      : `شرح وإعراب بيت الشعر ${clean}`;
  const url = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
  try {
    window.open(url, '_blank', 'noopener,noreferrer');
  } catch {
    // Non-fatal
  }
}
