'use client';

import React from 'react';

export type NodeIconKind =
  | 'creation'
  | 'textList'
  | 'imageGenerator'
  | 'gallery'
  | 'videoGenerator'
  | 'stitcher'
  | 'charretteBoard';

type NodeIconProps = {
  kind: NodeIconKind;
  size?: number;
};

export default function NodeIcon({ kind, size = 18 }: NodeIconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  if (kind === 'creation') {
    return (
      <svg {...common}>
        <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
        <circle cx="9" cy="10" r="1.5" />
        <path d="M5.5 17l5-4 3.5 3 4-4 2 2" />
      </svg>
    );
  }

  if (kind === 'textList') {
    return (
      <svg {...common}>
        <path d="M7 7h13" />
        <path d="M7 12h13" />
        <path d="M7 17h13" />
        <circle cx="4" cy="7" r="0.8" fill="currentColor" />
        <circle cx="4" cy="12" r="0.8" fill="currentColor" />
        <circle cx="4" cy="17" r="0.8" fill="currentColor" />
      </svg>
    );
  }

  if (kind === 'imageGenerator') {
    return (
      <svg {...common}>
        <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
      </svg>
    );
  }

  if (kind === 'gallery') {
    return (
      <svg {...common}>
        <rect x="3.5" y="5" width="8" height="6.5" rx="1.2" />
        <rect x="12.5" y="5" width="8" height="6.5" rx="1.2" />
        <rect x="3.5" y="12.5" width="8" height="6.5" rx="1.2" />
        <rect x="12.5" y="12.5" width="8" height="6.5" rx="1.2" />
      </svg>
    );
  }

  if (kind === 'videoGenerator') {
    return (
      <svg {...common}>
        <rect x="3.5" y="5" width="12.5" height="14" rx="2.2" />
        <path d="M11 10l4 2-4 2v-4z" fill="currentColor" stroke="none" />
        <path d="M16 10l4.5-2.5v9L16 14" />
      </svg>
    );
  }

  if (kind === 'charretteBoard') {
    return (
      <svg {...common}>
        <rect x="4" y="4" width="6.5" height="6.5" rx="1.2" />
        <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" />
        <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" />
        <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" />
        <path d="M12 2.8v18.4" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <rect x="3.5" y="5" width="17" height="14" rx="2.2" />
      <path d="M8 9l3 3-3 3" />
      <path d="M13 9l3 3-3 3" />
    </svg>
  );
}
