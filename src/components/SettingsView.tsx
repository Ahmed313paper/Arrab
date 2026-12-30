import React, { useRef, useState } from 'react';
import {
  Palette,
  SlidersHorizontal,
  Database,
  KeyRound,
  RefreshCw,
  Info,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Download,
  Upload,
  Trash2,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  ClipboardCheck,
  Volume2,
  RotateCcw,
} from 'lucide-react';
import { triggerExamNavFeedback } from '../lib/sixthFeedback';
import type {
  ByokConfig,
  CardDepth,
  CorpusPackMeta,
  GrammarEntry,
  LangMode,
  ReadingFont,
  SettingsSubPage,
  ThemeMode,
} from '../types/arrab';
import {
  APP_AR,
  APP_EN,
  APP_VERSION,
  ANDROID_PACKAGE_ID,
  BRAND_AR,
  BRAND_ASSETS,
  BRAND_EN,
  BUILD_SHA,
  ECOSYSTEM_URL,
} from '../lib/constants';
import { useStrings } from '../lib/i18n';
import { testByokConnection } from '../lib/byokClient';
import { checkForUpdates, type UpdateCheckResult } from '../lib/updateCheck';
import { usePrefsStore } from '../store/useAppStore';
import {
  deleteInstalledNeuralPack,
  getInstalledNeuralMeta,
  installNeuralPackFromLocalFiles,
  installNeuralPackFromManifestUrl,
  setNeuralPackEnabled,
  type DownloadProgress,
  type InstalledNeuralPackMeta,
} from '../lib/neural/modelStore';
import { resetOnnxSession } from '../lib/neural/onnxRunner';
import { AdvancedJsonBridge } from './AdvancedJsonBridge';

interface SettingsViewProps {
  subPage: SettingsSubPage;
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
  byok: ByokConfig;
  corpusPacks: CorpusPackMeta[];
  onChangeSubPage: (sub: SettingsSubPage) => void;
  onSetTheme: (theme: ThemeMode) => void;
  onSetLang: (lang: LangMode) => void;
  onSetReadingFont: (font: ReadingFont) => void;
  onSetShowUnderlines: (show: boolean) => void;
  onSetCardDepth: (depth: CardDepth) => void;
  onSetShowQuizHints: (show: boolean) => void;
  onSetShowOnlineSearch: (show: boolean) => void;
  onSetShowSixthPortal: (show: boolean) => void;
  onSetExamHapticEnabled: (enabled: boolean) => void;
  onSetExamToneEnabled: (enabled: boolean) => void;
  onUpdateByok: (patch: Partial<ByokConfig>) => void;
  onRequestDeleteByokKey: () => void;
  onImportCorpusPack: (rawJson: string) => void;
  onDownloadSamplePack: () => void;
  onExportBackup: () => void;
  onRestoreBackup: (rawJson: string) => void;
  onRequestClearHistory: () => void;
  onRequestClearImported: () => void;
  onSaveBridgeEntry: (entry: GrammarEntry, previousVerse?: string) => void;
  onCopy: (text: string) => void;
  onToast: (msg: string, tone?: 'default' | 'ok' | 'danger') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  subPage,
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
  byok,
  corpusPacks,
  onChangeSubPage,
  onSetTheme,
  onSetLang,
  onSetReadingFont,
  onSetShowUnderlines,
  onSetCardDepth,
  onSetShowQuizHints,
  onSetShowOnlineSearch,
  onSetShowSixthPortal,
  onSetExamHapticEnabled,
  onSetExamToneEnabled,
  onUpdateByok,
  onRequestDeleteByokKey,
  onImportCorpusPack,
  onDownloadSamplePack,
  onExportBackup,
  onRestoreBackup,
  onRequestClearHistory,
  onRequestClearImported,
  onSaveBridgeEntry,
  onCopy,
  onToast,
}) => {
  const s = useStrings(lang);
  const packInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [showKey, setShowKey] = useState(false);
  const [testingByok, setTestingByok] = useState(false);
  const [byokStatus, setByokStatus] = useState<{
    ok: boolean;
    message: string;
    detail?: string;
  } | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [packUrl, setPackUrl] = useState('');
  const [fetchingPackUrl, setFetchingPackUrl] = useState(false);
  const [neuralMeta, setNeuralMeta] = useState<InstalledNeuralPackMeta | null>(() =>
    getInstalledNeuralMeta()
  );
  const [neuralManifestUrl, setNeuralManifestUrl] = useState('');
  const [neuralProgress, setNeuralProgress] = useState<DownloadProgress | null>(null);
  const neuralAbortRef = useRef<AbortController | null>(null);
  const neuralLocalFilesRef = useRef<HTMLInputElement>(null);

  const handleInstallNeuralFromUrl = async () => {
    const url = neuralManifestUrl.trim();
    if (!url.startsWith('https://')) {
      onToast(
        lang === 'ar' ? 'يرجى إدخال رابط HTTPS صالح لملف manifest.json.' : 'Enter a valid HTTPS manifest URL.',
        'danger'
      );
      return;
    }
    const ac = new AbortController();
    neuralAbortRef.current = ac;
    setNeuralProgress({ stage: 'manifest', percent: 2 });
    try {
      const meta = await installNeuralPackFromManifestUrl(url, {
        signal: ac.signal,
        onProgress: setNeuralProgress,
      });
      resetOnnxSession();
      setNeuralMeta(meta);
      setNeuralManifestUrl('');
      onToast(lang === 'ar' ? 'تم تثبيت النموذج المحلي والتحقق من SHA-256.' : 'Neural pack installed & verified.', 'ok');
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        onToast(err instanceof Error ? err.message : String(err), 'danger');
      }
    } finally {
      neuralAbortRef.current = null;
      setNeuralProgress(null);
    }
  };

  const handleInstallNeuralLocalFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const manifestFile = files.find((f) => f.name.endsWith('.json'));
    const onnxFile = files.find((f) => f.name.endsWith('.onnx'));
    const vocabFile = files.find((f) => f.name.endsWith('.txt'));
    if (!manifestFile || !onnxFile || !vocabFile) {
      onToast(
        lang === 'ar'
          ? 'اختر الملفات الثلاثة معاً: manifest.json و model.onnx و vocab.txt.'
          : 'Select all 3 files: manifest.json, model.onnx, and vocab.txt.',
        'danger'
      );
      return;
    }
    try {
      const [manifestJson, modelBuffer, vocabText] = await Promise.all([
        manifestFile.text(),
        onnxFile.arrayBuffer(),
        vocabFile.text(),
      ]);
      const meta = await installNeuralPackFromLocalFiles({
        manifestJson,
        modelBuffer,
        vocabText,
      });
      resetOnnxSession();
      setNeuralMeta(meta);
      onToast(lang === 'ar' ? 'تم استيراد النموذج المحلي بنجاح.' : 'Local neural pack imported.', 'ok');
    } catch (err) {
      onToast(err instanceof Error ? err.message : String(err), 'danger');
    }
  };

  const handleDeleteNeuralPack = async () => {
    await deleteInstalledNeuralPack();
    resetOnnxSession();
    setNeuralMeta(null);
    onToast(lang === 'ar' ? 'تم حذف النموذج المحلي وتحرير المساحة.' : 'Neural pack removed.');
  };

  const handleImportPackFromUrl = async () => {
    const trimmed = packUrl.trim();
    if (!trimmed.startsWith('https://')) {
      onToast(
        lang === 'ar' ? 'يرجى إدخال رابط HTTPS صالح.' : 'Please enter a valid HTTPS URL.',
        'danger'
      );
      return;
    }
    setFetchingPackUrl(true);
    try {
      const res = await fetch(trimmed);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      onImportCorpusPack(text);
      setPackUrl('');
    } catch (err) {
      onToast(
        lang === 'ar'
          ? `تعذر تحميل الحزمة من الرابط: ${err instanceof Error ? err.message : String(err)}`
          : `Failed to fetch pack: ${err instanceof Error ? err.message : String(err)}`,
        'danger'
      );
    } finally {
      setFetchingPackUrl(false);
    }
  };

  const ChevronIcon = lang === 'ar' ? ChevronLeft : ChevronRight;

  const handleFileRead = (
    file: File | undefined,
    callback: (content: string) => void
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        callback(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleTestByok = async () => {
    setTestingByok(true);
    setByokStatus(null);
    try {
      const outcome = await testByokConnection(byok);
      if (outcome.ok) {
        setByokStatus({
          ok: true,
          message: lang === 'ar' ? 'الاتصال ناجح ومُستعد للعمل.' : 'Connection succeeded.',
          detail: outcome.data,
        });
      } else {
        setByokStatus({
          ok: false,
          message: lang === 'ar' ? outcome.messageAr : outcome.messageEn,
          detail: `${outcome.code}: ${outcome.diagnostic}`,
        });
      }
    } finally {
      setTestingByok(false);
    }
  };

  const availableUpdate = usePrefsStore((st) => st.availableUpdate);
  const autoCheckUpdates = usePrefsStore((st) => st.autoCheckUpdates);
  const lastUpdateCheckAt = usePrefsStore((st) => st.lastUpdateCheckAt);
  const setAvailableUpdate = usePrefsStore((st) => st.setAvailableUpdate);
  const setAutoCheckUpdates = usePrefsStore((st) => st.setAutoCheckUpdates);
  const setLastUpdateCheckAt = usePrefsStore((st) => st.setLastUpdateCheckAt);

  const handleCheckUpdates = async () => {
    setCheckingUpdates(true);
    try {
      const res = await checkForUpdates(true);
      setUpdateInfo(res);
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
        onToast(
          lang === 'ar' ? `يتوفر تحديث جديد: v${res.latestVersion}` : `Update available: v${res.latestVersion}`,
          'ok'
        );
      } else if (!res.error) {
        setAvailableUpdate(null);
        onToast(lang === 'ar' ? 'التطبيق محدّث على آخر إصدار.' : 'You are up to date.', 'ok');
      } else {
        onToast(lang === 'ar' ? 'تعذّر الاتصال بخادم التحديثات.' : 'Could not reach update server.', 'danger');
      }
    } finally {
      setCheckingUpdates(false);
    }
  };

  const formatLastCheck = (ts: number | null): string => {
    if (!ts) return lang === 'ar' ? 'لم يُفحص بعد' : 'Not checked yet';
    const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
    if (diffMin < 1) return lang === 'ar' ? 'منذ لحظات' : 'just now';
    if (diffMin < 60) return lang === 'ar' ? `منذ ${diffMin} دقيقة` : `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    return lang === 'ar' ? `منذ ${diffHr} ساعة` : `${diffHr}h ago`;
  };

  // Root Settings Hub (MIRVA Rule 4)
  if (subPage === 'root') {
    const cards: Array<{
      id: SettingsSubPage;
      title: string;
      desc: string;
      icon: React.ComponentType<{ className?: string }>;
    }> = [
      { id: 'general', title: s.settings.general, desc: s.settings.generalDesc, icon: Palette },
      { id: 'grammar', title: s.settings.grammar, desc: s.settings.grammarDesc, icon: SlidersHorizontal },
      {
        id: 'sixth',
        title: lang === 'ar' ? 'بوابة السادس العلمي' : '6th Scientific Portal',
        desc: lang === 'ar' ? 'إظهار البوابة، الاهتزاز، ونغمة التنقل' : 'Portal visibility, haptic & tick tone',
        icon: ClipboardCheck,
      },
      { id: 'data', title: s.settings.data, desc: s.settings.dataDesc, icon: Database },
      { id: 'advanced', title: s.settings.advanced, desc: s.settings.advancedDesc, icon: KeyRound },
      {
        id: 'updates',
        title: s.settings.updates,
        desc: availableUpdate
          ? lang === 'ar'
            ? `يتوفر تحديث جديد: v${availableUpdate.version}`
            : `Update available: v${availableUpdate.version}`
          : s.settings.updatesDesc,
        icon: RefreshCw,
      },
      { id: 'about', title: s.settings.about, desc: s.settings.aboutDesc, icon: Info },
    ];

    return (
      <div className="max-w-2xl mx-auto space-y-5">
        {/* #9D174D Header Card with #FFFFFF text/icon */}
        <div
          className="rounded-2xl p-5 flex items-center justify-between gap-4"
          style={{ backgroundColor: '#9D174D', color: '#FFFFFF' }}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src={BRAND_ASSETS.arrabIcon}
              alt={`${APP_AR} / ${APP_EN}`}
              width={52}
              height={52}
              className="h-13 w-13 rounded-xl object-cover shrink-0 border border-white/25"
            />
            <div className="min-w-0">
              <div className="text-xl font-bold leading-tight truncate" translate="no">
                {APP_AR} / {APP_EN}
              </div>
              <div className="mt-0.5 text-xs text-white/85 tabular-nums font-mono-ltr" translate="no">
                v{APP_VERSION} · {ANDROID_PACKAGE_ID}
              </div>
            </div>
          </div>
        </div>

        {/* Navigation cards */}
        <div className="space-y-2.5">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onChangeSubPage(card.id)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-start transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: 'var(--brand-soft)',
                      color: 'var(--accent-text)',
                    }}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold flex items-center gap-2">
                      <span className="truncate">{card.title}</span>
                      {card.id === 'updates' && availableUpdate && (
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full bg-red-500 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div
                      className="mt-0.5 text-xs truncate"
                      style={{
                        color:
                          card.id === 'updates' && availableUpdate
                            ? 'var(--accent-text)'
                            : 'var(--ink-secondary)',
                      }}
                    >
                      {card.desc}
                    </div>
                  </div>
                </div>
                <ChevronIcon className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} aria-hidden="true" />
              </button>
            );
          })}
        </div>

        {/* Footer About Card with Build Stamp & MIRVA / ميرفا brand mark */}
        <div
          className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="space-y-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
            <p className="leading-relaxed">{s.settings.aboutSummary}</p>
            <div className="font-mono-ltr" translate="no">
              Build: {BUILD_SHA}
            </div>
          </div>
          <a
            href={ECOSYSTEM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 shrink-0 rounded-lg border px-3 py-2 text-xs font-bold"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg)',
              color: 'var(--accent-text)',
            }}
            translate="no"
          >
            <span>{BRAND_EN} / {BRAND_AR}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* GENERAL */}
      {subPage === 'general' && (
        <div
          className="rounded-xl border p-5 space-y-6"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="space-y-2">
            <div className="text-sm font-bold">{s.settings.language}</div>
            <div className="grid grid-cols-2 gap-2">
              {([
                ['ar', 'العربية (RTL)'],
                ['en', 'English (LTR)'],
              ] as const).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={lang === code}
                  onClick={() => onSetLang(code)}
                  className="min-h-[44px] rounded-lg border px-4 py-2 text-sm font-semibold"
                  style={{
                    borderColor: lang === code ? 'var(--brand)' : 'var(--border)',
                    backgroundColor: lang === code ? 'var(--brand)' : 'var(--bg)',
                    color: lang === code ? '#FFFFFF' : 'var(--ink)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t pt-5" style={{ borderColor: 'var(--border)' }}>
            <div className="text-sm font-bold">{s.settings.theme}</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {([
                ['system', s.settings.themeSystem],
                ['light', s.settings.themeLight],
                ['dark', s.settings.themeDark],
                ['oled', s.settings.themeOled],
              ] as const).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={theme === mode}
                  onClick={() => onSetTheme(mode)}
                  className="min-h-[44px] rounded-lg border px-3 py-2 text-xs sm:text-sm font-semibold"
                  style={{
                    borderColor: theme === mode ? 'var(--brand)' : 'var(--border)',
                    backgroundColor: theme === mode ? 'var(--brand)' : 'var(--bg)',
                    color: theme === mode ? '#FFFFFF' : 'var(--ink)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t pt-5" style={{ borderColor: 'var(--border)' }}>
            <label htmlFor="reading-font-select" className="block text-sm font-bold">
              {s.settings.readingFont}
            </label>
            <select
              id="reading-font-select"
              value={readingFont}
              onChange={(e) => onSetReadingFont(e.target.value as ReadingFont)}
              className="w-full min-h-[44px] rounded-lg border px-3 py-2 text-sm"
            >
              <option value="amiri">{s.settings.fontAmiri}</option>
              <option value="naskh">{s.settings.fontNaskh}</option>
              <option value="sans">{s.settings.fontSans}</option>
            </select>
            <div
              className="mt-2 rounded-lg border p-4 text-center font-reading text-2xl"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </div>
          </div>

          <div className="border-t pt-5" style={{ borderColor: 'var(--border)' }}>
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div className="space-y-0.5">
                <div className="text-sm font-bold">{s.settings.showOnlineSearch}</div>
                <div className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  {s.settings.showOnlineSearchHint}
                </div>
              </div>
              <input
                type="checkbox"
                checked={showOnlineSearch}
                onChange={(e) => onSetShowOnlineSearch(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[#9D174D]"
              />
            </label>
          </div>
        </div>
      )}

      {/* GRAMMAR & DISPLAY */}
      {subPage === 'grammar' && (
        <div
          className="rounded-xl border p-5 space-y-5"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="text-sm font-semibold">{s.settings.showUnderlines}</span>
            <input
              type="checkbox"
              checked={showUnderlines}
              onChange={(e) => onSetShowUnderlines(e.target.checked)}
              className="h-5 w-5 accent-[#9D174D]"
            />
          </label>

          <div className="border-t pt-5 space-y-2" style={{ borderColor: 'var(--border)' }}>
            <div className="text-sm font-semibold">{s.settings.cardDepth}</div>
            <div className="grid grid-cols-2 gap-2">
              {([
                ['concise', s.settings.depthConcise],
                ['full', s.settings.depthFull],
              ] as const).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={cardDepth === val}
                  onClick={() => onSetCardDepth(val as CardDepth)}
                  className="min-h-[42px] rounded-lg border px-3 py-2 text-sm font-semibold"
                  style={{
                    borderColor: cardDepth === val ? 'var(--brand)' : 'var(--border)',
                    backgroundColor: cardDepth === val ? 'var(--brand)' : 'var(--bg)',
                    color: cardDepth === val ? '#FFFFFF' : 'var(--ink)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 border-t pt-5 cursor-pointer" style={{ borderColor: 'var(--border)' }}>
            <span className="text-sm font-semibold">{s.settings.showQuizHints}</span>
            <input
              type="checkbox"
              checked={showQuizHints}
              onChange={(e) => onSetShowQuizHints(e.target.checked)}
              className="h-5 w-5 accent-[#9D174D]"
            />
          </label>
        </div>
      )}

      {/* SIXTH SCIENTIFIC PORTAL SETTINGS */}
      {subPage === 'sixth' && (
        <div
          className="rounded-xl border p-5 space-y-5"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {/* Toggle: Show Sixth Portal */}
          <label className="flex items-start justify-between gap-4 cursor-pointer">
            <div className="space-y-1 min-w-0">
              <div className="text-sm font-semibold">
                {lang === 'ar' ? 'إظهار بوابة السادس العلمي' : 'Show 6th Scientific Portal'}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {lang === 'ar'
                  ? 'أغلق هذا الخيار لإخفاء التبويب الخامس والتركيز على النحو والإعراب العام فقط. تبقى بياناتك وسجل أخطائك محفوظة.'
                  : 'Turn off to hide the 5th tab and focus on general Arabic grammar. Your saved progress and mistakes are preserved.'}
              </p>
            </div>
            <span className="relative inline-flex shrink-0 items-center mt-0.5">
              <input
                type="checkbox"
                checked={showSixthPortal}
                onChange={(e) => onSetShowSixthPortal(e.target.checked)}
                className="sr-only peer"
              />
              <span
                className="w-11 h-6 rounded-full transition-colors duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-[#9D174D]/50"
                style={{ backgroundColor: showSixthPortal ? 'var(--brand)' : 'var(--border)' }}
              />
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
                  showSixthPortal
                    ? lang === 'ar'
                      ? 'right-0.5 -translate-x-5'
                      : 'left-0.5 translate-x-5'
                    : lang === 'ar'
                    ? 'right-0.5 translate-x-0'
                    : 'left-0.5 translate-x-0'
                }`}
              />
            </span>
          </label>

          {/* Toggle: Light Haptic */}
          <label className="flex items-start justify-between gap-4 border-t pt-5 cursor-pointer" style={{ borderColor: 'var(--border)' }}>
            <div className="space-y-1 min-w-0">
              <div className="text-sm font-semibold">
                {lang === 'ar' ? 'الاهتزاز الخفيف عند التنقل' : 'Light haptic on navigation'}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {lang === 'ar'
                  ? 'نقرة اهتزاز واحدة خفيفة عند الانتقال لسؤال آخر في الامتحان.'
                  : 'Single light haptic tap when moving to another exam question.'}
              </p>
            </div>
            <input
              type="checkbox"
              checked={examHapticEnabled}
              onChange={(e) => onSetExamHapticEnabled(e.target.checked)}
              className="h-5 w-5 mt-0.5 accent-[#9D174D] shrink-0"
            />
          </label>

          {/* Toggle: Soft Tick Tone */}
          <label className="flex items-start justify-between gap-4 border-t pt-5 cursor-pointer" style={{ borderColor: 'var(--border)' }}>
            <div className="space-y-1 min-w-0">
              <div className="text-sm font-semibold">
                {lang === 'ar' ? 'صوت النقرة الخفيفة (تون)' : 'Soft tick tone'}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {lang === 'ar'
                  ? 'نغمة نقر ناعمة واحدة عند الانتقال لسؤال آخر في الامتحان.'
                  : 'Soft synthesized click tone when moving to another exam question.'}
              </p>
            </div>
            <input
              type="checkbox"
              checked={examToneEnabled}
              onChange={(e) => onSetExamToneEnabled(e.target.checked)}
              className="h-5 w-5 mt-0.5 accent-[#9D174D] shrink-0"
            />
          </label>

          {/* Test + Reset Hint Buttons */}
          <div className="border-t pt-5 space-y-2.5" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              onClick={() => {
                triggerExamNavFeedback({ haptic: examHapticEnabled, tone: examToneEnabled });
                onToast(
                  examHapticEnabled || examToneEnabled
                    ? lang === 'ar'
                      ? 'تم تشغيل تجربة النقرة والصوت.'
                      : 'Played haptic/tone test.'
                    : lang === 'ar'
                    ? 'الاهتزاز والصوت مُغلقان حالياً.'
                    : 'Both haptic and tone are disabled.'
                );
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--brand)' }}
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'تجربة النقرة والصوت' : 'Test haptic & tone'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.removeItem('arrab_exam_scroll_hint_seen');
                } catch {
                  // ignore
                }
                onToast(
                  lang === 'ar'
                    ? 'سيظهر تلميح السحب مجدداً عند فتح الامتحان القادم.'
                    : 'Swipe hint will show again on next exam.',
                  'ok'
                );
              }}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-85"
              style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'ar' ? 'إعادة إظهار تلميح السحب في الامتحان' : 'Reset exam swipe hint'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* DATA & CORPUS PACKS */}
      {subPage === 'data' && (
        <div className="space-y-4">
          <div
            className="rounded-xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <input
              ref={packInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                handleFileRead(e.target.files?.[0], onImportCorpusPack);
                e.target.value = '';
              }}
            />
            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                handleFileRead(e.target.files?.[0], onRestoreBackup);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => packInputRef.current?.click()}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white"
              style={{ backgroundColor: 'var(--brand)' }}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{s.settings.importPack}</span>
            </button>

            <button
              type="button"
              onClick={onDownloadSamplePack}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{s.settings.downloadSamplePack}</span>
            </button>

            {/* Zero-key static HTTPS pack updater */}
            <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
              <label htmlFor="static-pack-url" className="block text-xs font-bold">
                {lang === 'ar'
                  ? 'إضافة / تحديث حزمة من رابط مباشر (بدون مفتاح API)'
                  : 'Add / Update Static Pack via HTTPS URL (No API Key)'}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="static-pack-url"
                  type="url"
                  dir="ltr"
                  spellCheck={false}
                  autoComplete="off"
                  value={packUrl}
                  onChange={(e) => setPackUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 min-w-0 min-h-[42px] rounded-lg border px-3 py-2 text-xs font-mono-ltr"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--bg)',
                    color: 'var(--ink)',
                  }}
                />
                <button
                  type="button"
                  disabled={fetchingPackUrl || !packUrl.trim()}
                  onClick={() => void handleImportPackFromUrl()}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 whitespace-nowrap"
                  style={{ backgroundColor: 'var(--brand)' }}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {fetchingPackUrl
                      ? lang === 'ar'
                        ? 'جارٍ التحميل…'
                        : 'Downloading…'
                      : lang === 'ar'
                      ? 'تحميل واستيراد'
                      : 'Fetch & Import'}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
              <button
                type="button"
                onClick={onExportBackup}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{s.settings.exportBackup}</span>
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{s.settings.restoreBackup}</span>
              </button>
            </div>
          </div>

          <div
            className="rounded-xl border p-5 space-y-2.5"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <h2 className="text-sm font-bold">{s.settings.installedPacks}</h2>
            {corpusPacks.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                {s.settings.noPacks}
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {corpusPacks.map((pack) => (
                  <div key={pack.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold">{pack.name}</span>
                    <span className="tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                      v{pack.version} · {pack.entryCount}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Optional On-Device Neural Parser Pack Manager (ONNX · Offline · Zero API Key) */}
          <div
            className="rounded-xl border p-5 space-y-3.5"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold">
                {lang === 'ar'
                  ? 'المحلّل الذكي المحلي (أوفلاين · ONNX)'
                  : 'On-Device Neural Parser (Offline · ONNX)'}
              </h2>
              <span
                className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                style={{
                  backgroundColor: neuralMeta ? 'var(--ok-soft)' : 'var(--surface-subtle)',
                  color: neuralMeta ? 'var(--ok)' : 'var(--ink-secondary)',
                }}
              >
                {neuralMeta
                  ? lang === 'ar'
                    ? 'مثبّت وجاهز'
                    : 'Installed & Ready'
                  : lang === 'ar'
                  ? 'غير مثبّت (يعمل بالمحرّك القواعدي)'
                  : 'Not installed (Rule Engine active)'}
              </span>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              {lang === 'ar'
                ? 'يعمل النموذج على الهاتف دون إنترنت ودون أي مفتاح API؛ قد لا يتوفّر رابط نموذج رسمي مدمج بعد حتى يتم نشر الحزمة المدرَّبة.'
                : 'Runs completely offline on-device with zero API keys. No bundled default model URL is shipped until a trained pack is hosted.'}
            </p>

            {neuralMeta && (
              <div
                className="rounded-lg border p-3 space-y-2 text-xs"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
              >
                <div className="font-mono-ltr font-semibold" translate="no">
                  {neuralMeta.manifest.displayName} · v{neuralMeta.manifest.version} ·{' '}
                  {(neuralMeta.manifest.sizeBytes / (1024 * 1024)).toFixed(1)} MB
                </div>
                <div className="font-mono-ltr text-[11px]" style={{ color: 'var(--ink-secondary)' }} translate="no">
                  License: {neuralMeta.manifest.license}
                </div>
                <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
                  <span className="font-semibold">
                    {lang === 'ar' ? 'تفعيل التحليل الهجين بالنموذج المحلي' : 'Enable hybrid on-device parsing'}
                  </span>
                  <input
                    type="checkbox"
                    checked={neuralMeta.enabled}
                    onChange={(e) => {
                      const updated = setNeuralPackEnabled(e.target.checked);
                      resetOnnxSession();
                      setNeuralMeta(updated);
                    }}
                    className="h-5 w-5 accent-[#9D174D]"
                  />
                </label>
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="neural-manifest-url" className="block text-xs font-semibold">
                {lang === 'ar' ? 'تثبيت حزمة من رابط HTTPS (manifest.json)' : 'Install pack from HTTPS manifest URL'}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="neural-manifest-url"
                  type="url"
                  dir="ltr"
                  spellCheck={false}
                  autoComplete="off"
                  value={neuralManifestUrl}
                  onChange={(e) => setNeuralManifestUrl(e.target.value)}
                  placeholder="https://.../manifest.json"
                  className="flex-1 min-w-0 min-h-[42px] rounded-lg border px-3 py-2 text-xs font-mono-ltr"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--bg)',
                    color: 'var(--ink)',
                  }}
                />
                {neuralProgress ? (
                  <button
                    type="button"
                    onClick={() => neuralAbortRef.current?.abort()}
                    className="inline-flex min-h-[42px] items-center justify-center rounded-lg border px-4 py-2 text-xs font-semibold"
                    style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
                  >
                    {lang === 'ar' ? `إلغاء (${neuralProgress.percent}%)` : `Cancel (${neuralProgress.percent}%)`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!neuralManifestUrl.trim()}
                    onClick={() => void handleInstallNeuralFromUrl()}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand)' }}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'ar' ? 'تثبيت الحزمة' : 'Install Pack'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                ref={neuralLocalFilesRef}
                type="file"
                multiple
                accept=".json,.onnx,.txt"
                className="hidden"
                onChange={(e) => {
                  void handleInstallNeuralLocalFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => neuralLocalFilesRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'استيراد ملفات حزمة محلية' : 'Import Local Pack Files'}</span>
              </button>

              {neuralMeta && (
                <button
                  type="button"
                  onClick={() => void handleDeleteNeuralPack()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold"
                  style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'حذف النموذج' : 'Delete Model'}</span>
                </button>
              )}
            </div>
          </div>

          <div
            className="rounded-xl border p-5 flex flex-wrap gap-2.5"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={onRequestClearHistory}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold"
              style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>{s.settings.clearHistoryBtn}</span>
            </button>
            <button
              type="button"
              onClick={onRequestClearImported}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold"
              style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>{s.settings.clearCacheBtn}</span>
            </button>
          </div>
        </div>
      )}

      {/* ADVANCED TOOLS: JSON Bridge + BYOK API (NO <form>, HTTP headers only, allow paste) */}
      {(subPage === 'advanced' || subPage === 'byok') && (
        <div className="space-y-4">
          {subPage === 'advanced' && (
            <AdvancedJsonBridge
              lang={lang}
              byok={byok}
              onSaveEntry={onSaveBridgeEntry}
              onCopy={onCopy}
            />
          )}

          <div
            className="rounded-xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <h2 className="text-sm font-bold">
              {lang === 'ar'
                ? 'مساعد ذكي اختياري (غير مطلوب للبحث أو الإعراب المحلي)'
                : 'Optional Smart Assistant (Not Required for Search or Local Parsing)'}
            </h2>
            <p
            className="rounded-lg border p-3 text-xs leading-relaxed"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg)',
              color: 'var(--ink-secondary)',
            }}
          >
            {s.settings.byokPrivacy}
          </p>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="text-sm font-semibold">{s.settings.byokToggle}</span>
            <input
              type="checkbox"
              checked={byok.enabled}
              onChange={(e) => onUpdateByok({ enabled: e.target.checked })}
              className="h-5 w-5 accent-[#9D174D]"
            />
          </label>

          <div className="space-y-1.5">
            <label htmlFor="byok-provider" className="block text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              {s.settings.byokProvider}
            </label>
            <select
              id="byok-provider"
              value={byok.provider}
              onChange={(e) => {
                const provider = e.target.value as ByokConfig['provider'];
                onUpdateByok({
                  provider,
                  model: provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini',
                });
              }}
              className="w-full min-h-[44px] rounded-lg border px-3 py-2 text-sm"
            >
              <option value="gemini">Gemini REST (x-goog-api-key)</option>
              <option value="openai_compatible">OpenAI-Compatible (Bearer)</option>
            </select>
          </div>

          {byok.provider === 'openai_compatible' && (
            <div className="space-y-1.5">
              <label htmlFor="byok-baseurl" className="block text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                {s.settings.byokBaseUrl}
              </label>
              <input
                id="byok-baseurl"
                type="url"
                dir="ltr"
                spellCheck={false}
                autoComplete="off"
                value={byok.baseUrl}
                onChange={(e) => onUpdateByok({ baseUrl: e.target.value })}
                className="w-full min-h-[44px] rounded-lg border px-3 py-2 text-sm font-mono-ltr"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="byok-model" className="block text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              {s.settings.byokModel}
            </label>
            <input
              id="byok-model"
              type="text"
              dir="ltr"
              spellCheck={false}
              autoComplete="off"
              value={byok.model}
              onChange={(e) => onUpdateByok({ model: e.target.value })}
              className="w-full min-h-[44px] rounded-lg border px-3 py-2 text-sm font-mono-ltr"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="byok-apikey" className="block text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              {s.settings.byokKey}
            </label>
            <div className="flex items-center gap-2">
              <input
                id="byok-apikey"
                type={showKey ? 'text' : 'password'}
                dir="ltr"
                spellCheck={false}
                autoComplete="off"
                value={byok.apiKey}
                onChange={(e) => onUpdateByok({ apiKey: e.target.value })}
                placeholder="Paste your key here"
                className="flex-1 min-w-0 min-h-[44px] rounded-lg border px-3 py-2 text-sm font-mono-ltr"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
              />
              <button
                type="button"
                aria-label={showKey ? 'Hide key' : 'Show key'}
                onClick={() => setShowKey((v) => !v)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)', color: 'var(--ink-secondary)' }}
              >
                {showKey ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {byokStatus && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg border p-3 text-xs space-y-1"
              style={{
                borderColor: byokStatus.ok ? 'var(--ok)' : 'var(--danger)',
                backgroundColor: byokStatus.ok ? 'var(--ok-soft)' : 'var(--danger-soft)',
                color: byokStatus.ok ? 'var(--ok)' : 'var(--danger)',
              }}
            >
              <div className="flex items-center gap-1.5 font-bold">
                {byokStatus.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{byokStatus.message}</span>
              </div>
              {byokStatus.detail && (
                <div className="font-mono-ltr text-[11px] break-all selectable-text" style={{ color: 'var(--ink)' }}>
                  {byokStatus.detail}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={testingByok}
              onClick={handleTestByok}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg)' }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${testingByok ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{s.settings.byokTest}</span>
            </button>

            <button
              type="button"
              onClick={() => onToast(lang === 'ar' ? 'تم حفظ الإعدادات محلياً.' : 'BYOK settings saved locally.', 'ok')}
              className="inline-flex min-h-[42px] items-center rounded-lg px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--brand)' }}
            >
              {s.settings.byokSave}
            </button>

            {byok.apiKey && (
              <button
                type="button"
                onClick={onRequestDeleteByokKey}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold"
                style={{ borderColor: 'var(--border)', color: 'var(--danger)' }}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{s.settings.byokDelete}</span>
              </button>
            )}
          </div>
          </div>
        </div>
      )}

      {/* UPDATES */}
      {subPage === 'updates' && (
        <div
          className="rounded-xl border p-5 space-y-5"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="space-y-1">
            <div className="text-sm tabular-nums flex flex-wrap items-center gap-2">
              <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                {lang === 'ar' ? 'الإصدار الحالي:' : 'Current:'}
              </span>
              <span className="font-mono-ltr font-bold" translate="no">
                v{APP_VERSION} · Build: {BUILD_SHA}
              </span>
            </div>
            <div className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              {lang === 'ar' ? `آخر فحص: ${formatLastCheck(lastUpdateCheckAt)}` : `Last checked: ${formatLastCheck(lastUpdateCheckAt)}`}
            </div>
          </div>

          {/* Immediate Available Update Card (persisted in store — no manual re-check needed!) */}
          {availableUpdate && (
            <div
              className="rounded-2xl border p-4 space-y-3"
              style={{
                borderColor: 'var(--brand-soft-border)',
                backgroundColor: 'var(--brand-soft)',
              }}
            >
              <div className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500 shrink-0" />
                <span className="text-sm font-bold" style={{ color: 'var(--accent-text)' }}>
                  {lang === 'ar'
                    ? `يتوفر تحديث جديد: v${availableUpdate.version}`
                    : `Update available: v${availableUpdate.version}`}
                </span>
              </div>

              {availableUpdate.releaseNotes && (
                <p
                  className="text-xs leading-relaxed whitespace-pre-line rounded-xl p-3"
                  style={{ backgroundColor: 'var(--surface)', color: 'var(--ink-secondary)' }}
                >
                  {availableUpdate.releaseNotes}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                {(availableUpdate.downloadUrl || availableUpdate.releaseUrl) && (
                  <a
                    href={availableUpdate.downloadUrl || availableUpdate.releaseUrl || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: 'var(--brand)' }}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {lang === 'ar'
                        ? `تنزيل التحديث (v${availableUpdate.version})`
                        : `Download Update (v${availableUpdate.version})`}
                    </span>
                  </a>
                )}
                {availableUpdate.releaseUrl && (
                  <a
                    href={availableUpdate.releaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold hover:opacity-85"
                    style={{
                      borderColor: 'var(--border)',
                      backgroundColor: 'var(--surface)',
                      color: 'var(--ink)',
                    }}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'ar' ? 'صفحة الإصدار على GitHub' : 'GitHub Release'}</span>
                  </a>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={checkingUpdates}
            onClick={handleCheckUpdates}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            style={{ backgroundColor: availableUpdate ? 'var(--surface-subtle)' : 'var(--brand)', color: availableUpdate ? 'var(--ink)' : '#FFFFFF' }}
          >
            <RefreshCw className={`h-4 w-4 ${checkingUpdates ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{checkingUpdates ? s.settings.checking : s.settings.checkUpdatesBtn}</span>
          </button>

          {updateInfo && !availableUpdate && (
            <div
              className="rounded-lg border p-3 text-xs space-y-1"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              {updateInfo.error ? (
                <div style={{ color: 'var(--ink-secondary)' }}>
                  {lang === 'ar' ? 'تعذّر الاتصال بخادم التحديثات حالياً.' : updateInfo.error}
                </div>
              ) : (
                <div style={{ color: 'var(--ok)' }} className="font-semibold">
                  {s.settings.upToDate}
                </div>
              )}
            </div>
          )}

          {/* Auto-check toggle */}
          <label
            className="flex items-start justify-between gap-4 border-t pt-4 cursor-pointer"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="space-y-0.5 min-w-0">
              <div className="text-sm font-semibold">
                {lang === 'ar' ? 'الفحص التلقائي عن التحديثات' : 'Automatically check for updates'}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {lang === 'ar'
                  ? 'يفحص بصمت كل 6 ساعات عند فتح التطبيق أو العودة إليه دون أي إزعاج.'
                  : 'Silently checks every 6 hours on launch or resume.'}
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoCheckUpdates}
              onChange={(e) => setAutoCheckUpdates(e.target.checked)}
              className="h-5 w-5 mt-0.5 accent-[#9D174D] shrink-0"
            />
          </label>
        </div>
      )}

      {/* ABOUT & PRIVACY */}
      {subPage === 'about' && (
        <div
          className="rounded-xl border overflow-hidden"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="p-5 flex flex-col items-center text-center gap-3 bg-[#0E0A0D] text-white">
            <img
              src={BRAND_ASSETS.mirvaLogoDark}
              alt={`${BRAND_EN} ${BRAND_AR}`}
              width={112}
              height={112}
              className="h-28 w-28 rounded-xl object-contain"
            />
            <div className="text-xs text-white/75 font-mono-ltr" translate="no">
              {APP_EN} v{APP_VERSION} · Build: {BUILD_SHA} · {ANDROID_PACKAGE_ID}
            </div>
          </div>
          <div className="p-5 space-y-4 text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            <p>{s.settings.aboutSummary}</p>

            {/* Open-licensed Corpus Attributions */}
            <div className="space-y-2 border-t pt-3.5 text-xs" style={{ borderColor: 'var(--border)' }}>
              <div className="font-bold text-sm" style={{ color: 'var(--ink)' }}>
                {s.settings.attributionsTitle}
              </div>
              <ul className="list-disc list-inside space-y-1">
                <li>
                  <span className="font-semibold" style={{ color: 'var(--ink)' }}>Tanzil Project</span> — Verbatim Uthmani Quran Text (114 Surahs / 6,236 Ayahs, unaltered).
                </li>
                <li>
                  <span className="font-semibold" style={{ color: 'var(--ink)' }}>Quranic Arabic Corpus v0.4</span> (<span className="font-mono-ltr" translate="no">mustafa0x/quran-morphology</span>, GNU GPL) — Morphological & syntactic word breakdown.
                </li>
                <li>
                  <span className="font-semibold" style={{ color: 'var(--ink)' }}>ARBML Ashaar</span> (<span className="font-mono-ltr" translate="no">arbml/ashaar</span>) — Public-domain classical Arabic poetry archive.
                </li>
                {neuralMeta && (
                  <li>
                    <span className="font-semibold" style={{ color: 'var(--ink)' }}>{neuralMeta.manifest.displayName}</span>{' '}
                    (<span className="font-mono-ltr" translate="no">{neuralMeta.manifest.license}</span>) — {neuralMeta.manifest.attribution}
                  </li>
                )}
              </ul>
            </div>

            <div className="flex flex-wrap gap-3 pt-2 border-t text-xs" style={{ borderColor: 'var(--border)' }}>
              <a
                href={ECOSYSTEM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-4"
                style={{ color: 'var(--accent-text)' }}
                translate="no"
              >
                <span>{ECOSYSTEM_URL}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
