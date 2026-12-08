import React from 'react';

export const BrandMark: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg
    className={`${className} shrink-0`}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect
      x="11"
      y="11"
      width="34"
      height="34"
      rx="8"
      stroke="currentColor"
      strokeWidth="1.5"
      opacity="0.55"
      transform="rotate(-10 28 28)"
    />
    <rect
      x="17"
      y="13"
      width="34"
      height="34"
      rx="8"
      stroke="currentColor"
      strokeWidth="1.5"
      opacity="0.75"
      transform="rotate(12 34 30)"
    />
    <rect
      x="13"
      y="15"
      width="34"
      height="34"
      rx="8"
      stroke="currentColor"
      strokeWidth="2.2"
      transform="rotate(-2 30 32)"
    />
  </svg>
);
