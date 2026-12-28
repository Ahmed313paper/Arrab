import { normalizeArabic } from '../arabicNormalize';
import type { GrammarEntry } from '../../types/arrab';
import { analyzeMorphology } from './morphology';
import { renderLocalEngineEntry } from './irabRenderer';
import { analyzeSentenceSyntax, type EngineConfidence } from './syntaxRules';
import { suggestSentenceCorrection } from './typoSuggest';

export const ENGINE_VERSION = '4.0.0';

const MAX_ENGINE_CACHE = 100;
const engineCache = new Map<string, LocalEngineOutcome>();

/**
 * Clears the bounded in-memory LRU cache (e.g., after importing a new corpus pack).
 */
export function clearEngineCache(): void {
  engineCache.clear();
}

export function getEngineCacheSize(): number {
  return engineCache.size;
}

export interface RecognizedWordChip {
  surface: string;
  normalized: string;
  shortTag: string;
  meaning: string;
  isIndeclinable: boolean;
}

export interface LocalEngineOutcome {
  entry: GrammarEntry;
  confidence: EngineConfidence;
  ambiguities: string[];
  recognizedWords: RecognizedWordChip[];
  suggestion?: string;
}

/**
 * Extract recognized closed-class or mini-lexicon words from any Arabic text
 * (used for unknown poetry and low-confidence prose chips without guessing syntax).
 */
export function extractRecognizedWords(rawText: string): RecognizedWordChip[] {
  const words = rawText
    .replace(/[.,،؛:؟!«»"'()[\]{}<>|/\\…]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const chips: RecognizedWordChip[] = [];

  for (const raw of words) {
    const morph = analyzeMorphology(raw);
    if (seen.has(morph.normalized)) continue;

    if (morph.closedClass) {
      seen.add(morph.normalized);
      chips.push({
        surface: morph.rawSurface,
        normalized: morph.normalized,
        shortTag: morph.closedClass.shortTag,
        meaning: morph.closedClass.meaning,
        isIndeclinable: true,
      });
    } else if (morph.lexicon) {
      seen.add(morph.normalized);
      chips.push({
        surface: morph.rawSurface,
        normalized: morph.normalized,
        shortTag:
          morph.lexicon.wordClass === 'verb'
            ? 'فعل'
            : morph.lexicon.wordClass === 'proper_noun'
            ? 'اسم علم'
            : 'اسم',
        meaning: morph.lexicon.meaning,
        isIndeclinable: false,
      });
    }
  }

  return chips;
}

/**
 * Phase 4 offline Arabic Grammar Engine entry point.
 * Pure, synchronous, bounded LRU cached, zero network calls.
 */
export function analyzeWithLocalEngine(
  rawText: string,
  modeHint = 'prose'
): LocalEngineOutcome {
  const trimmed = rawText.trim();
  const cacheKey = `${modeHint}|${normalizeArabic(trimmed)}|${trimmed}`;

  const cached = engineCache.get(cacheKey);
  if (cached) {
    // Refresh LRU recency order
    engineCache.delete(cacheKey);
    engineCache.set(cacheKey, cached);
    return cached;
  }

  const syntax = analyzeSentenceSyntax(trimmed);
  const entry = renderLocalEngineEntry(trimmed, syntax);
  const recognizedWords = extractRecognizedWords(trimmed);
  const suggestion =
    syntax.confidence === 'low' ? suggestSentenceCorrection(trimmed) : undefined;

  const outcome: LocalEngineOutcome = {
    entry,
    confidence: syntax.confidence,
    ambiguities: syntax.ambiguities,
    recognizedWords,
    suggestion,
  };

  if (engineCache.size >= MAX_ENGINE_CACHE) {
    const oldestKey = engineCache.keys().next().value;
    if (oldestKey !== undefined) {
      engineCache.delete(oldestKey);
    }
  }
  engineCache.set(cacheKey, outcome);

  return outcome;
}

/**
 * Compact plain-text summary for quiet review/error reporting from ReaderView.
 */
export function buildLocalReviewSummary(entry: GrammarEntry): string {
  const tags = entry.words.map((w) => `${w.surface}: ${w.shortTag}`).join(' | ');
  return [
    `ARRAB Local Engine v${ENGINE_VERSION}`,
    `النص: ${entry.vocalizedText}`,
    `الوسوم: ${tags}`,
  ].join('\n');
}

/**
 * Plain human-readable Arabic question for students to paste into any AI app.
 * Deliberately contains NO JSON schema or developer jargon.
 */
export function buildSimpleAiQuestion(text: string, isPoetry = false): string {
  const trimmed = text.trim();
  if (isPoetry) {
    return [
      'أعرب هذا البيت الشعري إعراباً نحوياً واضحاً ومختصراً يناسب الطلاب:',
      `«${trimmed}»`,
      '',
      'المطلوب:',
      '1) ضبط الكلمات بالشكل الكامل.',
      '2) إعراب كل كلمة بإيجاز ودقة مع توضيح سبب العلامة الإعرابية.',
      '3) توضيح النثر التوضيحي للبيت إن وُجد تقديم وتأخير، ومحل الجمل من الإعراب.',
    ].join('\n');
  }
  return [
    'أعرب هذه الجملة العربية إعراباً نحوياً واضحاً ومختصراً يناسب الطلاب:',
    `«${trimmed}»`,
    '',
    'المطلوب:',
    '1) ضبط الجملة بالشكل الكامل.',
    '2) إعراب كل كلمة بإيجاز ودقة مع بيان السبب (مثل: فاعل مرفوع، مفعول به منصوب، ممنوع من الصرف…).',
    '3) ذكر محل الجملة من الإعراب في سطر واحد.',
  ].join('\n');
}
