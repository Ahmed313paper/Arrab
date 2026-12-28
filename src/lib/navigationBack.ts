import type { RootTab, SettingsSubPage } from '../types/arrab';

export interface BackStackState {
  hasConfirm: boolean;
  hasDownload: boolean;
  hasMobileSheet: boolean;
  overlayType: 'none' | 'reader' | 'single_word' | 'bridge';
  quizMode: boolean;
  quizRevealed: boolean;
  settingsOpen: boolean;
  settingsSub: SettingsSubPage;
  tab: RootTab;
  hasActiveGrammarLesson: boolean;
  hasActiveLibrarySub: boolean;
  hasActiveLexiconDetail: boolean;
}

export type BackAction =
  | 'close_confirm'
  | 'close_download'
  | 'close_mobile_sheet'
  | 'unreveal_quiz'
  | 'exit_quiz'
  | 'close_overlay'
  | 'settings_to_root'
  | 'close_settings'
  | 'close_grammar_lesson'
  | 'close_library_sub'
  | 'close_lexicon_detail'
  | 'go_home'
  | 'allow_exit';

/**
 * Pure, deterministic hierarchical back-stack resolver shared by App.tsx and unit tests.
 */
export function resolveBackStep(state: BackStackState): BackAction {
  if (state.hasConfirm) return 'close_confirm';
  if (state.hasDownload) return 'close_download';
  if (state.hasMobileSheet) return 'close_mobile_sheet';
  if (state.overlayType === 'reader' && state.quizMode) {
    return state.quizRevealed ? 'unreveal_quiz' : 'exit_quiz';
  }
  if (state.overlayType !== 'none') return 'close_overlay';
  if (state.settingsOpen) {
    return state.settingsSub !== 'root' ? 'settings_to_root' : 'close_settings';
  }
  if (state.tab === 'grammar' && state.hasActiveGrammarLesson) {
    return 'close_grammar_lesson';
  }
  if (state.tab === 'library' && state.hasActiveLibrarySub) {
    return 'close_library_sub';
  }
  if (state.tab === 'lexicon' && state.hasActiveLexiconDetail) {
    return 'close_lexicon_detail';
  }
  if (state.tab !== 'home') return 'go_home';
  return 'allow_exit';
}
