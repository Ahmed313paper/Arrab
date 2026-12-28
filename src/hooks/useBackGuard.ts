import { useEffect, useRef } from 'react';
import { App as CapApp } from '@capacitor/app';
import { isNativePlatform } from '../lib/nativeBridge';

/**
 * MIRVA Rule 3 & Principle 1:
 * Hierarchical back navigation driven by live useRef state (never relying on
 * window.history.popstate inside Capacitor). Exposes window.__MIRVA_BACK__
 * for Kotlin OnBackPressedCallback / Predictive Back (API 36).
 */
export function useBackGuard(onBack: () => boolean): void {
  const ref = useRef(onBack);
  ref.current = onBack;

  useEffect(() => {
    const dispatch = (): boolean => {
      try {
        return ref.current();
      } catch {
        return false;
      }
    };

    window.__MIRVA_BACK__ = dispatch;

    let removeCapListener: (() => void) | undefined;
    if (isNativePlatform()) {
      const handlePromise = CapApp.addListener('backButton', () => {
        const handled = dispatch();
        if (!handled) {
          CapApp.exitApp();
        }
      });
      removeCapListener = () => {
        handlePromise.then((h) => h.remove()).catch(() => {});
      };
    }

    return () => {
      delete window.__MIRVA_BACK__;
      removeCapListener?.();
    };
  }, []);
}
