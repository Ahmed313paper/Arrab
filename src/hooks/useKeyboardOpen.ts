import { useEffect, useState } from 'react';
import { Keyboard } from '@capacitor/keyboard';
import { isNativePlatform } from '../lib/nativeBridge';

function isTextInputElement(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.tagName === 'TEXTAREA' || el.isContentEditable) return true;
  if (el.tagName === 'INPUT') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
    return !['checkbox', 'radio', 'file', 'button', 'submit', 'reset', 'range', 'color'].includes(type);
  }
  return false;
}

/**
 * Detects software keyboard visibility / active text input focus so bottom navigation
 * and extra bottom padding auto-hide cleanly without leaving a dead gap above the keyboard.
 */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cleanupCap: (() => void) | undefined;
    if (isNativePlatform()) {
      const p1 = Keyboard.addListener('keyboardWillShow', () => setOpen(true));
      const p2 = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
      const p3 = Keyboard.addListener('keyboardWillHide', () => setOpen(false));
      const p4 = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
      cleanupCap = () => {
        p1.then((h) => h.remove()).catch(() => {});
        p2.then((h) => h.remove()).catch(() => {});
        p3.then((h) => h.remove()).catch(() => {});
        p4.then((h) => h.remove()).catch(() => {});
      };
    }

    const onFocusIn = (e: FocusEvent) => {
      if (isTextInputElement(e.target)) {
        setOpen(true);
      }
    };
    const onFocusOut = () => {
      window.setTimeout(() => {
        if (!isTextInputElement(document.activeElement)) {
          setOpen(false);
        }
      }, 60);
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);

    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    let maxHeight = typeof window !== 'undefined' ? window.innerHeight : 0;
    const onResize = () => {
      if (!vv) return;
      if (window.innerHeight > maxHeight) maxHeight = window.innerHeight;
      const heightDiff = maxHeight - vv.height;
      if (heightDiff > 140) {
        setOpen(true);
      } else if (!isTextInputElement(document.activeElement)) {
        setOpen(false);
      }
    };
    vv?.addEventListener('resize', onResize);

    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      vv?.removeEventListener('resize', onResize);
      cleanupCap?.();
    };
  }, []);

  return open;
}
