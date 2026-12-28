import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBridgeJson, stripJsonFences } from './jsonBridge';

test('strips markdown json code fences cleanly', () => {
  const wrapped = '```json\n{"hello": "world"}\n```';
  assert.equal(stripJsonFences(wrapped), '{"hello": "world"}');

  const withIntro = 'إليك النتيجة:\n```json\n{"a": 1}\n```\nبالتوفيق';
  assert.equal(stripJsonFences(withIntro), '{"a": 1}');
});

test('accepts valid Poetry payload wrapped in markdown fence', () => {
  const raw = `\`\`\`json
  {
    "kind": "poetry",
    "title": "بيت تجريبي",
    "vocalizedText": "العِلْمُ نُورٌ … وَالجَهْلُ ظَلامٌ",
    "meter": "الرجز",
    "proseReorder": "العلم نور والجهل ظلام.",
    "words": [
      {
        "surface": "العِلْمُ",
        "role": "nominative",
        "shortTag": "مبتدأ",
        "examSummary": "مبتدأ مرفوع بالضمة.",
        "morphemes": [{ "segment": "ال", "role": "تعريف" }],
        "reasoning": "اسم مرفوع في أول الجملة.",
        "lexicon": {
          "contextualMeaning": "المعرفة",
          "root": "ع-ل-م",
          "pattern": "فِعْل",
          "wordClass": "noun"
        }
      }
    ],
    "sentences": []
  }
  \`\`\``;

  const result = parseBridgeJson(raw, { nowIso: '2026-01-01T00:00:00.000Z' });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.entry.kind, 'poetry');
    assert.equal(result.entry.source, 'imported_json');
    assert.equal(result.entry.words[0].normalized, 'العلم');
    assert.equal(result.entry.proseReorder, 'العلم نور والجهل ظلام.');
  }
});

test('rejects malformed payload with exact zod field paths', () => {
  const raw = JSON.stringify({
    kind: 'prose',
    title: 'جملة ناقصة',
    vocalizedText: 'كَتَبَ الطَّالِبُ',
    words: [
      {
        surface: 'كَتَبَ',
        role: 'indeclinable',
        shortTag: 'فعل ماض',
        examSummary: 'فعل ماض مبني على الفتح.',
        reasoning: 'ماض مجرد.',
        lexicon: { contextualMeaning: 'خط', wordClass: 'verb' },
      },
      {
        surface: 'الطَّالِبُ',
        role: 'nominative',
        shortTag: 'فاعل',
        reasoning: 'من قام بالكتابة.',
        lexicon: { contextualMeaning: 'المتعلم', wordClass: 'noun' },
      },
    ],
  });

  const result = parseBridgeJson(raw);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, 'SCHEMA_VALIDATION_FAILED');
    assert.match(result.diagnostic, /words\[1\]\.examSummary/);
  }
});
