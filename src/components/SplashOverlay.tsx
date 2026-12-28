import React, { useEffect, useState } from 'react';
import { APP_AR } from '../lib/constants';
import { hideNativeSplash } from '../lib/nativeBridge';

// Module-level guard: plays strictly once per cold start, never on tab switches.
let coldStartSplashShown = false;

export const SplashOverlay: React.FC = () => {
  const [visible, setVisible] = useState<boolean>(() => !coldStartSplashShown);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    void hideNativeSplash();
    if (coldStartSplashShown) return;
    coldStartSplashShown = true;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const fadeTimer = window.setTimeout(() => setExiting(true), 60);
      const doneTimer = window.setTimeout(() => setVisible(false), 310);
      return () => {
        window.clearTimeout(fadeTimer);
        window.clearTimeout(doneTimer);
      };
    }

    const fadeTimer = window.setTimeout(() => setExiting(true), 1200);
    const doneTimer = window.setTimeout(() => setVisible(false), 1520);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="presentation"
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center gap-5 select-none transition-opacity duration-300 ease-out ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{ backgroundColor: '#9D174D' }}
    >
      <svg
        viewBox="0 0 100 100"
        className="h-28 w-28 sm:h-32 sm:w-32"
        fill="none"
        aria-hidden="true"
      >
        {/* 0-350ms: 3 grammatical bars glide/fade in (RTL cadence) */}
        <path
          className="splash-bar splash-bar-1"
          fill="#FFFFFF"
          d="M67,56 L92,56 L90,65 L67,65 Z"
        />
        <path
          className="splash-bar splash-bar-2"
          fill="#FFFFFF"
          d="M39,56 L64,56 L64,65 L39,65 Z"
        />
        <path
          className="splash-bar splash-bar-3"
          fill="#FFFFFF"
          d="M11,56 L36,56 L36,65 L23,65 L23,69 L18,69 L18,65 L13,65 Z"
        />
        <path
          className="splash-bar splash-bar-3"
          fill="#9D174D"
          d="M21,59 L25,59 L25,63 L21,63 Z"
        />

        {/* 350-750ms: diacritics ease/scale in softly */}
        <path
          className="splash-mark splash-mark-fatha"
          fill="#FFFFFF"
          d="M71,48 L84,41 L83,46 L70,53 Z"
        />
        <path
          className="splash-mark splash-mark-kasra"
          fill="#FFFFFF"
          d="M71,76 L84,69 L83,74 L70,81 Z"
        />
        <path
          className="splash-mark splash-mark-shadda"
          fill="#FFFFFF"
          d="M43,26 C40,26 37,29 37,35 C37,43 41,49 47,49 C50,49 52,47 53,44 C54,47 56,49 59,49 C65,49 69,43 69,35 C69,29 67,25 63,24 L61,32 C62,33 62,35 62,37 C62,40 60,42 58,42 C56,42 55,40 55,36 L55,27 L49,27 L49,36 C49,40 48,42 46,42 C44,42 43,40 43,36 C43,33 44,31 45,30 Z"
        />
        <path
          className="splash-mark splash-mark-damma"
          fill="#FFFFFF"
          d="M24,33 C20,33 17,36 17,39 C17,42 19,44 22,44 C24,44 26,43 27,42 C25,45 21,49 16,51 L19,53 C27,50 32,44 32,38 C32,35 28,33 24,33 Z M24,36.5 C26,36.5 27,37.5 27,39 C27,40.5 25.5,41 24,41 C22.5,41 21.5,40 21.5,39 C21.5,37.5 22.5,36.5 24,36.5 Z"
        />

        {/* 750-1050ms: pixel dissolve settles */}
        <rect className="splash-pixel" x="9" y="70" width="5" height="5" fill="#FFFFFF" />
        <rect className="splash-pixel" x="28" y="70" width="4" height="4" fill="#FFFFFF" />
        <rect className="splash-pixel" x="19" y="74" width="5" height="5" fill="#FFFFFF" />
        <rect className="splash-pixel" x="13" y="81" width="4" height="4" fill="#FFFFFF" />
      </svg>

      <div className="splash-wordmark flex flex-col items-center gap-1">
        <div
          className="text-3xl font-bold tracking-tight text-white"
          translate="no"
        >
          {APP_AR}
        </div>
        <div className="text-xs font-medium text-white/75 tracking-wide">
          الإصدار 2.0
        </div>
      </div>
    </div>
  );
};
