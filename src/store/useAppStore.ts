import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ByokConfig,
  CardDepth,
  LangMode,
  ReadingFont,
  ThemeMode,
} from '../types/arrab';
import { isUpdateNewer, type AvailableUpdateInfo } from '../lib/updateCheck';

interface PreferencesState {
  theme: ThemeMode;
  lang: LangMode;
  readingFont: ReadingFont;
  showUnderlines: boolean;
  cardDepth: CardDepth;
  showQuizHints: boolean;
  showOnlineSearch: boolean;
  showSixthPortal: boolean;
  examHapticEnabled: boolean;
  examToneEnabled: boolean;
  autoCheckUpdates: boolean;
  availableUpdate: AvailableUpdateInfo | null;
  dismissedUpdateVersion: string | null;
  lastUpdateCheckAt: number | null;
  byok: ByokConfig;
  setTheme: (theme: ThemeMode) => void;
  setLang: (lang: LangMode) => void;
  setReadingFont: (font: ReadingFont) => void;
  setShowUnderlines: (show: boolean) => void;
  setCardDepth: (depth: CardDepth) => void;
  setShowQuizHints: (show: boolean) => void;
  setShowOnlineSearch: (show: boolean) => void;
  setShowSixthPortal: (show: boolean) => void;
  setExamHapticEnabled: (enabled: boolean) => void;
  setExamToneEnabled: (enabled: boolean) => void;
  setAutoCheckUpdates: (enabled: boolean) => void;
  setAvailableUpdate: (info: AvailableUpdateInfo | null) => void;
  dismissUpdate: (version: string) => void;
  setLastUpdateCheckAt: (ts: number) => void;
  clearStaleUpdate: (currentVersion: string) => void;
  updateByok: (patch: Partial<ByokConfig>) => void;
  clearByokKey: () => void;
}

const DEFAULT_BYOK: ByokConfig = {
  enabled: false,
  provider: 'gemini',
  baseUrl: 'https://api.openai.com/v1',
  model: 'gemini-2.5-flash',
  apiKey: '',
};

export const usePrefsStore = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: 'system',
      lang: 'ar',
      readingFont: 'amiri',
      showUnderlines: true,
      cardDepth: 'full',
      showQuizHints: true,
      showOnlineSearch: true,
      showSixthPortal: true,
      examHapticEnabled: true,
      examToneEnabled: true,
      autoCheckUpdates: true,
      availableUpdate: null,
      dismissedUpdateVersion: null,
      lastUpdateCheckAt: null,
      byok: DEFAULT_BYOK,
      setTheme: (theme) => set({ theme }),
      setLang: (lang) => set({ lang }),
      setReadingFont: (readingFont) => set({ readingFont }),
      setShowUnderlines: (showUnderlines) => set({ showUnderlines }),
      setCardDepth: (cardDepth) => set({ cardDepth }),
      setShowQuizHints: (showQuizHints) => set({ showQuizHints }),
      setShowOnlineSearch: (showOnlineSearch) => set({ showOnlineSearch }),
      setShowSixthPortal: (showSixthPortal) => set({ showSixthPortal }),
      setExamHapticEnabled: (examHapticEnabled) => set({ examHapticEnabled }),
      setExamToneEnabled: (examToneEnabled) => set({ examToneEnabled }),
      setAutoCheckUpdates: (autoCheckUpdates) => set({ autoCheckUpdates }),
      setAvailableUpdate: (availableUpdate) => set({ availableUpdate }),
      dismissUpdate: (version) => set({ dismissedUpdateVersion: version }),
      setLastUpdateCheckAt: (lastUpdateCheckAt) => set({ lastUpdateCheckAt }),
      clearStaleUpdate: (currentVersion) =>
        set((state) => {
          if (state.availableUpdate && !isUpdateNewer(state.availableUpdate.version, currentVersion)) {
            return { availableUpdate: null, dismissedUpdateVersion: null };
          }
          return state;
        }),
      updateByok: (patch) =>
        set((state) => ({ byok: { ...state.byok, ...patch } })),
      clearByokKey: () =>
        set((state) => ({
          byok: { ...state.byok, enabled: false, apiKey: '' },
        })),
    }),
    {
      name: 'arrab-prefs-v1',
    }
  )
);
