import React from 'react';
import { Download, Smartphone, Share, Monitor, X, ExternalLink, CheckCircle2 } from 'lucide-react';
import type { LangMode } from '../types/arrab';
import { useStrings } from '../lib/i18n';
import { ANDROID_APK_URL, ANDROID_PACKAGE_ID } from '../lib/constants';

interface DownloadModalProps {
  open: boolean;
  lang: LangMode;
  isInstallable: boolean;
  isInstalled: boolean;
  onInstallPwa: () => void;
  onClose: () => void;
}

export const DownloadModal: React.FC<DownloadModalProps> = ({
  open,
  lang,
  isInstallable,
  isInstalled,
  onInstallPwa,
  onClose,
}) => {
  const s = useStrings(lang);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-modal-title"
    >
      <div
        className="absolute inset-0 bg-black/55 animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="relative w-full sm:max-w-lg rounded-t-2xl sm:rounded-xl border p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-h-[88vh] overflow-y-auto contain-scroll animate-modal-in z-[110] shadow-xl"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--ink)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="download-modal-title" className="text-lg font-bold">
              {s.download.title}
            </h2>
            <p className="mt-0.5 text-xs font-mono-ltr" style={{ color: 'var(--ink-secondary)' }} translate="no">
              {ANDROID_PACKAGE_ID}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={s.common.close}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border"
            style={{ borderColor: 'var(--border)', color: 'var(--ink-secondary)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {isInstalled ? (
          <div
            className="mt-4 flex items-center gap-2.5 rounded-lg border p-3.5 text-sm"
            style={{
              backgroundColor: 'var(--ok-soft)',
              borderColor: 'var(--border)',
              color: 'var(--ok)',
            }}
          >
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{s.download.installedAlready}</span>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {/* Desktop / Android Chromium PWA install */}
            <div
              className="rounded-xl border p-4"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Monitor className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                <span>{s.download.desktopTitle}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {s.download.desktopDesc}
              </p>
              {isInstallable && (
                <button
                  type="button"
                  onClick={onInstallPwa}
                  className="mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--brand)' }}
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{s.download.installNow}</span>
                </button>
              )}
            </div>

            {/* Android APK */}
            <div
              className="rounded-xl border p-4"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Smartphone className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                <span>{s.download.androidTitle}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {s.download.androidDesc}
              </p>
              <a
                href={ANDROID_APK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-opacity hover:opacity-85"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--accent-text)',
                }}
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span>{s.download.androidBtn}</span>
              </a>
            </div>

            {/* iOS Safari */}
            <div
              className="rounded-xl border p-4"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Share className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
                <span>{s.download.iosTitle}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {s.download.iosDesc}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
