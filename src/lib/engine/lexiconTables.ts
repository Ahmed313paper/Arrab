/**
 * Compatibility barrel re-exporting from the modular Phase 4 lexicon (`./lexicon/`).
 * All existing imports from `./lexiconTables` continue to work unchanged.
 */

export {
  CLOSED_CLASS_ENTRIES,
  type AdverbKind,
  type ClosedClassCategory,
  type ClosedClassEntry,
} from './lexicon/closedClass';

export {
  VERBS_LEXICON,
  type Transitivity,
  type VerbLexiconEntry,
  type VerbWeakType,
} from './lexicon/verbsLexicon';

export {
  DERIVED_STATE_ADJS,
  DIPTOTE_SET,
  DUAL_USE_ENTRIES,
  FIVE_NOUNS_MAP,
  NON_HUMAN_PLURAL_SET,
  NOUNS_LEXICON,
  PROTECTED_TA_NOUNS,
  PURPOSE_VERBAL_NOUNS,
  UNMARKED_FEMININE_SET,
  VERBAL_NOUN_SET,
  type Animacy,
  type OpenLexiconEntry,
  type SemanticClass,
} from './lexicon/nounsLexicon';

export {
  CLOSED_CLASS_MAP,
  LEXICON_STATS,
  LOOKUP_CLOSED_MAP,
  LOOKUP_OPEN_MAP,
  OPEN_LEXICON_ENTRIES,
  OPEN_LEXICON_MAP,
  ROOT_INDEX_MAP,
  lookupByRoot,
  searchCuratedLexicon,
} from './lexicon/lexiconIndex';
