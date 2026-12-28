import type { LexiconSeedItem } from '../types/arrab';
import { normalizeArabic, normalizeRoot } from './arabicNormalize';
import { analyzeMorphology } from './engine/morphology';

export interface LexiconMorphFallbackResult {
  surface: string;
  displayStem: string;
  root?: string;
  pattern?: string;
  wordClass: 'noun' | 'verb' | 'particle' | 'proper_noun';
  feminineTaNote?: string;
  proclitics: string[];
  enclitics: string[];
}

const DIACRITICS_ONLY_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/**
 * Keeps ة distinct from ه and preserves hamza carriers (ئ/ؤ/أ/إ/آ) as ء/أ for root extraction.
 */
function stripDiacriticsPreserveTaAndHamza(raw: string): string {
  return raw.trim().replace(DIACRITICS_ONLY_RE, '');
}

function normalizeHamzaForRoot(ch: string): string {
  if (ch === 'ئ' || ch === 'ؤ' || ch === 'أ' || ch === 'إ' || ch === 'آ') return 'أ';
  return ch;
}

const SPECIAL_HAMZA_ROOTS: Record<string, { root: string; pattern?: string }> = {
  وئيد: { root: 'و-أ-د', pattern: 'فَعِيل' },
  وئيدة: { root: 'و-أ-د', pattern: 'فَعِيلَة' },
  سائل: { root: 'س-أ-ل', pattern: 'فَاعِل' },
  سائلة: { root: 'س-أ-ل', pattern: 'فَاعِلَة' },
  رئيس: { root: 'ر-أ-س', pattern: 'فَعِيل' },
  رئيسة: { root: 'ر-أ-س', pattern: 'فَعِيلَة' },
  فؤاد: { root: 'ف-أ-د', pattern: 'فُعَال' },
  بئس: { root: 'ب-أ-س', pattern: 'فَعِلَ' },
  مؤمن: { root: 'أ-م-ن', pattern: 'مُفْعِل' },
  مؤمنة: { root: 'أ-م-ن', pattern: 'مُفْعِلَة' },
  هيئة: { root: 'ه-ي-أ', pattern: 'فَعْلَة' },
  بيئة: { root: 'ب-و-أ', pattern: 'فَعْلَة' },
};

/**
 * Extracts a clean Arabic morphological pattern (الوزن الصرفي) and triliteral root
 * without leaking internal ة->ه normalization or folding medial hamza (ئ/ؤ) into ي/و.
 */
export function analyzeLexiconFallback(rawWord: string): LexiconMorphFallbackResult {
  const surface = rawWord.trim();
  const clean = stripDiacriticsPreserveTaAndHamza(surface);
  const m = analyzeMorphology(surface);

  // Strip الـ cleanly for display stem (preserving ة!)
  let work = clean;
  const proclitics: string[] = [];
  if (work.startsWith('ال') && work.length > 4) {
    work = work.slice(2);
    proclitics.push('ال (أل التعريف)');
  }

  let hasTaMarbuta = false;
  if (work.endsWith('ة') && work.length >= 4) {
    hasTaMarbuta = true;
    work = work.slice(0, -1);
  }

  const displayStem = work || clean;
  const feminineTaNote = hasTaMarbuta ? 'تاء التأنيث المربوطة (ة)' : undefined;

  // 1. Check exact medial-hamza curated roots first
  const specialHit = SPECIAL_HAMZA_ROOTS[clean] || SPECIAL_HAMZA_ROOTS[displayStem];
  if (specialHit) {
    const pattern =
      hasTaMarbuta && specialHit.pattern && !specialHit.pattern.endsWith('ة')
        ? `${specialHit.pattern}َة`
        : specialHit.pattern;
    return {
      surface,
      displayStem,
      root: specialHit.root,
      pattern,
      wordClass: 'noun',
      feminineTaNote,
      proclitics,
      enclitics: hasTaMarbuta ? ['ة (تاء التأنيث المربوطة)'] : [],
    };
  }

  // 2. Match standard Arabic nominal/verbal patterns on displayStem (hamza preserved!)
  const chars = Array.from(displayStem);
  let pattern: string | undefined;
  let rootLetters: string[] | undefined;

  if (chars.length === 6 && displayStem.startsWith('است') && chars[4] === 'ا') {
    pattern = hasTaMarbuta ? 'اسْتِفْعَالَة' : 'اسْتِفْعَال';
    rootLetters = [chars[3], chars[5]]; // 6-letter استفعال needs 7 chars usually
  } else if (chars.length === 7 && displayStem.startsWith('است') && chars[5] === 'ا') {
    pattern = 'اسْتِفْعَال';
    rootLetters = [chars[3], chars[4], chars[6]];
  } else if (chars.length === 6 && displayStem.startsWith('مست')) {
    pattern = hasTaMarbuta ? 'مُسْتَفْعِلَة' : 'مُسْتَفْعِل';
    rootLetters = [chars[3], chars[4], chars[5]];
  } else if (chars.length === 5 && chars[0] === 'م' && chars[2] === 'ت') {
    pattern = hasTaMarbuta ? 'مُفْتَعِلَة' : 'مُفْتَعِل';
    rootLetters = [chars[1], chars[3], chars[4]];
  } else if (chars.length === 5 && chars[0] === 'م' && chars[3] === 'و') {
    pattern = hasTaMarbuta ? 'مَفْعُولَة' : 'مَفْعُول';
    rootLetters = [chars[1], chars[2], chars[4]];
  } else if (chars.length === 5 && chars[0] === 'م' && chars[3] === 'ا') {
    pattern = 'مِفْعَال';
    rootLetters = [chars[1], chars[2], chars[4]];
  } else if (chars.length === 5 && chars[0] === 'ت' && chars[3] === 'ي') {
    pattern = 'تَفْعِيل';
    rootLetters = [chars[1], chars[2], chars[4]];
  } else if (chars.length === 5 && chars[0] === 'م' && chars[2] === 'ا') {
    pattern = hasTaMarbuta ? 'مُفَاعَلَة' : 'مُفَاعِل';
    rootLetters = [chars[1], chars[3], chars[4]];
  } else if (chars.length === 5 && (chars[0] === 'ا' || chars[0] === 'إ') && chars[3] === 'ا') {
    pattern = 'إِفْعَال';
    rootLetters = [chars[1], chars[2], chars[4]];
  } else if (chars.length === 4 && chars[2] === 'ي') {
    pattern = hasTaMarbuta ? 'فَعِيلَة' : 'فَعِيل';
    rootLetters = [chars[0], chars[1], chars[3]];
  } else if (chars.length === 4 && chars[1] === 'ا') {
    pattern = hasTaMarbuta ? 'فَاعِلَة' : 'فَاعِل';
    rootLetters = [chars[0], chars[2], chars[3]];
  } else if (chars.length === 4 && chars[2] === 'و') {
    pattern = hasTaMarbuta ? 'فَعُولَة' : 'فُعُول';
    rootLetters = [chars[0], chars[1], chars[3]];
  } else if (chars.length === 4 && chars[2] === 'ا') {
    pattern = hasTaMarbuta ? 'فِعَالَة' : 'فِعَال';
    rootLetters = [chars[0], chars[1], chars[3]];
  } else if (chars.length === 4 && chars[0] === 'م') {
    pattern = hasTaMarbuta ? 'مَفْعَلَة' : 'مَفْعَل';
    rootLetters = [chars[1], chars[2], chars[3]];
  } else if (chars.length === 3) {
    pattern = hasTaMarbuta ? 'فَعْلَة' : 'فَعْل';
    rootLetters = [chars[0], chars[1], chars[2]];
  }

  // Normalize hamza carriers (ئ/ؤ/أ/إ/آ -> ء or أ) — NEVER fold ئ into ي!
  const root =
    m.lexicon?.root ||
    (rootLetters && rootLetters.length === 3
      ? rootLetters.map((c) => (c === 'ئ' || c === 'ؤ' ? (chars.length === 3 ? 'ء' : 'أ') : normalizeHamzaForRoot(c))).join('-')
      : undefined);

  const wordClass =
    m.lexicon?.wordClass ||
    m.inferredWordClass ||
    (m.isInferredPresentVerb || m.isImperativeVerb ? 'verb' : 'noun');

  return {
    surface,
    displayStem,
    root,
    pattern: m.lexicon?.pattern || pattern,
    wordClass,
    feminineTaNote,
    proclitics: proclitics.length > 0 ? proclitics : m.proclitics.map((p) => `${p.text} (${p.label})`),
    enclitics: hasTaMarbuta
      ? ['ة (تاء التأنيث المربوطة)']
      : m.enclitics.map((e) => `${e.text} (${e.label})`),
  };
}

/**
 * Strict 5-tier relevance ranking for Lexicon search.
 * Guarantees 1-2 letter queries (e.g. "و", "وي") NEVER match inside description/gloss text
 * (so عَلَى never appears first for "و" or "وي").
 */
export function rankLexiconSearch(
  items: LexiconSeedItem[],
  query: string,
  kindFilter: 'all' | 'indeclinable' | 'declinable' = 'all'
): LexiconSeedItem[] {
  const trimmed = query.trim();
  const qNorm = normalizeArabic(trimmed);
  const rNorm = normalizeRoot(trimmed);

  const byKind = items.filter((item) => {
    if (kindFilter === 'indeclinable') return item.isIndeclinable;
    if (kindFilter === 'declinable') return !item.isIndeclinable;
    return true;
  });

  if (!qNorm) return byKind;

  const allowGlossMatch = qNorm.length >= 3;
  const scored: Array<{ item: LexiconSeedItem; tier: number; idx: number }> = [];

  for (let idx = 0; idx < byKind.length; idx++) {
    const item = byKind[idx];
    const normWord = item.normalized;
    const normRoot = item.normalizedRoot || '';

    let tier = 0;
    if (item.surface === trimmed || normWord === qNorm) {
      tier = 1; // Exact word match
    } else if (normWord.startsWith(qNorm)) {
      tier = 2; // Word starts with query
    } else if (rNorm && normRoot && normRoot === rNorm) {
      tier = 3; // Exact root match
    } else if (normWord.includes(qNorm) || (rNorm.length >= 2 && normRoot.includes(rNorm))) {
      tier = 4; // Word/root contains query
    } else if (allowGlossMatch && normalizeArabic(item.contextualMeaning).includes(qNorm)) {
      tier = 5; // Description/gloss match ONLY for >= 3 char queries
    }

    if (tier > 0) {
      scored.push({ item, tier, idx });
    }
  }

  scored.sort((a, b) => a.tier - b.tier || a.item.normalized.length - b.item.normalized.length || a.idx - b.idx);
  return scored.map((s) => s.item);
}
