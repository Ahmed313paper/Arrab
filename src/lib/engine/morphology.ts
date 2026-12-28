import { normalizeArabic } from '../arabicNormalize';
import {
  CLOSED_CLASS_MAP,
  DIPTOTE_SET,
  OPEN_LEXICON_MAP,
  type ClosedClassEntry,
  type OpenLexiconEntry,
} from './lexiconTables';

export type NumberCategory =
  | 'singular'
  | 'dual'
  | 'sound_masc_plural'
  | 'sound_fem_plural'
  | 'unknown';

export interface ProcliticSegment {
  text: string;
  normalized: string;
  role: 'conjunction' | 'preposition' | 'definite';
  label: string;
}

export interface EncliticSegment {
  text: string;
  normalized: string;
  role: 'pronoun_possessive_or_obj' | 'subject_pronoun' | 'verb_ending';
  label: string;
}

export interface MorphAnalysis {
  rawSurface: string;
  normalized: string;
  proclitics: ProcliticSegment[];
  stem: string;
  enclitics: EncliticSegment[];
  hasDefiniteAl: boolean;
  hasPrepositionPrefix: boolean;
  hasConjunctionPrefix: boolean;
  numberCategory: NumberCategory;
  isDiptote: boolean;
  diptoteReason?: string;
  /** True when form is a present-tense verb prefix match against mini-lexicon */
  isInferredPresentVerb: boolean;
  inferredPresentPrefix?: string;
  /** True if stem matched a closed-class table entry */
  closedClass?: ClosedClassEntry;
  /** True if stem matched an open-class mini-lexicon entry */
  lexicon?: OpenLexiconEntry;
}

// Words whose leading و/ف/ب/ل/ك are root letters and must NOT be stripped
const NO_STRIP_INITIAL = new Set([
  'و',
  'في',
  'فوق',
  'فهم',
  'فاز',
  'فتح',
  'فصل',
  'فاطمه',
  'فعل',
  'فرح',
  'فكر',
  'فقر',
  'فقد',
  'فقط',
  'فرق',
  'فرص',
  'فم',
  'فجر',
  'فندق',
  'بنت',
  'بيت',
  'باب',
  'بدا',
  'بني',
  'بين',
  'بل',
  'بات',
  'بحر',
  'بلد',
  'بعد',
  'بعض',
  'بقي',
  'بطيء',
  'برج',
  'بستان',
  'كبير',
  'كثير',
  'كريم',
  'كتاب',
  'كتب',
  'كان',
  'كيف',
  'كي',
  'كل',
  'كلا',
  'كلام',
  'كلمه',
  'كرسي',
  'كره',
  'كسر',
  'كشف',
  'كوكب',
  'لعب',
  'لكن',
  'ليس',
  'ليت',
  'لعل',
  'لم',
  'لما',
  'لن',
  'لا',
  'ليل',
  'لون',
  'لسان',
  'لذيذ',
  'لوحه',
  'ولد',
  'وقف',
  'وصل',
  'واسع',
  'ورده',
  'وقت',
  'وجه',
  'وطن',
  'ورق',
  'وجد',
  'وعد',
  'وزن',
  'وضع',
  'وادي',
]);

// Words ending in ان / ين that are NOT duals or sound masculine plurals
const DUAL_PLURAL_EXCEPTIONS = new Set([
  'انسان',
  'مكان',
  'زمان',
  'لسان',
  'عنوان',
  'ميدان',
  'بستان',
  'فستان',
  'برهان',
  'سلطان',
  'رمضان',
  'شعبان',
  'عثمان',
  'لبنان',
  'عمان',
  'قران',
  'بيان',
  'امان',
  'ايمان',
  'احسان',
  'الوان',
  'اخوان',
  'جدران',
  'بنيان',
  'عين',
  'دين',
  'حين',
  'طين',
  'بين',
  'اين',
  'لين',
  'مسكين',
  'سكين',
  'يمين',
  'يقين',
  'حنين',
  'رنين',
  'امين',
  'متين',
  'حزين',
  'سمين',
  'ثمين',
  'مبين',
  'قانون',
  'زيتون',
  'فنون',
  'عيون',
  'ظنون',
  'جنون',
  'سكون',
  'لون',
  'كون',
  'دون',
  'عون',
  'صون',
  'نون',
  'قرون',
  'بطون',
  'مديون',
]);

// Words ending in ات that are NOT sound feminine plurals
const FEM_PLURAL_EXCEPTIONS = new Set([
  'نبات',
  'حياه',
  'مات',
  'فات',
  'بات',
  'ذات',
  'ميقات',
  'فرات',
  'ثبات',
  'شتات',
  'فتاه',
]);

// Common verb stems whose normal form starts with a consonant we might check after ي/ت/ن/أ
const PRESENT_TO_PAST_CACHE = new Map<string, OpenLexiconEntry>();
for (const entry of Object.values(OPEN_LEXICON_MAP)) {
  if (entry.wordClass === 'verb' && entry.presentForm) {
    PRESENT_TO_PAST_CACHE.set(normalizeArabic(entry.presentForm), entry);
  }
  if (entry.verbEntry?.presentForm) {
    PRESENT_TO_PAST_CACHE.set(normalizeArabic(entry.verbEntry.presentForm), {
      ...entry,
      surface: entry.verbEntry.surface,
      wordClass: 'verb',
      transitive: entry.verbEntry.transitive,
      presentForm: entry.verbEntry.presentForm,
      pattern: entry.verbEntry.pattern,
      meaning: entry.verbEntry.meaning,
    });
  }
}

function lookupStem(stem: string): OpenLexiconEntry | undefined {
  if (OPEN_LEXICON_MAP[stem]) return OPEN_LEXICON_MAP[stem];
  // Restore ه -> ة equivalence already folded by normalizeArabic
  return undefined;
}

/**
 * Resolve bare stem or present-tense verb stem against the mini-lexicon.
 */
function resolveLexiconStem(stem: string): {
  lexicon?: OpenLexiconEntry;
  isPresentVerb: boolean;
  presentPrefix?: string;
} {
  if (!stem) return { isPresentVerb: false };

  // Special case: الله
  if (stem === 'الله' || stem === 'لله') {
    return { lexicon: OPEN_LEXICON_MAP['الله'], isPresentVerb: false };
  }

  // Exact match
  const direct = lookupStem(stem);
  if (direct) return { lexicon: direct, isPresentVerb: false };

  // Present tense verb match (e.g. يكتب, تكتب, نكتب, اكتب)
  const exactPresent = PRESENT_TO_PAST_CACHE.get(stem);
  if (exactPresent) {
    return { lexicon: exactPresent, isPresentVerb: true, presentPrefix: stem[0] };
  }

  // Heuristic for triliteral present tense: [يتنا] + 3-letter root stem (e.g., يكتب -> كتب)
  if (stem.length === 4 && /^[يتنا]/.test(stem)) {
    const rest = stem.slice(1);
    const base = lookupStem(rest);
    if (base && (base.wordClass === 'verb' || base.verbEntry)) {
      return {
        lexicon: base.verbEntry
          ? {
              ...base,
              surface: base.verbEntry.surface,
              wordClass: 'verb',
              transitive: base.verbEntry.transitive,
              pattern: base.verbEntry.pattern,
              meaning: base.verbEntry.meaning,
            }
          : base,
        isPresentVerb: true,
        presentPrefix: stem[0],
      };
    }
  }

  // Noun stem with تاء مربوطة converted to ت when attached to a pronoun (مدرست -> مدرسه)
  if (stem.endsWith('ت')) {
    const withHa = stem.slice(0, -1) + 'ه';
    const haHit = lookupStem(withHa);
    if (haHit) return { lexicon: haHit, isPresentVerb: false };
  }

  return { isPresentVerb: false };
}

/**
 * Segment proclitics (و، ف، ب، ل، ك، لل -> ل + ال، ال) safely without stripping
 * root letters or closed-class words.
 */
function stripProclitics(word: string): {
  proclitics: ProcliticSegment[];
  stem: string;
  hasDefiniteAl: boolean;
  hasPrepositionPrefix: boolean;
  hasConjunctionPrefix: boolean;
} {
  const proclitics: ProcliticSegment[] = [];
  let stem = word;
  let hasDefiniteAl = false;
  let hasPrepositionPrefix = false;
  let hasConjunctionPrefix = false;

  // Guard: if word is already exact closed-class or open-lexicon (including الله / الذي / التي), don't strip
  if (
    CLOSED_CLASS_MAP[stem] ||
    OPEN_LEXICON_MAP[stem] ||
    PRESENT_TO_PAST_CACHE.has(stem)
  ) {
    return {
      proclitics,
      stem,
      hasDefiniteAl: stem.startsWith('ال') && stem.length > 3 && !CLOSED_CLASS_MAP[stem],
      hasPrepositionPrefix: false,
      hasConjunctionPrefix: false,
    };
  }

  // Step 1: leading conjunction و / ف
  if (
    stem.length >= 4 &&
    (stem[0] === 'و' || stem[0] === 'ف') &&
    !NO_STRIP_INITIAL.has(stem)
  ) {
    const rest = stem.slice(1);
    // Safe to strip if rest starts with ال, is a closed-class word, is in lexicon, or starts with prepositions ب/ك/ل + ال
    const restStartsDefOrPrep =
      rest.startsWith('ال') ||
      rest.startsWith('لل') ||
      rest.startsWith('بال') ||
      rest.startsWith('كال') ||
      Boolean(CLOSED_CLASS_MAP[rest]) ||
      Boolean(resolveLexiconStem(rest).lexicon) ||
      (rest.length >= 4 && /^[يتنا]/.test(rest) && Boolean(resolveLexiconStem(rest).lexicon));

    if (restStartsDefOrPrep || stem.startsWith('وال') || stem.startsWith('فال')) {
      const ch = stem[0];
      proclitics.push({
        text: ch,
        normalized: ch,
        role: 'conjunction',
        label: ch === 'و' ? 'حرف عطف' : 'حرف عطف / فاء',
      });
      hasConjunctionPrefix = true;
      stem = rest;
    }
  }

  // Special case: لل -> ل + ال (e.g., للمدرسة -> ل + ال + مدرسة)
  if (stem.startsWith('لل') && stem.length >= 4 && !NO_STRIP_INITIAL.has(stem)) {
    proclitics.push({
      text: 'لِ',
      normalized: 'ل',
      role: 'preposition',
      label: 'حرف جر',
    });
    proclitics.push({
      text: 'ال',
      normalized: 'ال',
      role: 'definite',
      label: 'أل التعريف',
    });
    hasPrepositionPrefix = true;
    hasDefiniteAl = true;
    stem = stem.slice(2);
    return { proclitics, stem, hasDefiniteAl, hasPrepositionPrefix, hasConjunctionPrefix };
  }

  // Step 2: leading preposition ب / ك / ل
  if (
    stem.length >= 3 &&
    (stem[0] === 'ب' || stem[0] === 'ك' || stem[0] === 'ل') &&
    !CLOSED_CLASS_MAP[stem] &&
    !OPEN_LEXICON_MAP[stem] &&
    !NO_STRIP_INITIAL.has(stem)
  ) {
    const rest = stem.slice(1);
    const shouldStrip =
      rest.startsWith('ال') ||
      rest.length >= 3 && (Boolean(CLOSED_CLASS_MAP[rest]) || Boolean(resolveLexiconStem(rest).lexicon)) ||
      (stem.length === 2 && (stem === 'به' || stem === 'له' || stem === 'بك' || stem === 'لك' || stem === 'بي' || stem === 'لي'));

    if (shouldStrip) {
      const ch = stem[0];
      proclitics.push({
        text: ch,
        normalized: ch,
        role: 'preposition',
        label: ch === 'ك' ? 'حرف جر للتشبيه' : 'حرف جر',
      });
      hasPrepositionPrefix = true;
      stem = rest;
    }
  }

  // Special case: ال + word
  if (stem.startsWith('ال') && stem.length >= 4 && !CLOSED_CLASS_MAP[stem]) {
    const rest = stem.slice(2);
    if (rest.length >= 2) {
      proclitics.push({
        text: 'ال',
        normalized: 'ال',
        role: 'definite',
        label: 'أل التعريف',
      });
      hasDefiniteAl = true;
      stem = rest;
    }
  }

  return { proclitics, stem, hasDefiniteAl, hasPrepositionPrefix, hasConjunctionPrefix };
}

const PRONOUN_SUFFIX_SPECS: Array<{
  suffix: string;
  label: string;
  role: EncliticSegment['role'];
}> = [
  { suffix: 'هما', label: 'ضمير متصل (مثنى الغائب)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'كم', label: 'ضمير متصل (جمع المخاطبين)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'هن', label: 'ضمير متصل (جمع الغائبات)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'هم', label: 'ضمير متصل (جمع الغائبين)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'ها', label: 'ضمير متصل (مفردة غائبة)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'نا', label: 'ضمير متصل (المتكلمين)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'وا', label: 'واو الجماعة (ضمير رفع متصل)', role: 'subject_pronoun' },
  { suffix: 'ه', label: 'ضمير متصل (مفرد غائب)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'ك', label: 'ضمير متصل (مخاطب)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'ي', label: 'ياء المتكلم (ضمير متصل)', role: 'pronoun_possessive_or_obj' },
  { suffix: 'ت', label: 'تاء الفاعل / تاء التأنيث', role: 'verb_ending' },
];

function stripEnclitics(
  stem: string,
  hasDefiniteAl: boolean
): {
  stem: string;
  enclitics: EncliticSegment[];
} {
  // Definite nouns (الـ...) do NOT take attached possessive pronouns
  if (hasDefiniteAl) return { stem, enclitics: [] };
  if (CLOSED_CLASS_MAP[stem] || OPEN_LEXICON_MAP[stem] || PRESENT_TO_PAST_CACHE.has(stem)) {
    return { stem, enclitics: [] };
  }

  for (const spec of PRONOUN_SUFFIX_SPECS) {
    if (!stem.endsWith(spec.suffix)) continue;
    const candidate = stem.slice(0, -spec.suffix.length);
    if (candidate.length < 2) continue;

    // Check if candidate matches a known lexicon word or present verb or closed-class preposition
    const resolved = resolveLexiconStem(candidate);
    if (resolved.lexicon) {
      return {
        stem: candidate,
        enclitics: [
          {
            text: spec.suffix,
            normalized: spec.suffix,
            role: spec.role,
            label: spec.label,
          },
        ],
      };
    }

    // Check for prepositional attached pronoun (e.g., منه، عنه، فيه، عليه، إليه)
    if (
      ['من', 'عن', 'في', 'علي', 'الي', 'ب', 'ل'].includes(candidate) &&
      spec.role === 'pronoun_possessive_or_obj'
    ) {
      return {
        stem: candidate,
        enclitics: [
          {
            text: spec.suffix,
            normalized: spec.suffix,
            role: spec.role,
            label: spec.label,
          },
        ],
      };
    }
  }

  // Handle safe stripping of dual/sound plural suffix for recognition when no pronoun matched
  if (!DUAL_PLURAL_EXCEPTIONS.has(stem)) {
    for (const suf of ['ون', 'ين', 'ان'] as const) {
      if (stem.endsWith(suf) && stem.length >= 4) {
        const candidate = stem.slice(0, -2);
        const resolved = resolveLexiconStem(candidate);
        if (resolved.lexicon) {
          return {
            stem: candidate,
            enclitics: [
              {
                text: suf,
                normalized: suf,
                role: 'verb_ending',
                label:
                  suf === 'ان'
                    ? 'ألف ونون (علامة المثنى)'
                    : suf === 'ون'
                    ? 'واو ونون (جمع المذكر السالم)'
                    : 'ياء ونون (المثنى أو جمع المذكر السالم)',
              },
            ],
          };
        }
      }
    }
  }

  // Sound feminine plural ات (e.g. طالبات -> طالبه)
  if (!FEM_PLURAL_EXCEPTIONS.has(stem) && stem.endsWith('ات') && stem.length >= 4) {
    const candidate = stem.slice(0, -2);
    const resolved =
      resolveLexiconStem(candidate).lexicon ? resolveLexiconStem(candidate) : resolveLexiconStem(candidate + 'ه');
    if (resolved.lexicon) {
      return {
        stem: candidate + 'ه',
        enclitics: [
          {
            text: 'ات',
            normalized: 'ات',
            role: 'verb_ending',
            label: 'ألف وتاء (جمع المؤنث السالم)',
          },
        ],
      };
    }
  }

  return { stem, enclitics: [] };
}

export function detectNumberCategory(normalizedWord: string, enclitics: EncliticSegment[] = []): NumberCategory {
  if (!normalizedWord) return 'unknown';

  const hasSuffix = (s: string) => enclitics.some((e) => e.normalized === s);
  if (hasSuffix('ون')) return 'sound_masc_plural';
  if (hasSuffix('ان')) return 'dual';
  if (hasSuffix('ات')) return 'sound_fem_plural';
  if (hasSuffix('ين')) return 'sound_masc_plural';

  if (DUAL_PLURAL_EXCEPTIONS.has(normalizedWord)) return 'singular';
  if (FEM_PLURAL_EXCEPTIONS.has(normalizedWord)) return 'singular';

  if (normalizedWord.length >= 5 && normalizedWord.endsWith('ون')) {
    return 'sound_masc_plural';
  }
  if (normalizedWord.length >= 5 && normalizedWord.endsWith('ان')) {
    return 'dual';
  }
  if (normalizedWord.length >= 5 && normalizedWord.endsWith('ين')) {
    return 'sound_masc_plural';
  }
  if (normalizedWord.length >= 4 && normalizedWord.endsWith('ات')) {
    return 'sound_fem_plural';
  }
  return 'singular';
}

export function analyzeMorphology(rawSurface: string): MorphAnalysis {
  const normalized = normalizeArabic(rawSurface);
  const exactClosed = CLOSED_CLASS_MAP[normalized];
  if (exactClosed) {
    return {
      rawSurface,
      normalized,
      proclitics: [],
      stem: normalized,
      enclitics: [],
      hasDefiniteAl: normalized.startsWith('ال') && normalized.length > 3,
      hasPrepositionPrefix: false,
      hasConjunctionPrefix: false,
      numberCategory: 'singular',
      isDiptote: false,
      isInferredPresentVerb: false,
      closedClass: exactClosed,
    };
  }

  const pro = stripProclitics(normalized);
  const enc = stripEnclitics(pro.stem, pro.hasDefiniteAl);
  const stemResolved = resolveLexiconStem(enc.stem);
  const closedAfterStrip = CLOSED_CLASS_MAP[enc.stem];

  // Check diptote status on original normalized stem
  const diptoteKey = stemResolved.lexicon?.normalized || enc.stem;
  const diptoteReason =
    stemResolved.lexicon?.diptoteReason || DIPTOTE_SET[diptoteKey] || DIPTOTE_SET[pro.stem];
  const isDiptote = Boolean(stemResolved.lexicon?.diptote || diptoteReason);

  const numberCategory = detectNumberCategory(pro.stem, enc.enclitics);

  return {
    rawSurface,
    normalized,
    proclitics: pro.proclitics,
    stem: enc.stem,
    enclitics: enc.enclitics,
    hasDefiniteAl: pro.hasDefiniteAl,
    hasPrepositionPrefix: pro.hasPrepositionPrefix,
    hasConjunctionPrefix: pro.hasConjunctionPrefix,
    numberCategory,
    isDiptote,
    diptoteReason,
    isInferredPresentVerb: stemResolved.isPresentVerb,
    inferredPresentPrefix: stemResolved.presentPrefix,
    closedClass: closedAfterStrip,
    lexicon: stemResolved.lexicon,
  };
}
