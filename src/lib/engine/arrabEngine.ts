import type { GrammarEntry } from '../../types/arrab';
import { analyzeMorphology } from './morphology';
import { renderLocalEngineEntry } from './irabRenderer';
import { analyzeSentenceSyntax, type EngineConfidence } from './syntaxRules';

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
 * Phase 1 offline Arabic Grammar Engine entry point.
 * Pure, synchronous, zero network calls, zero external dependencies.
 */
export function analyzeWithLocalEngine(rawText: string): LocalEngineOutcome {
  const trimmed = rawText.trim();
  const syntax = analyzeSentenceSyntax(trimmed);
  const entry = renderLocalEngineEntry(trimmed, syntax);
  const recognizedWords = extractRecognizedWords(trimmed);

  return {
    entry,
    confidence: syntax.confidence,
    ambiguities: syntax.ambiguities,
    recognizedWords,
  };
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
