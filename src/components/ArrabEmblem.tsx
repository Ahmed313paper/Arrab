import React from 'react';

interface ArrabEmblemProps {
  className?: string;
}

/**
 * Compact ARRAB white-on-#9D174D vector emblem for header chrome.
 */
export const ArrabEmblem: React.FC<ArrabEmblemProps> = ({ className = 'h-8 w-8' }) => (
  <svg
    viewBox="0 0 100 100"
    className={`shrink-0 rounded-lg ${className}`}
    aria-hidden="true"
  >
    <rect width="100" height="100" rx="22" fill="#9D174D" />
    <g transform="translate(8, 10) scale(0.84)">
      {/* Three grammatical bars */}
      <path fill="#FFFFFF" d="M67,56 L92,56 L90,65 L67,65 Z" />
      <path fill="#FFFFFF" d="M39,56 L64,56 L64,65 L39,65 Z" />
      <path fill="#FFFFFF" d="M11,56 L36,56 L36,65 L23,65 L23,69 L18,69 L18,65 L13,65 Z" />
      <path fill="#9D174D" d="M21,59 L25,59 L25,63 L21,63 Z" />
      {/* Pixel dissolve */}
      <rect x="9" y="70" width="5" height="5" fill="#FFFFFF" />
      <rect x="28" y="70" width="4" height="4" fill="#FFFFFF" />
      <rect x="19" y="74" width="5" height="5" fill="#FFFFFF" />
      <rect x="13" y="81" width="4" height="4" fill="#FFFFFF" />
      {/* Fatha & Kasra */}
      <path fill="#FFFFFF" d="M71,48 L84,41 L83,46 L70,53 Z" />
      <path fill="#FFFFFF" d="M71,76 L84,69 L83,74 L70,81 Z" />
      {/* Shadda */}
      <path
        fill="#FFFFFF"
        d="M43,26 C40,26 37,29 37,35 C37,43 41,49 47,49 C50,49 52,47 53,44 C54,47 56,49 59,49 C65,49 69,43 69,35 C69,29 67,25 63,24 L61,32 C62,33 62,35 62,37 C62,40 60,42 58,42 C56,42 55,40 55,36 L55,27 L49,27 L49,36 C49,40 48,42 46,42 C44,42 43,40 43,36 C43,33 44,31 45,30 Z"
      />
      {/* Damma */}
      <path
        fill="#FFFFFF"
        d="M24,33 C20,33 17,36 17,39 C17,42 19,44 22,44 C24,44 26,43 27,42 C25,45 21,49 16,51 L19,53 C27,50 32,44 32,38 C32,35 28,33 24,33 Z M24,36.5 C26,36.5 27,37.5 27,39 C27,40.5 25.5,41 24,41 C22.5,41 21.5,40 21.5,39 C21.5,37.5 22.5,36.5 24,36.5 Z"
      />
    </g>
  </svg>
);
