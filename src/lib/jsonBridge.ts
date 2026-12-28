import { z } from 'zod';
import { ExternalGrammarEntrySchema } from '../schemas/arrabSchema';
import type { EntryKind, GrammarEntry, SourceBadge } from '../types/arrab';
import { normalizeArabic } from './arabicNormalize';

export function buildPoetryPrompt(verse: string, previousVerse?: string): string {
  const prevSection = previousVerse?.trim()
    ? `\nالبيت السابق (للسياق وفهم الضمائر فقط — لا تعربه):\n"""${previousVerse.trim()}"""\n`
    : '';
  return `أنت نحويٌّ وعروضيٌّ عربيٌّ خبير. أعرب البيت الشعري التالي بدقة مع إخراج JSON صالح فقط (دون أي شرح خارجه):
${prevSection}
البيت المطلوب إعرابه:
"""${verse.trim()}"""

الشروط:
1. ابدأ بحقل proseReorder (النثر التوضيحي للبيت بالترتيب النحوي الطبيعي) لفهم التقديم والتأخير.
2. اضبط الكلمات بالشكل الكامل، وافصل السوابق واللواحق في مصفوفة morphemes.
3. اجعل examSummary مختصراً جاهزاً للامتحان، وreasoning تفسيراً موجزاً ("لماذا؟").
4. حدد role لكل كلمة بإحدى القيم فقط: "nominative" | "accusative" | "genitive" | "verb_particle" | "indeclinable".
5. حدد wordClass بإحدى القيم فقط: "noun" | "verb" | "particle" | "proper_noun".
6. اذكر poeticLicenseNote إن وجدت ضرورة شعرية، وبحر البيت في meter.

القالب الإلزامي (JSON فقط):
{
  "kind": "poetry",
  "title": "عنوان موجز للبيت",
  "vocalizedText": "الشطر الأول … الشطر الثاني",
  "poet": "اسم الشاعر إن عُرف",
  "poemTitle": "عنوان القصيدة إن عُرف",
  "meter": "اسم البحر العروضي",
  "firstHemistich": "الشطر الأول مشكولاً",
  "secondHemistich": "الشطر الثاني مشكولاً",
  "proseReorder": "النثر التوضيحي للبيت",
  "poeticLicenseNote": "الضرورة الشعرية إن وجدت",
  "words": [
    {
      "surface": "الكلمة مشكولة",
      "role": "nominative",
      "shortTag": "مبتدأ",
      "examSummary": "إعراب مختصر جاهز للامتحان",
      "morphemes": [{ "segment": "الجزء", "role": "وظيفته" }],
      "reasoning": "سبب هذا الإعراب بإيجاز",
      "elidedOrImplied": "تقدير المحذوف إن وجد",
      "alternatives": [{ "label": "وجه آخر", "summary": "ملخصه", "reasoning": "تعليله" }],
      "lexicon": {
        "contextualMeaning": "المعنى في السياق",
        "root": "ج-ذ-ر",
        "pattern": "الوزن الصرفي",
        "wordClass": "noun",
        "numberOrPlural": "الجمع أو المفرد"
      }
    }
  ],
  "sentences": [
    { "segment": "(الجملة)", "iRab": "إعراب الجملة ومحلها", "hasPlace": true }
  ]
}`;
}

export function buildProsePrompt(sentence: string): string {
  return `أنت نحويٌّ ولغويٌّ عربيٌّ خبير. اضبط الجملة التالية بالشكل الكامل أولاً، ثم أعربها بدقة مع إخراج JSON صالح فقط (دون أي شرح خارجه):

النص المطلوب إعرابه:
"""${sentence.trim()}"""

الشروط:
1. شكّل vocalizedText تشكيلاً صحيحاً كاملاً.
2. فكّك السوابق واللواحق والضمائر المتصلة في مصفوفة morphemes لكل كلمة.
3. اجعل examSummary مختصراً جاهزاً للامتحان، وreasoning تفسيراً موجزاً ("لماذا؟").
4. حدد role لكل كلمة بإحدى القيم فقط: "nominative" | "accusative" | "genitive" | "verb_particle" | "indeclinable".
5. حدد wordClass بإحدى القيم فقط: "noun" | "verb" | "particle" | "proper_noun".

القالب الإلزامي (JSON فقط):
{
  "kind": "prose",
  "title": "عنوان موجز للجملة",
  "vocalizedText": "النص مشكولاً تشكيلاً كاملاً",
  "words": [
    {
      "surface": "الكلمة مشكولة",
      "role": "nominative",
      "shortTag": "فاعل",
      "examSummary": "إعراب مختصر جاهز للامتحان",
      "morphemes": [{ "segment": "الجزء", "role": "وظيفته" }],
      "reasoning": "سبب هذا الإعراب بإيجاز",
      "elidedOrImplied": "تقدير المحذوف إن وجد",
      "alternatives": [{ "label": "وجه آخر", "summary": "ملخصه", "reasoning": "تعليله" }],
      "lexicon": {
        "contextualMeaning": "المعنى في السياق",
        "root": "ج-ذ-ر",
        "pattern": "الوزن الصرفي",
        "wordClass": "verb",
        "numberOrPlural": "الجمع أو المضارع"
      }
    }
  ],
  "sentences": [
    { "segment": "(الجملة)", "iRab": "إعراب الجملة ومحلها", "hasPlace": false }
  ]
}`;
}

/**
 * Strip accidental ```json ... ``` or ``` ... ``` markdown fences.
 */
export function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json|JSON)?\s*\n?([\s\S]*?)\n?```$/);
  if (fenced) {
    return fenced[1].trim();
  }
  // Handle leading/trailing prose surrounding a fenced block
  const innerFence = trimmed.match(/```(?:json|JSON)?\s*\n?([\s\S]*?)\n?```/);
  if (innerFence) {
    return innerFence[1].trim();
  }
  return trimmed;
}

export interface ParseBridgeSuccess {
  ok: true;
  entry: GrammarEntry;
}

export interface ParseBridgeFailure {
  ok: false;
  code: 'EMPTY_INPUT' | 'INVALID_JSON' | 'SCHEMA_VALIDATION_FAILED';
  messageAr: string;
  messageEn: string;
  diagnostic: string;
  nextStepAr: string;
  nextStepEn: string;
}

export type ParseBridgeResult = ParseBridgeSuccess | ParseBridgeFailure;

export function formatZodIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length
        ? issue.path
            .map((p, idx) =>
              typeof p === 'number' ? `[${p}]` : idx === 0 ? String(p) : `.${String(p)}`
            )
            .join('')
        : '(root)';
      return `${path}: ${issue.message}`;
    })
    .join('\n');
}

export function parseBridgeJson(
  raw: string,
  options: {
    source?: SourceBadge;
    fallbackKind?: EntryKind;
    idPrefix?: string;
    nowIso?: string;
  } = {}
): ParseBridgeResult {
  const cleaned = stripJsonFences(raw);
  if (!cleaned) {
    return {
      ok: false,
      code: 'EMPTY_INPUT',
      messageAr: 'حقل JSON فارغ. الصق مخرجات التحليل أولاً.',
      messageEn: 'JSON input is empty. Paste the analysis output first.',
      diagnostic: 'EMPTY_INPUT: received 0 characters after trimming',
      nextStepAr: 'انسخ القالب ثم الصق رد النموذج بصيغة JSON هنا.',
      nextStepEn: 'Copy the prompt, then paste the JSON response here.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      code: 'INVALID_JSON',
      messageAr: 'تعذّر قراءة النص كـ JSON صالح.',
      messageEn: 'Could not parse text as valid JSON.',
      diagnostic: `INVALID_JSON: ${detail}`,
      nextStepAr: 'تحقق من إغلاق الأقواس والفواصل وعدم وجود نص خارج القالب.',
      nextStepEn: 'Check for unclosed braces, trailing commas, or stray prose outside the JSON.',
    };
  }

  const validation = ExternalGrammarEntrySchema.safeParse(parsed);
  if (!validation.success) {
    return {
      ok: false,
      code: 'SCHEMA_VALIDATION_FAILED',
      messageAr: 'بنية JSON غير مطابقة لقالب عَرّاب المطلوب.',
      messageEn: 'JSON structure does not match the required ARRAB schema.',
      diagnostic: formatZodIssues(validation.error),
      nextStepAr: 'صحّح الحقول المشار إليها أعلاه أو أعد نسخ القالب الإلزامي.',
      nextStepEn: 'Fix the reported field paths above or re-run using the strict prompt.',
    };
  }

  const data = validation.data;
  const now = options.nowIso || new Date().toISOString();
  const kind: EntryKind = data.kind || options.fallbackKind || 'prose';
  const normalizedText = normalizeArabic(data.vocalizedText);
  const idBase = options.idPrefix || (options.source === 'ai_byok' ? 'byok' : 'json');
  const entryId =
    data.id?.trim() || `${idBase}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const entry: GrammarEntry = {
    id: entryId,
    kind,
    title: data.title.trim(),
    vocalizedText: data.vocalizedText.trim(),
    normalizedText,
    source: options.source || 'imported_json',
    sourceNote: data.sourceNote,
    surahNumber: data.surahNumber,
    surahName: data.surahName,
    ayahNumber: data.ayahNumber,
    poet: data.poet,
    poemTitle: data.poemTitle,
    meter: data.meter,
    firstHemistich: data.firstHemistich,
    secondHemistich: data.secondHemistich,
    proseReorder: data.proseReorder,
    poeticLicenseNote: data.poeticLicenseNote,
    words: data.words.map((w, idx) => ({
      id: w.id?.trim() || `${entryId}_w${idx + 1}`,
      surface: w.surface.trim(),
      normalized: w.normalized?.trim() || normalizeArabic(w.surface),
      role: w.role,
      shortTag: w.shortTag.trim(),
      examSummary: w.examSummary.trim(),
      morphemes: w.morphemes,
      reasoning: w.reasoning.trim(),
      elidedOrImplied: w.elidedOrImplied,
      alternatives: w.alternatives,
      lexicon: w.lexicon,
    })),
    sentences: data.sentences,
    createdAt: now,
    updatedAt: now,
  };

  return { ok: true, entry };
}
