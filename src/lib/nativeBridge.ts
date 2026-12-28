import { Capacitor } from '@capacitor/core';
import { Clipboard } from '@capacitor/clipboard';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import type { ThemeMode } from '../types/arrab';

declare global {
  interface Window {
    __MIRVA_BACK__?: () => boolean;
    __MIRVA_OPEN_TEXT__?: (text: string) => void;
    MirvaNative?: {
      consumePendingText?: () => string;
    };
  }
}

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getPlatformName(): 'android' | 'ios' | 'web' {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'android' || p === 'ios') return p;
    return 'web';
  } catch {
    return 'web';
  }
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function resolveThemeMode(theme: ThemeMode): 'light' | 'dark' | 'oled' {
  if (theme === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  }
  return theme;
}

/**
 * Single light haptic feedback (~18ms intent) for confirmations / quiz reveal.
 * Web-guarded and never duplicates LONG_PRESS haptics.
 */
export async function triggerLightHaptic(): Promise<void> {
  if (!isNativePlatform()) {
    return;
  }
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Ignore on unsupported devices
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (isNativePlatform()) {
    try {
      await Clipboard.write({ string: text });
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export async function syncNativeChrome(theme: ThemeMode): Promise<void> {
  const resolved = resolveThemeMode(theme);
  const chromeColor =
    resolved === 'oled' ? '#000000' : resolved === 'dark' ? '#0E0A0D' : '#FFFFFF';

  if (typeof document !== 'undefined') {
    const html = document.documentElement;
    html.dataset.theme = resolved;
    if (resolved === 'dark' || resolved === 'oled') {
      html.classList.add('dark');
      html.style.colorScheme = 'dark';
    } else {
      html.classList.remove('dark');
      html.style.colorScheme = 'light';
    }
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', chromeColor);
  }

  if (!isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setBackgroundColor({ color: chromeColor });
    // Style.Light = dark icons on light background; Style.Dark = white icons on dark/OLED background
    await StatusBar.setStyle({
      style: resolved === 'light' ? Style.Light : Style.Dark,
    });
  } catch {
    // Non-fatal
  }
}

export async function hideNativeSplash(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await SplashScreen.hide();
  } catch {
    // Non-fatal
  }
}

/**
 * Register listener for Android ACTION_SEND (text/plain) forwarded via native shell.
 * Also consumes any cold-start pending text queued by MirvaNative.consumePendingText().
 */
export function registerIncomingTextHandler(handler: (text: string) => void): () => void {
  const dispatch = (raw: string | undefined | null) => {
    if (typeof raw === 'string' && raw.trim()) {
      handler(raw.trim());
    }
  };

  window.__MIRVA_OPEN_TEXT__ = (text: string) => {
    dispatch(text);
  };

  try {
    const pending = window.MirvaNative?.consumePendingText?.();
    if (pending) {
      dispatch(pending);
    }
  } catch {
    // Non-fatal
  }

  return () => {
    delete window.__MIRVA_OPEN_TEXT__;
  };
}

/**
 * Alias kept for backwards compatibility with existing callers.
 */
export const registerIncomingTextHook = registerIncomingTextHandler;
