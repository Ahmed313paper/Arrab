import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  BookOpenText,
  Library,
  GraduationCap,
  BookA,
  ClipboardCheck,
  Settings,
  WifiOff,
  ArrowLeft,
  ArrowRight,
  X,
} from 'lucide-react';
import { App as CapApp } from '@capacitor/app';
import { checkForUpdates, UPDATE_COOLDOWN_MS } from './lib/updateCheck';
import type {
  Bookmark,
  CorpusPackMeta,
  GrammarEntry,
  GrammarRole,
  HistoryItem,
  LexiconSeedItem,
  QuizSessionStats,
  RootTab,
  SettingsSubPage,
} from './types/arrab';
import { db, ensureSeeded } from './db/arrabDb';
import { VERIFIED_CORPUS_SEED } from './data/corpusSeed';
import { LEXICON_SEED } from './data/lexiconSeed';
import { usePrefsStore } from './store/useAppStore';
import { normalizeArabic, makeCacheKey } from './lib/arabicNormalize';
import { routeInput, type RouterModeHint } from './lib/router';
import {
  buildLocalReviewSummary,
  buildSimpleAiQuestion,
  clearEngineCache,
  extractRecognizedWords,
  type RecognizedWordChip,
} from './lib/engine/arrabEngine';
import {
  buildQuranEntryFromCorpus,
  loadExpandedLexicon,
  loadPoetryIndex,
  loadQuranIndex,
  searchPoetryIndex,
  searchQuranIndex,
  type PoetrySearchHit,
  type QuranSearchHit,
} from './lib/corpusLoader';
import { analyzeWithByok } from './lib/byokClient';
import { buildBackupPayload, validateBackupJson, validateCorpusPackJson } from './lib/backup';
import { createInitialQuizStats, recordQuizAnswer } from './lib/quiz';
import {
  copyToClipboard,
  isNativePlatform,
  registerIncomingTextHandler,
  resolveThemeMode,
  syncNativeChrome,
  triggerLightHaptic,
} from './lib/nativeBridge';
import { computeQuizWeakSpots, exportIrabCardPng } from './lib/phase6Tools';
import { getInstalledNeuralMeta } from './lib/neural/modelStore';
import { runOnDeviceNeuralParser } from './lib/neural/onnxRunner';
import { adjudicateHybridAnalysis } from './lib/neural/hybridAdjudicator';
import { exportTextFile } from './lib/exportFile';
import { useBackGuard } from './hooks/useBackGuard';
import { useKeyboardOpen } from './hooks/useKeyboardOpen';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useStrings } from './lib/i18n';
import { APP_AR, APP_EN, APP_VERSION, BRAND_AR, BRAND_EN } from './lib/constants';
import { ArrabEmblem } from './components/ArrabEmblem';
import { SplashOverlay } from './components/SplashOverlay';
import { BottomNav } from './components/BottomNav';
import { ConfirmModal } from './components/ConfirmModal';
import { DownloadModal } from './components/DownloadModal';
import { ToastBar, type ToastMessage } from './components/ToastBar';
import { HomeView } from './components/HomeView';
import { ReaderView } from './components/ReaderView';
import { BridgePanel, type ArchivedPoetryMeta } from './components/BridgePanel';
import { SingleWordPanel } from './components/SingleWordPanel';
import { LibraryView, type LibrarySubView } from './components/LibraryView';
import { GrammarView } from './components/GrammarView';
import { LexiconView } from './components/LexiconView';
import { SixthScientificView, SIXTH_TAB_LABEL } from './components/SixthScientificView';
import { SettingsView } from './components/SettingsView';
import { GRAMMAR_LESSON_MAP } from './data/grammarGuide';
import { resolveBackStep } from './lib/navigationBack';

type ActiveOverlay =
  | { type: 'none' }
  | { type: 'reader'; entryId: string }
  | { type: 'single_word'; item: LexiconSeedItem | null; rawWord: string }
  | {
      type: 'bridge';
      mode: 'poetry' | 'prose' | 'quran_not_bundled';
      query: string;
      poetryMeta?: ArchivedPoetryMeta;
      recognizedWords?: RecognizedWordChip[];
      ambiguities?: string[];
      suggestion?: string;
    };

type ConfirmAction =
  | null
  | {
      title: string;
      description: string;
      onConfirm: () => Promise<void> | void;
    };

export default function App() {
  const {
    theme,
    lang,
    readingFont,
    showUnderlines,
    cardDepth,
    showQuizHints,
    showOnlineSearch,
    showSixthPortal,
    examHapticEnabled,
    examToneEnabled,
    autoCheckUpdates,
    availableUpdate,
    dismissedUpdateVersion,
    lastUpdateCheckAt,
    byok,
    setTheme,
    setLang,
    setReadingFont,
    setShowUnderlines,
    setCardDepth,
    setShowQuizHints,
    setShowOnlineSearch,
    setShowSixthPortal,
    setExamHapticEnabled,
    setExamToneEnabled,
    setAvailableUpdate,
    dismissUpdate,
    setLastUpdateCheckAt,
    clearStaleUpdate,
    updateByok,
    clearByokKey,
  } = usePrefsStore();

  const s = useStrings(lang);
  const keyboardOpen = useKeyboardOpen();
  const pwa = usePWAInstall();

  const [tab, setTab] = useState<RootTab>('home');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSub, setSettingsSub] = useState<SettingsSubPage>('root');
  const [activeGrammarLessonId, setActiveGrammarLessonId] = useState<string | null>(null);
  const [librarySubView, setLibrarySubView] = useState<LibrarySubView>({ type: 'index' });
  const [lexiconDetailOpen, setLexiconDetailOpen] = useState(false);
  const [lexiconCloseSignal, setLexiconCloseSignal] = useState(0);
  const [overlay, setOverlay] = useState<ActiveOverlay>({ type: 'none' });

  const [corpusEntries, setCorpusEntries] = useState<GrammarEntry[]>(VERIFIED_CORPUS_SEED);
  const [userEntries, setUserEntries] = useState<GrammarEntry[]>([]);
  const [ephemeralEngineEntry, setEphemeralEngineEntry] = useState<GrammarEntry | null>(null);
  const [lexiconItems, setLexiconItems] = useState<LexiconSeedItem[]>(LEXICON_SEED);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [quizMap, setQuizMap] = useState<Record<string, QuizSessionStats>>({});
  const [corpusPacks, setCorpusPacks] = useState<CorpusPackMeta[]>([]);

  const [query, setQuery] = useState('');
  const [modeHint, setModeHint] = useState<RouterModeHint>('auto');
  const [selectedWordIndex, setSelectedWordIndex] = useState(0);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [quizMode, setQuizMode] = useState(false);
  const [quizRevealed, setQuizRevealed] = useState(false);
  const [selectedQuizRole, setSelectedQuizRole] = useState<string | null>(null);
  const [sessionUnderlines, setSessionUnderlines] = useState(showUnderlines);

  const [downloadOpen, setDownloadOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [byokLoading, setByokLoading] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const toastTimer = useRef<number | null>(null);
  const lastBackPress = useRef<number>(0);
  const mainRef = useRef<HTMLElement | null>(null);
  const startQuizNextRef = useRef(false);
  const sixthBackHandlerRef = useRef<(() => boolean) | null>(null);

  // Reset scroll position and ensure body overflow never gets stuck on tab/overlay change
  useEffect(() => {
    document.body.style.overflow = '';
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [tab, overlay.type, overlay.type === 'reader' ? overlay.entryId : '']);

  const showToast = useCallback(
    (
      text: string,
      tone: ToastMessage['tone'] = 'default',
      undo?: { label: string; onUndo: () => void }
    ) => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      setToast({
        id: Date.now(),
        text,
        tone,
        undoLabel: undo?.label,
        onUndo: undo?.onUndo,
      });
      toastTimer.current = window.setTimeout(() => setToast(null), undo ? 4500 : 2800);
    },
    []
  );

  // Prevent unexpected WebView document scroll drift when keyboard opens/closes
  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Sync theme, direction, lang, reading font on <html> and subscribe to OS Dark Mode changes
  useEffect(() => {
    void syncNativeChrome(theme);
    if (theme !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      void syncNativeChrome('system');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    html.dataset.readingFont = readingFont;
  }, [lang, readingFont]);

  useEffect(() => {
    setSessionUnderlines(showUnderlines);
  }, [showUnderlines]);

  // Suppress default contextmenu on non-input chrome (MIRVA Rule 11)
  useEffect(() => {
    const onCtx = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('input, textarea, .selectable-text')) return;
      e.preventDefault();
    };
    window.addEventListener('contextmenu', onCtx);
    return () => window.removeEventListener('contextmenu', onCtx);
  }, []);

  // Online/offline status
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Auto-clear stale update notice after installing a new version + silent background auto-check
  useEffect(() => {
    clearStaleUpdate(APP_VERSION);
  }, [clearStaleUpdate]);

  const runSilentUpdateCheck = useCallback(async () => {
    const state = usePrefsStore.getState();
    if (!state.autoCheckUpdates) return;
    const now = Date.now();
    if (state.lastUpdateCheckAt && now - state.lastUpdateCheckAt < UPDATE_COOLDOWN_MS) {
      return;
    }
    const res = await checkForUpdates(false);
    if (res.error) return; // Completely silent offline/failure
    setLastUpdateCheckAt(res.checkedAt);
    if (res.hasUpdate && res.latestVersion) {
      setAvailableUpdate({
        version: res.latestVersion,
        tagName: res.tagName || `arrab-v${res.latestVersion}`,
        downloadUrl: res.downloadUrl || null,
        releaseUrl: res.releaseUrl || null,
        releaseNotes: res.releaseNotes || null,
        checkedAt: res.checkedAt,
      });
    } else {
      setAvailableUpdate(null);
    }
  }, [setAvailableUpdate, setLastUpdateCheckAt]);

  useEffect(() => {
    void runSilentUpdateCheck();
    const onVis = () => {
      if (!document.hidden) void runSilentUpdateCheck();
    };
    document.addEventListener('visibilitychange', onVis);

    let removeCap: (() => void) | undefined;
    if (isNativePlatform()) {
      const p = CapApp.addListener('appStateChange', (st) => {
        if (st.isActive) void runSilentUpdateCheck();
      });
      removeCap = () => {
        p.then((h) => h.remove()).catch(() => {});
      };
    }

    return () => {
      document.removeEventListener('visibilitychange', onVis);
      removeCap?.();
    };
  }, [runSilentUpdateCheck]);

  // Register Service Worker for offline shell
  useEffect(() => {
    if ('serviceWorker' in navigator && !isNativePlatform()) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  // Seed & hydrate IndexedDB (Dexie)
  const reloadFromDb = useCallback(async () => {
    try {
      await ensureSeeded();
      const [c, u, l, b, h, q, p] = await Promise.all([
        db.corpusEntries.toArray(),
        db.userEntries.toArray(),
        db.lexiconSeed.toArray(),
        db.bookmarks.orderBy('createdAt').reverse().toArray(),
        db.history.orderBy('timestamp').reverse().toArray(),
        db.quizStats.toArray(),
        db.corpusPacks.orderBy('importedAt').reverse().toArray(),
      ]);
      if (c.length) setCorpusEntries(c);
      setUserEntries(u);
      if (l.length) setLexiconItems(l);
      setBookmarks(b);
      setHistory(h);
      const qRecord: Record<string, QuizSessionStats> = {};
      for (const st of q) qRecord[st.entryId] = st;
      setQuizMap(qRecord);
      setCorpusPacks(p);
    } catch {
      // In-memory seed fallback remains ready
    }
  }, []);

  useEffect(() => {
    void reloadFromDb();
    // Lazily warm expanded lexicon hints in background (stays outside main JS bundle)
    void loadExpandedLexicon();
  }, [reloadFromDb]);

  // All entries merged (userEntries override same-id corpus if any)
  const allEntries = useMemo(() => {
    const map = new Map<string, GrammarEntry>();
    for (const e of corpusEntries) map.set(e.id, e);
    for (const e of userEntries) map.set(e.id, e);
    return Array.from(map.values());
  }, [corpusEntries, userEntries]);

  const activeEntry = useMemo(() => {
    if (overlay.type !== 'reader') return null;
    const stored = allEntries.find((e) => e.id === overlay.entryId);
    if (stored) return stored;
    if (ephemeralEngineEntry && ephemeralEngineEntry.id === overlay.entryId) {
      return ephemeralEngineEntry;
    }
    return null;
  }, [allEntries, ephemeralEngineEntry, overlay]);

  const recordHistory = useCallback(async (item: Omit<HistoryItem, 'id' | 'timestamp'>) => {
    const existing = history.find((p) => p.normalizedQuery === item.normalizedQuery);
    const record: HistoryItem = {
      id: existing?.id || `h_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...item,
    };
    setHistory((prev) =>
      [record, ...prev.filter((p) => p.normalizedQuery !== record.normalizedQuery)].slice(0, 200)
    );
    try {
      await db.history.put(record);
    } catch {
      // Non-fatal
    }
  }, [history]);

  const handleDeleteHistoryItem = useCallback(async (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    await db.history.delete(id).catch(() => {});
  }, []);

  const handleTogglePinHistory = useCallback(
    async (item: HistoryItem) => {
      const targetId = item.entryId || `hist_${item.id}`;
      const existing = bookmarks.find(
        (b) => b.kind === 'saved' && (b.entryId === targetId || b.sublabel === item.query)
      );
      if (existing) {
        setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
        await db.bookmarks.delete(existing.id).catch(() => {});
        showToast(lang === 'ar' ? 'أُزيل من المحفوظات' : 'Removed from saved');
      } else {
        const bm: Bookmark = {
          id: `bm_s_${targetId}`,
          entryId: targetId,
          kind: 'saved',
          label: item.query,
          sublabel: item.query,
          createdAt: new Date().toISOString(),
        };
        setBookmarks((prev) => [bm, ...prev]);
        await db.bookmarks.put(bm).catch(() => {});
        void triggerLightHaptic();
        showToast(lang === 'ar' ? 'حُفظ في المحفوظات' : 'Saved', 'ok');
      }
    },
    [bookmarks, lang, showToast]
  );

  const openEntry = useCallback(
    (entry: GrammarEntry, wordId?: string) => {
      const idx = wordId ? Math.max(0, entry.words.findIndex((w) => w.id === wordId)) : 0;
      const shouldQuiz = startQuizNextRef.current;
      startQuizNextRef.current = false;
      setSelectedWordIndex(idx);
      setQuizMode(shouldQuiz);
      setQuizRevealed(false);
      setSelectedQuizRole(null);
      setMobileSheetOpen(false);
      setOverlay({ type: 'reader', entryId: entry.id });
    },
    []
  );

  const openQuranCorpusHit = useCallback(
    async (hit: QuranSearchHit) => {
      const entry = await buildQuranEntryFromCorpus(hit);
      setEphemeralEngineEntry(entry);
      openEntry(entry);
      if (hit.fuzzy) {
        showToast(
          lang === 'ar'
            ? `طوبقت بالآية الكريمة: ${hit.surahName} — الآية ${hit.ayah}`
            : `Matched Ayah: ${hit.surahName} (${hit.surah}:${hit.ayah})`,
          'ok'
        );
      }
      void recordHistory({
        entryId: entry.id,
        query: hit.text,
        normalizedQuery: hit.normalized,
        kind: 'quran',
        source: 'verified_local',
      });
    },
    [lang, openEntry, recordHistory, showToast]
  );

  const openPoetryCorpusHit = useCallback((hit: PoetrySearchHit) => {
    setOverlay({
      type: 'bridge',
      mode: 'poetry',
      query: hit.combined,
      poetryMeta: {
        poet: hit.poet,
        title: hit.title,
        meter: hit.meter,
        era: hit.era,
      },
      recognizedWords: extractRecognizedWords(hit.combined),
    });
  }, []);

  const handleAnalyze = useCallback(
    (textOverride?: string, modeOverride?: RouterModeHint) => {
      const text = (textOverride ?? query).trim();
      const mode = modeOverride ?? modeHint;
      const route = routeInput({
        text,
        modeHint: mode,
        corpusEntries,
        userEntries,
        lexiconItems,
      });

      if (route.type === 'empty') return;

      if (route.type === 'entry_hit') {
        openEntry(route.entry);
        void recordHistory({
          entryId: route.entry.id,
          query: text,
          normalizedQuery: normalizeArabic(text),
          kind: route.entry.kind,
          source: route.entry.source,
        });
        return;
      }

      if (route.type === 'single_word_hit') {
        setOverlay({ type: 'single_word', item: route.item, rawWord: text });
        void recordHistory({
          query: text,
          normalizedQuery: normalizeArabic(text),
          kind: 'single_word',
          source: route.item.source,
        });
        return;
      }

      if (route.type === 'single_word_unknown') {
        setOverlay({ type: 'single_word', item: null, rawWord: route.word });
        return;
      }

      if (route.type === 'quran_not_bundled') {
        // Search full lazy offline Quran corpus (114 surahs / 6,236 ayahs) — NEVER invoke arrabEngine
        void loadQuranIndex().then((qIdx) => {
          const hits = qIdx ? searchQuranIndex(qIdx, route.query, 1) : [];
          if (hits.length > 0) {
            void openQuranCorpusHit(hits[0]);
          } else {
            setOverlay({ type: 'bridge', mode: 'quran_not_bundled', query: route.query });
          }
        });
        return;
      }

      if (route.type === 'not_found_poetry') {
        void loadPoetryIndex().then((pIdx) => {
          const hits = pIdx ? searchPoetryIndex(pIdx, route.query, 1) : [];
          if (hits.length > 0) {
            openPoetryCorpusHit(hits[0]);
          } else {
            setOverlay({
              type: 'bridge',
              mode: 'poetry',
              query: route.query,
              recognizedWords: route.recognizedWords,
            });
          }
        });
        return;
      }

      if (route.type === 'local_engine_hit') {
        // Even in auto mode, check full offline Quran corpus first if query looks like an ayah
        if (mode === 'auto') {
          void loadQuranIndex().then((qIdx) => {
            const qHits = qIdx ? searchQuranIndex(qIdx, text, 1) : [];
            if (qHits.length > 0 && qHits[0].score >= 1.0) {
              void openQuranCorpusHit(qHits[0]);
              return;
            }
            const entry = route.outcome.entry;
            setEphemeralEngineEntry(entry);
            openEntry(entry);
            void recordHistory({
              entryId: entry.id,
              query: text,
              normalizedQuery: entry.normalizedText,
              kind: entry.kind,
              source: 'local_engine',
            });
          });
          return;
        }
        const entry = route.outcome.entry;
        setEphemeralEngineEntry(entry);
        openEntry(entry);
        void recordHistory({
          entryId: entry.id,
          query: text,
          normalizedQuery: entry.normalizedText,
          kind: entry.kind,
          source: 'local_engine',
        });
        // Optional Phase 7 on-device ONNX refinement (prose ONLY, strictly if installed & enabled)
        if (getInstalledNeuralMeta()?.enabled) {
          const surfaceWords = entry.words.map((w) => w.surface);
          void runOnDeviceNeuralParser(surfaceWords).then((preds) => {
            if (!preds) return;
            const hybrid = adjudicateHybridAnalysis(route.outcome, preds);
            if (hybrid.entry.source === 'neural_hybrid') {
              setEphemeralEngineEntry(hybrid.entry);
            }
          });
        }
        return;
      }

      // Low-confidence prose: check full offline Quran & Poetry corpora before showing Not Found
      void Promise.all([loadQuranIndex(), loadPoetryIndex()]).then(([qIdx, pIdx]) => {
        const qHits = qIdx ? searchQuranIndex(qIdx, route.query, 1) : [];
        if (qHits.length > 0) {
          void openQuranCorpusHit(qHits[0]);
          return;
        }
        const pHits = pIdx ? searchPoetryIndex(pIdx, route.query, 1) : [];
        if (pHits.length > 0) {
          openPoetryCorpusHit(pHits[0]);
          return;
        }
        setOverlay({
          type: 'bridge',
          mode: 'prose',
          query: route.query,
          recognizedWords: route.outcome.recognizedWords,
          ambiguities: route.outcome.ambiguities,
          suggestion: route.outcome.suggestion,
        });
      });
    },
    [
      corpusEntries,
      lexiconItems,
      modeHint,
      openEntry,
      openPoetryCorpusHit,
      openQuranCorpusHit,
      query,
      recordHistory,
      userEntries,
    ]
  );

  // Android ACTION_SEND text listener (window.__MIRVA_OPEN_TEXT__)
  useEffect(() => {
    return registerIncomingTextHandler((incoming) => {
      setTab('home');
      setQuery(incoming);
      handleAnalyze(incoming, 'auto');
    });
  }, [handleAnalyze]);

  // Hierarchical Back Guard (MIRVA Rule 3 & v2.0 back-stack)
  const handleHierarchicalBack = useCallback((): boolean => {
    // Priority 1: Live ref back-handler for Sixth Scientific Portal (Exam Canvas exit modal, Filter Sheet, Curriculum detail)
    if (tab === 'sixth' && sixthBackHandlerRef.current && sixthBackHandlerRef.current()) {
      return true;
    }

    const action = resolveBackStep({
      hasConfirm: Boolean(confirmAction),
      hasDownload: downloadOpen,
      hasMobileSheet: mobileSheetOpen,
      overlayType: overlay.type,
      quizMode,
      quizRevealed,
      settingsOpen,
      settingsSub,
      tab,
      hasActiveGrammarLesson: Boolean(activeGrammarLessonId),
      hasActiveLibrarySub: librarySubView.type !== 'index',
      hasActiveLexiconDetail: lexiconDetailOpen,
    });

    switch (action) {
      case 'close_confirm':
        setConfirmAction(null);
        return true;
      case 'close_download':
        setDownloadOpen(false);
        return true;
      case 'close_mobile_sheet':
        setMobileSheetOpen(false);
        return true;
      case 'unreveal_quiz':
        setQuizRevealed(false);
        setSelectedQuizRole(null);
        return true;
      case 'exit_quiz':
        setQuizMode(false);
        return true;
      case 'close_overlay':
        setOverlay({ type: 'none' });
        return true;
      case 'settings_to_root':
        setSettingsSub('root');
        return true;
      case 'close_settings':
        setSettingsOpen(false);
        setSettingsSub('root');
        return true;
      case 'close_grammar_lesson':
        setActiveGrammarLessonId(null);
        return true;
      case 'close_library_sub':
        setLibrarySubView({ type: 'index' });
        return true;
      case 'close_lexicon_detail':
        setLexiconCloseSignal((n) => n + 1);
        setLexiconDetailOpen(false);
        return true;
      case 'go_home':
        setTab('home');
        return true;
      case 'allow_exit':
        if (isNativePlatform()) {
          const now = Date.now();
          if (now - lastBackPress.current < 2000) {
            return false; // allow native exit
          }
          lastBackPress.current = now;
          showToast(lang === 'ar' ? 'اضغط رجوع مرة أخرى للخروج' : 'Press back again to exit');
          return true;
        }
        return false;
    }
  }, [
    activeGrammarLessonId,
    confirmAction,
    downloadOpen,
    lang,
    lexiconDetailOpen,
    librarySubView.type,
    mobileSheetOpen,
    overlay.type,
    quizMode,
    quizRevealed,
    settingsOpen,
    settingsSub,
    showToast,
    tab,
  ]);

  useBackGuard(handleHierarchicalBack);

  // Desktop Escape shortcut closes active modal/sheet
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleHierarchicalBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleHierarchicalBack]);

  const weakSpots = useMemo(
    () => computeQuizWeakSpots(Object.values(quizMap), allEntries),
    [allEntries, quizMap]
  );

  const handleExportPng = useCallback(
    async (entry: GrammarEntry) => {
      const res = await exportIrabCardPng(entry, resolveThemeMode(theme), lang);
      if (res.ok) {
        showToast(lang === 'ar' ? 'تم تصدير بطاقة الإعراب كصورة' : 'I’rab card exported as PNG', 'ok');
      } else {
        showToast(res.error || (lang === 'ar' ? 'تعذر تصدير الصورة' : 'PNG export failed'), 'danger');
      }
    },
    [lang, showToast, theme]
  );

  const handleCopy = useCallback(
    async (text: string) => {
      const ok = await copyToClipboard(text);
      showToast(ok ? s.common.copied : s.common.copyFailed, ok ? 'ok' : 'danger');
    },
    [s.common.copied, s.common.copyFailed, showToast]
  );

  const handleSaveBridgeEntry = useCallback(
    async (entry: GrammarEntry, previousVerse?: string) => {
      setUserEntries((prev) => [entry, ...prev.filter((p) => p.id !== entry.id)]);
      try {
        await db.userEntries.put(entry);
        if (entry.source === 'ai_byok') {
          const cacheKey = makeCacheKey(entry.vocalizedText, entry.kind, previousVerse);
          await db.apiCache.put({
            cacheKey,
            entryId: entry.id,
            provider: byok.provider,
            model: byok.model,
            createdAt: new Date().toISOString(),
          });
        }
      } catch {
        // Non-fatal
      }
      void recordHistory({
        entryId: entry.id,
        query: entry.vocalizedText,
        normalizedQuery: entry.normalizedText,
        kind: entry.kind,
        source: entry.source,
      });
      openEntry(entry);
      showToast(lang === 'ar' ? 'تم التحقق والحفظ محلياً' : 'Validated & saved locally', 'ok');
    },
    [byok.model, byok.provider, lang, openEntry, recordHistory, showToast]
  );

  const hasOptionalByokKey = Boolean(byok.enabled && byok.apiKey.trim());

  const handleAnalyzeBridgeWithByok = useCallback(
    async (text: string, mode: 'poetry' | 'prose') => {
      if (!hasOptionalByokKey) return;
      setByokLoading(true);
      try {
        const res = await analyzeWithByok(byok, { text, kind: mode });
        if (res.ok) {
          await handleSaveBridgeEntry(res.data);
        } else {
          showToast(lang === 'ar' ? res.messageAr : res.messageEn, 'danger');
        }
      } finally {
        setByokLoading(false);
      }
    },
    [byok, handleSaveBridgeEntry, hasOptionalByokKey, lang, showToast]
  );

  // Bookmarks & review queue
  const isEntrySaved = useMemo(
    () =>
      activeEntry
        ? bookmarks.some((b) => b.kind === 'saved' && b.entryId === activeEntry.id)
        : false,
    [activeEntry, bookmarks]
  );

  const reviewWordIds = useMemo(() => {
    const set = new Set<string>();
    for (const b of bookmarks) {
      if (b.kind === 'review' && b.wordId) set.add(b.wordId);
    }
    return set;
  }, [bookmarks]);

  const handleToggleSaveEntry = useCallback(async () => {
    if (!activeEntry) return;
    const existing = bookmarks.find((b) => b.kind === 'saved' && b.entryId === activeEntry.id);
    if (existing) {
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
      await db.bookmarks.delete(existing.id).catch(() => {});
      showToast(lang === 'ar' ? 'أُزيل من المحفوظات' : 'Removed from saved', 'default', {
        label: s.common.undo,
        onUndo: () => {
          setBookmarks((prev) => [existing, ...prev]);
          void db.bookmarks.put(existing).catch(() => {});
        },
      });
    } else {
      // Persist ephemeral local engine entry into userEntries when user explicitly saves it
      if (
        activeEntry.source === 'local_engine' &&
        !userEntries.some((u) => u.id === activeEntry.id)
      ) {
        setUserEntries((prev) => [activeEntry, ...prev]);
        await db.userEntries.put(activeEntry).catch(() => {});
      }
      const bm: Bookmark = {
        id: `bm_s_${activeEntry.id}`,
        entryId: activeEntry.id,
        kind: 'saved',
        label: activeEntry.title,
        sublabel: activeEntry.vocalizedText,
        createdAt: new Date().toISOString(),
      };
      setBookmarks((prev) => [bm, ...prev]);
      await db.bookmarks.put(bm).catch(() => {});
      void triggerLightHaptic();
      showToast(lang === 'ar' ? 'حُفظ في المكتبة' : 'Saved to library', 'ok');
    }
  }, [activeEntry, bookmarks, lang, s.common.undo, showToast, userEntries]);

  const handleToggleReviewWord = useCallback(
    async (wordId: string, label: string) => {
      if (!activeEntry) return;
      const existing = bookmarks.find((b) => b.kind === 'review' && b.wordId === wordId);
      if (existing) {
        setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
        await db.bookmarks.delete(existing.id).catch(() => {});
      } else {
        const bm: Bookmark = {
          id: `bm_r_${wordId}`,
          entryId: activeEntry.id,
          wordId,
          kind: 'review',
          label,
          sublabel: activeEntry.words.find((w) => w.id === wordId)?.shortTag,
          createdAt: new Date().toISOString(),
        };
        setBookmarks((prev) => [bm, ...prev]);
        await db.bookmarks.put(bm).catch(() => {});
        void triggerLightHaptic();
        showToast(lang === 'ar' ? 'أُضيفت للمراجعة' : 'Added to review list', 'ok');
      }
    },
    [activeEntry, bookmarks, lang, showToast]
  );

  const handleRemoveBookmark = useCallback(
    async (bm: Bookmark) => {
      setBookmarks((prev) => prev.filter((b) => b.id !== bm.id));
      await db.bookmarks.delete(bm.id).catch(() => {});
      showToast(lang === 'ar' ? 'تمت الإزالة' : 'Removed', 'default', {
        label: s.common.undo,
        onUndo: () => {
          setBookmarks((prev) => [bm, ...prev]);
          void db.bookmarks.put(bm).catch(() => {});
        },
      });
    },
    [lang, s.common.undo, showToast]
  );

  // Quiz handlers
  const handleQuizAnswer = useCallback(
    async (wordId: string, role: GrammarRole, isCorrect: boolean) => {
      if (!activeEntry) return;
      setSelectedQuizRole(role);
      setQuizRevealed(true);
      void triggerLightHaptic();
      const current = quizMap[activeEntry.id] || createInitialQuizStats(activeEntry.id);
      const next = recordQuizAnswer(current, wordId, isCorrect);
      setQuizMap((prev) => ({ ...prev, [activeEntry.id]: next }));
      await db.quizStats.put(next).catch(() => {});
    },
    [activeEntry, quizMap]
  );

  const handleQuizReveal = useCallback(() => {
    setQuizRevealed(true);
    void triggerLightHaptic();
  }, []);

  // Data & Corpus Pack actions
  const handleImportCorpusPack = useCallback(
    async (raw: string) => {
      const outcome = validateCorpusPackJson(raw);
      if (!outcome.ok) {
        showToast(lang === 'ar' ? outcome.messageAr : outcome.messageEn, 'danger');
        return;
      }
      const pack = outcome.data;
      const meta: CorpusPackMeta = {
        id: pack.packId,
        name: pack.name,
        kind: pack.kind,
        version: pack.version,
        entryCount: pack.entries.length,
        sourceNote: pack.sourceNote,
        importedAt: new Date().toISOString(),
      };
      try {
        await db.corpusEntries.bulkPut(pack.entries);
        await db.corpusPacks.put(meta);
        clearEngineCache();
        await reloadFromDb();
        showToast(
          lang === 'ar'
            ? `تم استيراد ${pack.entries.length} نصاً من «${pack.name}»`
            : `Imported ${pack.entries.length} entries from "${pack.name}"`,
          'ok'
        );
      } catch {
        showToast(lang === 'ar' ? 'تعذر الحفظ في IndexedDB' : 'Failed to save to IndexedDB', 'danger');
      }
    },
    [lang, reloadFromDb, showToast]
  );

  const handleDownloadSamplePack = useCallback(async () => {
    const sample = {
      schemaVersion: 1,
      packId: 'sample_quran_pack_v1',
      name: 'Sample Verified Pack Template',
      kind: 'quran',
      version: '1.0.0',
      sourceNote: 'Replace with verified Quranic parsing entries matching ARRAB schema.',
      entries: [VERIFIED_CORPUS_SEED[0]],
    };
    const res = await exportTextFile('arrab-corpus-pack-sample.json', JSON.stringify(sample, null, 2));
    if (res.ok) {
      showToast(lang === 'ar' ? 'تم تنزيل قالب الحزمة' : 'Sample pack template downloaded', 'ok');
    }
  }, [lang, showToast]);

  const handleExportBackup = useCallback(async () => {
    const payload = buildBackupPayload({
      userEntries,
      bookmarks,
      history,
      quizStats: Object.values(quizMap),
    });
    const res = await exportTextFile(
      `arrab-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(payload, null, 2)
    );
    if (res.ok) {
      showToast(lang === 'ar' ? 'تم تصدير النسخة الاحتياطية' : 'Backup exported', 'ok');
    } else {
      showToast(res.error || 'Export failed', 'danger');
    }
  }, [bookmarks, history, lang, quizMap, showToast, userEntries]);

  const handleRestoreBackup = useCallback(
    async (raw: string) => {
      const outcome = validateBackupJson(raw);
      if (!outcome.ok) {
        showToast(lang === 'ar' ? outcome.messageAr : outcome.messageEn, 'danger');
        return;
      }
      try {
        await Promise.all([
          db.userEntries.bulkPut(outcome.data.userEntries),
          db.bookmarks.bulkPut(outcome.data.bookmarks),
          db.history.bulkPut(outcome.data.history),
          db.quizStats.bulkPut(outcome.data.quizStats),
        ]);
        await reloadFromDb();
        showToast(lang === 'ar' ? 'تمت استعادة النسخة الاحتياطية' : 'Backup restored', 'ok');
      } catch {
        showToast(lang === 'ar' ? 'فشلت استعادة البيانات' : 'Restore failed', 'danger');
      }
    },
    [lang, reloadFromDb, showToast]
  );

  const baseNavItems: Array<{ id: RootTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: s.nav.home, icon: BookOpenText },
    { id: 'library', label: s.nav.library, icon: Library },
    { id: 'grammar', label: s.nav.grammar, icon: GraduationCap },
    { id: 'lexicon', label: s.nav.lexicon, icon: BookA },
  ];
  const navItems = showSixthPortal
    ? [
        ...baseNavItems,
        { id: 'sixth' as RootTab, label: lang === 'ar' ? SIXTH_TAB_LABEL : s.nav.sixth, icon: ClipboardCheck },
      ]
    : baseNavItems;

  // Redirect away from sixth tab automatically if disabled in Settings
  useEffect(() => {
    if (!showSixthPortal && tab === 'sixth') {
      setTab('home');
    }
  }, [showSixthPortal, tab]);

  const settingsSubTitles: Record<Exclude<SettingsSubPage, 'root'>, string> = {
    general: s.settings.general,
    grammar: s.settings.grammar,
    sixth: lang === 'ar' ? 'بوابة السادس العلمي' : '6th Scientific Portal',
    data: s.settings.data,
    advanced: s.settings.advanced,
    byok: s.settings.byok,
    updates: s.settings.updates,
    about: s.settings.about,
  };
  const SubBackIcon = lang === 'ar' ? ArrowLeft : ArrowRight;

  // Focused sub-page header (Title flush RIGHT + Back arrow flush LEFT, hiding root header & bottom nav)
  const focusedHeader: { title: string; onBack: () => void } | null =
    overlay.type !== 'none'
      ? null
      : settingsOpen
      ? {
          title:
            settingsSub === 'root'
              ? s.settings.title
              : settingsSubTitles[settingsSub as Exclude<SettingsSubPage, 'root'>],
          onBack: () => {
            if (settingsSub !== 'root') {
              setSettingsSub('root');
            } else {
              setSettingsOpen(false);
            }
          },
        }
      : tab === 'grammar' && activeGrammarLessonId && GRAMMAR_LESSON_MAP[activeGrammarLessonId]
      ? {
          title: GRAMMAR_LESSON_MAP[activeGrammarLessonId].title,
          onBack: () => setActiveGrammarLessonId(null),
        }
      : tab === 'library' && librarySubView.type === 'surah'
      ? {
          title: librarySubView.surah.ar,
          onBack: () => setLibrarySubView({ type: 'index' }),
        }
      : tab === 'library' && librarySubView.type === 'poem'
      ? {
          title: librarySubView.poem.title,
          onBack: () => setLibrarySubView({ type: 'index' }),
        }
      : null;

  const hideBottomNav =
    keyboardOpen ||
    mobileSheetOpen ||
    settingsOpen ||
    tab === 'sixth' ||
    Boolean(focusedHeader) ||
    overlay.type !== 'none';

  const isPinnedFlexTab =
    overlay.type === 'none' &&
    !settingsOpen &&
    (tab === 'lexicon' ||
      (tab === 'grammar' && !activeGrammarLessonId) ||
      (tab === 'library' && librarySubView.type === 'index'));

  const handleOpenGrammarLesson = useCallback((lessonId: string) => {
    setOverlay({ type: 'none' });
    setSettingsOpen(false);
    setTab('grammar');
    setActiveGrammarLessonId(lessonId);
  }, []);

  return (
    <div
      className="h-full flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
    >
      <SplashOverlay />

      {/* Single Top App Bar directly beneath system safe area */}
      {focusedHeader ? (
        <header
          className="shrink-0 z-30 border-b"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            paddingTop: 'env(safe-area-inset-top)',
          }}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 w-full px-4 sm:px-6 h-14">
            <h1 className="text-lg font-bold truncate">{focusedHeader.title}</h1>
            <button
              type="button"
              onClick={focusedHeader.onBack}
              aria-label={lang === 'ar' ? 'رجوع' : s.reader.back}
              className="flex min-w-[40px] min-h-[40px] items-center justify-center rounded-full border shrink-0 transition-opacity hover:opacity-80"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              <SubBackIcon className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>
      ) : (
        <header
          className="shrink-0 z-30 border-b"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            paddingTop: 'env(safe-area-inset-top)',
          }}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 h-14">
            {/* Zone 1 (Right in RTL): Compact #9D174D emblem + Brand wordmark */}
            <button
              type="button"
              onClick={() => {
                setTab('home');
                setSettingsOpen(false);
                setOverlay({ type: 'none' });
              }}
              className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0 flex items-center gap-2.5"
              translate="no"
            >
              <ArrabEmblem className="h-8 w-8" />
              <span style={{ color: 'var(--accent-text)' }}>{lang === 'ar' ? APP_AR : APP_EN}</span>
            </button>

            {/* Zone 2: Desktop single-line navigation links */}
            <nav
              aria-label={lang === 'ar' ? 'التنقل الرئيسي' : 'Primary Navigation'}
              className="hidden md:flex items-center gap-6 text-sm font-medium"
            >
              {navItems.map((item) => {
                const active = !settingsOpen && tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setSettingsOpen(false);
                      setOverlay({ type: 'none' });
                      if (item.id === 'library') setLibrarySubView({ type: 'index' });
                      if (item.id === 'grammar') setActiveGrammarLessonId(null);
                    }}
                    aria-current={active ? 'page' : undefined}
                    className="py-1 whitespace-nowrap shrink-0 border-b-2 transition-opacity"
                    style={{
                      color: active ? 'var(--accent-text)' : 'var(--ink-secondary)',
                      borderColor: active ? 'var(--accent-text)' : 'transparent',
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3 (Left in RTL): Web-only install icon + Settings gear icon */}
            <div className="flex items-center gap-2 shrink-0">
              {!pwa.isInstalled && (
                <button
                  type="button"
                  onClick={() => setDownloadOpen(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--brand)' }}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{s.download.buttonLabel}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setOverlay({ type: 'none' });
                  setSettingsOpen(true);
                  setSettingsSub('root');
                }}
                aria-label={
                  availableUpdate
                    ? lang === 'ar'
                      ? 'الإعدادات - يتوفر تحديث جديد'
                      : 'Settings - Update available'
                    : s.nav.settings
                }
                title={availableUpdate ? (lang === 'ar' ? 'يتوفر تحديث جديد' : 'Update available') : s.nav.settings}
                className="relative flex h-10 w-10 items-center justify-center rounded-full transition-opacity hover:opacity-80 overflow-visible"
                style={{
                  color: 'var(--ink-secondary)',
                  backgroundColor: 'transparent',
                }}
              >
                <Settings className="h-5 w-5" aria-hidden="true" />
                {availableUpdate && (
                  <span
                    className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-red-500 ring-2"
                    style={{ ['--tw-ring-color' as string]: 'var(--surface)' }}
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Subtle Dismissible In-App Update Banner (never shown in Sixth portal, Settings, or Reader/Bridge) */}
      {availableUpdate &&
        dismissedUpdateVersion !== availableUpdate.version &&
        tab !== 'sixth' &&
        !settingsOpen &&
        overlay.type === 'none' && (
          <div className="shrink-0 px-4 sm:px-6 pt-2.5 z-20">
            <div
              className="mx-auto max-w-6xl flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-xs"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--brand-soft-border)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2 w-2 rounded-full bg-red-500 shrink-0" aria-hidden="true" />
                <span className="font-semibold truncate">
                  {lang === 'ar'
                    ? `يتوفر تحديث جديد v${availableUpdate.version}`
                    : `Update available v${availableUpdate.version}`}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setOverlay({ type: 'none' });
                    setSettingsOpen(true);
                    setSettingsSub('updates');
                  }}
                  className="rounded-lg px-2.5 py-1 text-[11px] font-bold text-white"
                  style={{ backgroundColor: 'var(--brand)' }}
                >
                  {lang === 'ar' ? 'عرض' : 'View'}
                </button>
                <button
                  type="button"
                  aria-label={lang === 'ar' ? 'إغلاق التنبيه' : 'Dismiss update banner'}
                  onClick={() => dismissUpdate(availableUpdate.version)}
                  className="flex h-7 w-7 items-center justify-center rounded-full hover:opacity-80"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Main Scrollable Content Container */}
      <main
        ref={mainRef}
        className={`flex-1 min-h-0 w-full ${
          isPinnedFlexTab
            ? 'flex flex-col overflow-hidden'
            : `overflow-y-auto overflow-x-clip no-scrollbar ${
                keyboardOpen
                  ? 'pb-3'
                  : hideBottomNav
                  ? 'pb-10'
                  : 'pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:pb-10'
              }`
        }`}
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        <div
          className={`w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 ${
            isPinnedFlexTab ? 'flex-1 min-h-0 flex flex-col overflow-hidden' : ''
          }`}
        >
        {!isOnline && (
          <div
            className="mb-4 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--warn-soft)',
              color: 'var(--warn)',
            }}
            role="status"
            aria-live="polite"
          >
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{s.common.offlineBanner}</span>
          </div>
        )}

        {overlay.type === 'reader' && activeEntry ? (
          <ReaderView
            entry={activeEntry}
            lang={lang}
            cardDepth={cardDepth}
            showUnderlines={sessionUnderlines}
            showQuizHints={showQuizHints}
            isEntrySaved={isEntrySaved}
            reviewWordIds={reviewWordIds}
            selectedWordIndex={selectedWordIndex}
            mobileSheetOpen={mobileSheetOpen}
            quizMode={quizMode}
            quizStats={quizMap[activeEntry.id] || createInitialQuizStats(activeEntry.id)}
            quizRevealed={quizRevealed}
            selectedQuizRole={selectedQuizRole}
            onToggleUnderlines={() => setSessionUnderlines((v) => !v)}
            onToggleQuizMode={() => {
              setQuizMode((v) => !v);
              setQuizRevealed(false);
              setSelectedQuizRole(null);
            }}
            onSelectWord={(idx) => {
              setSelectedWordIndex(idx);
              setQuizRevealed(false);
              setSelectedQuizRole(null);
              if (window.innerWidth < 768) {
                setMobileSheetOpen(true);
              }
            }}
            onCloseMobileSheet={() => setMobileSheetOpen(false)}
            onBack={() => setOverlay({ type: 'none' })}
            onToggleSaveEntry={() => void handleToggleSaveEntry()}
            onToggleReviewWord={(wordId, label) => void handleToggleReviewWord(wordId, label)}
            onCopyText={(text) => void handleCopy(text)}
            onCopyReviewSummary={
              activeEntry.source === 'local_engine'
                ? () => void handleCopy(buildLocalReviewSummary(activeEntry))
                : undefined
            }
            onExportPng={() => void handleExportPng(activeEntry)}
            onOpenGrammarLesson={handleOpenGrammarLesson}
            onQuizAnswer={(wordId, role, ok) => void handleQuizAnswer(wordId, role, ok)}
            onQuizReveal={handleQuizReveal}
          />
        ) : overlay.type === 'single_word' ? (
          <SingleWordPanel
            item={overlay.item}
            rawWord={overlay.rawWord}
            lang={lang}
            onBack={() => setOverlay({ type: 'none' })}
            onCopy={(t) => void handleCopy(t)}
            onUseInSentence={(w) => {
              void handleCopy(buildSimpleAiQuestion(w, false));
            }}
          />
        ) : overlay.type === 'bridge' ? (
          <BridgePanel
            mode={overlay.mode}
            query={overlay.query}
            lang={lang}
            showOnlineSearch={showOnlineSearch}
            hasByokKey={hasOptionalByokKey && overlay.mode !== 'quran_not_bundled'}
            byokLoading={byokLoading}
            onAnalyzeWithByok={
              overlay.mode !== 'quran_not_bundled'
                ? () => void handleAnalyzeBridgeWithByok(overlay.query, overlay.mode === 'poetry' ? 'poetry' : 'prose')
                : undefined
            }
            poetryMeta={overlay.poetryMeta}
            recognizedWords={overlay.recognizedWords}
            ambiguities={overlay.ambiguities}
            suggestion={overlay.suggestion}
            onApplySuggestion={(suggested) => {
              setQuery(suggested);
              handleAnalyze(suggested, modeHint);
            }}
            onBack={() => setOverlay({ type: 'none' })}
            onCopy={(t) => void handleCopy(t)}
            onOpenCorpusPacks={() => {
              setOverlay({ type: 'none' });
              setSettingsOpen(true);
              setSettingsSub('data');
            }}
          />
        ) : settingsOpen ? (
          <SettingsView
            subPage={settingsSub}
            theme={theme}
            lang={lang}
            readingFont={readingFont}
            showUnderlines={showUnderlines}
            cardDepth={cardDepth}
            showQuizHints={showQuizHints}
            showOnlineSearch={showOnlineSearch}
            showSixthPortal={showSixthPortal}
            examHapticEnabled={examHapticEnabled}
            examToneEnabled={examToneEnabled}
            byok={byok}
            corpusPacks={corpusPacks}
            onChangeSubPage={setSettingsSub}
            onSetTheme={setTheme}
            onSetLang={setLang}
            onSetReadingFont={setReadingFont}
            onSetShowUnderlines={setShowUnderlines}
            onSetCardDepth={setCardDepth}
            onSetShowQuizHints={setShowQuizHints}
            onSetShowOnlineSearch={setShowOnlineSearch}
            onSetShowSixthPortal={setShowSixthPortal}
            onSetExamHapticEnabled={setExamHapticEnabled}
            onSetExamToneEnabled={setExamToneEnabled}
            onUpdateByok={updateByok}
            onRequestDeleteByokKey={() =>
              setConfirmAction({
                title: s.settings.byokDelete,
                description:
                  lang === 'ar'
                    ? 'هل تريد حذف مفتاح API المحفوظ محلياً وتعطيل الاتصال المباشر؟'
                    : 'Delete the locally stored API key and disable direct BYOK calls?',
                onConfirm: () => {
                  clearByokKey();
                  showToast(lang === 'ar' ? 'تم حذف المفتاح' : 'Key deleted');
                },
              })
            }
            onImportCorpusPack={(raw) => void handleImportCorpusPack(raw)}
            onDownloadSamplePack={() => void handleDownloadSamplePack()}
            onExportBackup={() => void handleExportBackup()}
            onRestoreBackup={(raw) => void handleRestoreBackup(raw)}
            onRequestClearHistory={() =>
              setConfirmAction({
                title: s.settings.clearHistoryBtn,
                description:
                  lang === 'ar'
                    ? 'هل تريد حذف كل عناصر سجل البحث؟'
                    : 'Delete all search history items?',
                onConfirm: async () => {
                  setHistory([]);
                  await db.history.clear().catch(() => {});
                  showToast(lang === 'ar' ? 'تم مسح السجل' : 'History cleared');
                },
              })
            }
            onRequestClearImported={() =>
              setConfirmAction({
                title: s.settings.clearCacheBtn,
                description:
                  lang === 'ar'
                    ? 'هل تريد حذف التحليلات المستوردة والمحفوظة من جسر JSON و BYOK؟'
                    : 'Delete all imported JSON Bridge and BYOK cached analyses?',
                onConfirm: async () => {
                  setUserEntries([]);
                  await Promise.all([
                    db.userEntries.clear(),
                    db.apiCache.clear(),
                  ]).catch(() => {});
                  showToast(lang === 'ar' ? 'تم مسح التحليلات المستوردة' : 'Imported entries cleared');
                },
              })
            }
            onSaveBridgeEntry={(entry, prev) => {
              setSettingsOpen(false);
              setSettingsSub('root');
              setTab('home');
              void handleSaveBridgeEntry(entry, prev);
            }}
            onCopy={(t) => void handleCopy(t)}
            onToast={(m, t) => showToast(m, t)}
          />
        ) : tab === 'home' ? (
          <HomeView
            query={query}
            modeHint={modeHint}
            lang={lang}
            corpusEntries={allEntries}
            history={history}
            bookmarks={bookmarks}
            onQueryChange={setQuery}
            onModeChange={setModeHint}
            onAnalyze={handleAnalyze}
            onOpenEntry={(entry) => {
              openEntry(entry);
              void recordHistory({
                entryId: entry.id,
                query: entry.title,
                normalizedQuery: entry.normalizedText,
                kind: entry.kind,
                source: entry.source,
              });
            }}
            onClearHistory={() => {
              setHistory([]);
              void db.history.clear().catch(() => {});
              showToast(lang === 'ar' ? 'تم مسح السجل' : 'History cleared');
            }}
            onDeleteHistoryItem={(id) => void handleDeleteHistoryItem(id)}
            onTogglePinHistory={(item) => void handleTogglePinHistory(item)}
            onRemoveBookmark={(bm) => void handleRemoveBookmark(bm)}
            onSelectHistory={(item) => {
              const found = item.entryId ? allEntries.find((e) => e.id === item.entryId) : undefined;
              if (found) {
                openEntry(found);
              } else {
                setQuery(item.query);
                handleAnalyze(item.query, 'auto');
              }
            }}
          />
        ) : tab === 'library' ? (
          <LibraryView
            entries={allEntries}
            bookmarks={bookmarks}
            weakSpots={weakSpots}
            lang={lang}
            keyboardOpen={keyboardOpen}
            subView={librarySubView}
            onChangeSubView={setLibrarySubView}
            onOpenEntry={openEntry}
            onOpenQuranHit={(hit) => void openQuranCorpusHit(hit)}
            onOpenPoetryHit={openPoetryCorpusHit}
            onRemoveBookmark={(bm) => void handleRemoveBookmark(bm)}
          />
        ) : tab === 'grammar' ? (
          <GrammarView
            lang={lang}
            activeLessonId={activeGrammarLessonId}
            keyboardOpen={keyboardOpen}
            onSelectLesson={setActiveGrammarLessonId}
            onOpenExample={(sentence, startQuiz) => {
              startQuizNextRef.current = Boolean(startQuiz);
              handleAnalyze(sentence, 'prose');
            }}
          />
        ) : tab === 'sixth' ? (
          <SixthScientificView
            onExit={() => setTab('home')}
            onCopy={(t) => void handleCopy(t)}
            onRegisterBackHandler={(fn) => {
              sixthBackHandlerRef.current = fn;
            }}
          />
        ) : (
          <LexiconView
            items={lexiconItems}
            lang={lang}
            keyboardOpen={keyboardOpen}
            showOnlineSearch={showOnlineSearch}
            onCopy={(t) => void handleCopy(t)}
            onOpenGrammarLesson={handleOpenGrammarLesson}
            onParseInHome={(w) => {
              setQuery(w);
              setTab('home');
              setOverlay({ type: 'none' });
            }}
            onDetailOpenChange={setLexiconDetailOpen}
            closeDetailSignal={lexiconCloseSignal}
          />
        )}
        </div>

        {/* Quiet desktop footer */}
        <footer
          className="hidden md:block border-t py-4 mt-10 text-xs"
          style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
        >
          <div className="mx-auto max-w-6xl px-6 flex items-center justify-between gap-4">
            <span translate="no">
              {APP_EN} · {APP_AR}
            </span>
            <span translate="no">
              {BRAND_EN} ({BRAND_AR})
            </span>
          </div>
        </footer>
      </main>

      <BottomNav
        activeTab={tab}
        lang={lang}
        hidden={hideBottomNav}
        showSixthPortal={showSixthPortal}
        onSelect={(nextTab) => {
          setTab(nextTab);
          setSettingsOpen(false);
          setOverlay({ type: 'none' });
          if (nextTab === 'library') setLibrarySubView({ type: 'index' });
          if (nextTab === 'grammar') setActiveGrammarLessonId(null);
        }}
      />

      <DownloadModal
        open={downloadOpen}
        lang={lang}
        isInstallable={pwa.isInstallable}
        isInstalled={pwa.isInstalled}
        onInstallPwa={() => {
          void pwa.install();
        }}
        onClose={() => setDownloadOpen(false)}
      />

      <ConfirmModal
        open={!!confirmAction}
        title={confirmAction?.title || ''}
        description={confirmAction?.description || ''}
        confirmLabel={s.common.confirm}
        cancelLabel={s.common.cancel}
        onConfirm={() => {
          if (confirmAction) {
            void confirmAction.onConfirm();
            setConfirmAction(null);
          }
        }}
        onCancel={() => setConfirmAction(null)}
      />

      <ToastBar toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
