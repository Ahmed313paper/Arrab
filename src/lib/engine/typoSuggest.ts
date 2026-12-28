import { normalizeArabic } from '../arabicNormalize';
import { CLOSED_CLASS_ENTRIES, OPEN_LEXICON_ENTRIES } from './lexiconTables';
import { analyzeMorphology } from './morphology';

/**
 * Pure bounded Levenshtein distance helper optimized for distance === 1 checks.
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return 2;

  // Fast exact distance-1 check (insert / delete / substitute)
  if (la === lb) {
    let diffs = 0;
    for (let i = 0; i < la; i++) {
      if (a[i] !== b[i]) {
        diffs += 1;
        if (diffs > 1) return 2;
      }
    }
    return diffs;
  }

  // One char length difference
  const shorter = la < lb ? a : b;
  const longer = la < lb ? b : a;
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) {
      i += 1;
      j += 1;
    } else if (!skipped) {
      skipped = true;
      j += 1;
    } else {
      return 2;
    }
  }
  return 1;
}

interface CandidateForm {
  normalized: string;
  display: string;
  priority: number;
}

// Built once at module load for O(1) bucketed lookup by length
const CANDIDATES_BY_LENGTH = new Map<number, CandidateForm[]>();
const SEEN_CANDIDATES = new Set<string>();

function addCandidate(normalized: string, display: string, priority: number): void {
  if (normalized.length < 3 || SEEN_CANDIDATES.has(normalized)) return;
  SEEN_CANDIDATES.add(normalized);
  const bucket = CANDIDATES_BY_LENGTH.get(normalized.length);
  if (bucket) {
    bucket.push({ normalized, display, priority });
  } else {
    CANDIDATES_BY_LENGTH.set(normalized.length, [{ normalized, display, priority }]);
  }
}

function initCandidates(): void {
  for (const cc of CLOSED_CLASS_ENTRIES) {
    addCandidate(cc.normalized, cc.surface.replace(/[\u064B-\u065F\u0670]/g, ''), 3);
  }

  for (const entry of OPEN_LEXICON_ENTRIES) {
    const baseDisplay = entry.surface.replace(/[\u064B-\u065F\u0670]/g, '');
    addCandidate(entry.normalized, baseDisplay, entry.wordClass === 'verb' ? 2 : 1);

    if (entry.wordClass === 'verb') {
      // Common past-tense conjugated forms (e.g., اشترى -> اشتري + ت -> اشتريت)
      const pastStemDisplay = baseDisplay.endsWith('ى')
        ? baseDisplay.slice(0, -1) + 'ي'
        : baseDisplay;
      for (const suf of ['ت', 'نا', 'وا', 'تم'] as const) {
        addCandidate(entry.normalized + suf, pastStemDisplay + suf, 2);
      }
      if (entry.presentForm) {
        const presNorm = normalizeArabic(entry.presentForm);
        const presDisplay = entry.presentForm.replace(/[\u064B-\u065F\u0670]/g, '');
        addCandidate(presNorm, presDisplay, 2);
        if (presNorm.length >= 4 && presNorm[0] === 'ي') {
          for (const pref of ['ت', 'ن', 'أ'] as const) {
            const normPref = pref === 'أ' ? 'ا' : pref;
            addCandidate(normPref + presNorm.slice(1), pref + presDisplay.slice(1), 2);
          }
        }
      }
    } else if (entry.wordClass === 'noun' && !entry.normalized.startsWith('ال')) {
      addCandidate('ال' + entry.normalized, 'ال' + baseDisplay, 1);
    }
  }
}

initCandidates();

/**
 * Find the single best Levenshtein-1 correction for an unknown Arabic token.
 */
export function suggestWordCorrection(rawWord: string): string | undefined {
  const norm = normalizeArabic(rawWord);
  if (norm.length < 4) return undefined;

  let best: CandidateForm | undefined;
  for (const len of [norm.length - 1, norm.length, norm.length + 1]) {
    const bucket = CANDIDATES_BY_LENGTH.get(len);
    if (!bucket) continue;
    for (const cand of bucket) {
      if (levenshteinDistance(norm, cand.normalized) === 1) {
        if (
          !best ||
          cand.priority > best.priority ||
          (cand.priority === best.priority && cand.normalized.length > best.normalized.length)
        ) {
          best = cand;
        }
      }
    }
  }

  return best?.display;
}

/**
 * Returns a full corrected sentence suggestion when at least one unknown word
 * matches a known lexicon stem or verb+suffix form at Levenshtein distance === 1.
 */
export function suggestSentenceCorrection(rawText: string): string | undefined {
  const trimmed = rawText.trim();
  if (!trimmed) return undefined;

  const words = trimmed.split(/\s+/);
  if (words.length === 0 || words.length > 14) return undefined;

  let changed = false;
  let unfixableUnknowns = 0;
  const corrected: string[] = [];

  for (const raw of words) {
    const clean = raw.replace(/[.,،؛:؟!«»"'()[\]{}<>]/g, '');
    if (!clean) {
      corrected.push(raw);
      continue;
    }

    const morph = analyzeMorphology(clean);
    const isRecognized = Boolean(
      morph.closedClass || morph.lexicon || morph.isDiptote || morph.inferredByPattern
    );
    if (isRecognized) {
      corrected.push(raw);
      continue;
    }

    const fix = suggestWordCorrection(clean);
    if (fix) {
      changed = true;
      corrected.push(raw.replace(clean, fix));
    } else {
      unfixableUnknowns += 1;
      corrected.push(raw);
    }
  }

  // Only suggest when we actually fixed something and the sentence isn't mostly gibberish
  if (!changed || unfixableUnknowns > 1) return undefined;
  return corrected.join(' ');
}
