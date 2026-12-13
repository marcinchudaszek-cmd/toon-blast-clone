import React from 'react';

/** Firework: three red-nosed missiles strapped together, ready to fly at the goals. */
export const FireworkIcon: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <g fill="#f97316">
      <path d="M13 50h10l-5 9zM41 50h10l-5 9z" />
      <path d="M26 53h12l-6 10z" fill="#fbbf24" />
    </g>
    <g stroke="#1e293b" strokeWidth="2" strokeLinejoin="round">
      <rect x="10" y="27" width="16" height="24" rx="3" fill="#cbd5e1" />
      <rect x="38" y="27" width="16" height="24" rx="3" fill="#cbd5e1" />
      <path d="M10 28c0-9 4-14 8-17 4 3 8 8 8 17zM38 28c0-9 4-14 8-17 4 3 8 8 8 17z" fill="#dc2626" />
      <rect x="22" y="22" width="20" height="32" rx="3" fill="#f1f5f9" />
      <path d="M22 23c0-11 5-17 10-21 5 4 10 10 10 21z" fill="#ef4444" />
      <rect x="8" y="35" width="48" height="10" rx="3" fill="#15803d" />
    </g>
    <path d="M32 31l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z" fill="#fef9c3" stroke="#1e293b" strokeWidth="1.2" />
  </svg>
);
