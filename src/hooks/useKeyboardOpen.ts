import { useEffect, useState } from 'react';
import { Keyboard } from '@capacitor/keyboard';
import { isNativePlatform } from '../lib/nativeBridge';

/**
 * Detects software keyboard visibility so bottom navigation (z-40) auto-hides
 * cleanly without covering the focused input (MIRVA Rule 6).
 */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cleanupCap: (() => void) | undefined;
    if (isNativePlatform()) {
      const showP = Keyboard.addListener('keyboardWillShow', () => setOpen(true));
      const hideP = Keyboard.addListener('keyboardWillHide', () => setOpen(false));
      cleanupCap = () => {
        showP.then((h) => h.remove()).catch(() => {});
        hideP.then((h) => h.remove()).catch(() => {});
      };
    }

    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return cleanupCap;

    const baseline = window.innerHeight;
    const onResize = () => {
      const heightDiff = baseline - vv.height;
      setOpen(heightDiff > 150);
    };
    vv.addEventListener('resize', onResize);

    return () => {
      vv.removeEventListener('resize', onResize);
      cleanupCap?.();
    };
  }, []);

  return open;
}
