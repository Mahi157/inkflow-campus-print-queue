import React from 'react';

export default function BrandMark({ className = '' }) {
  return (
    <svg
      width="36"
      height="36"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Home"
      className={`shrink-0 ${className}`}
    >
      {/* 36x36 Deep Forest Pine emblem */}
      <rect width="36" height="36" rx="9" fill="#0F5132" />
      {/* Back layered sheet in soft mint */}
      <path
        d="M12 8.5H20.5L24.5 12.5V25C24.5 25.8284 23.8284 26.5 23 26.5H12C11.1716 26.5 10.5 25.8284 10.5 25V10C10.5 9.17157 11.1716 8.5 12 8.5Z"
        fill="#A8D1BA"
        fillOpacity="0.25"
      />
      {/* Front crisp white print sheet */}
      <path
        d="M11 9.5C11 8.94772 11.4477 8.5 12 8.5H19.5L24 13V25.5C24 26.0523 23.5523 26.5 23 26.5H12C11.4477 26.5 11 26.0523 11 25.5V9.5Z"
        fill="#FFFFFF"
      />
      {/* Folded corner */}
      <path d="M19.5 8.5V13H24L19.5 8.5Z" fill="#D3E8DC" />
      {/* Printer bar */}
      <rect x="13.5" y="15.25" width="8" height="1.75" rx="0.875" fill="#0F5132" />
      {/* Ink droplet */}
      <path
        d="M17.5 18.25C17.5 18.25 15.25 20.65 15.25 22.15C15.25 23.3926 16.2574 24.4 17.5 24.4C18.7426 24.4 19.75 23.3926 19.75 22.15C19.75 20.65 17.5 18.25 17.5 18.25Z"
        fill="#0F5132"
      />
    </svg>
  );
}
