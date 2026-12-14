"use client";

import { useId } from "react";

interface SewingCloseButtonProps {
  onClick: () => void;
  ariaLabel: string;
  disabled?: boolean;
  size?: number;
}

export function SewingCloseButton({
  onClick,
  ariaLabel,
  disabled = false,
  size = 40,
}: SewingCloseButtonProps) {
  const uid = useId().replace(/:/g, "");
  const rimId = `sew-rim-${uid}`;
  const dishId = `sew-dish-${uid}`;
  const threadAId = `sew-ta-${uid}`;
  const threadBId = `sew-tb-${uid}`;
  const blurId = `sew-blur-${uid}`;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      style={{ width: size, height: size }}
      className="island-sewing-close inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox="0 0 44 44"
        fill="none"
        className="island-sewing-close-svg block"
      >
        <defs>
          <filter id={blurId} x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="0.8" />
          </filter>
          <linearGradient id={rimId} x1="20%" y1="5%" x2="80%" y2="95%">
            <stop offset="0%" stopColor="#FFF7EA" />
            <stop offset="45%" stopColor="#F1DEC6" />
            <stop offset="100%" stopColor="#D6B999" />
          </linearGradient>
          <linearGradient id={dishId} x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#DFC4A6" />
            <stop offset="48%" stopColor="#F1DEC7" />
            <stop offset="100%" stopColor="#FFF6E8" />
          </linearGradient>
          <linearGradient id={threadAId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8A5A32" />
            <stop offset="50%" stopColor="#6B4220" />
            <stop offset="100%" stopColor="#4D2D13" />
          </linearGradient>
          <linearGradient id={threadBId} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#9A683D" />
            <stop offset="45%" stopColor="#764A25" />
            <stop offset="100%" stopColor="#543115" />
          </linearGradient>
        </defs>

        {/* Subtle 3D bottom thickness edge */}
        <circle cx="22" cy="23" r="18.2" fill="#C4A482" />
        {/* Outer sculpted raised rim */}
        <circle cx="22" cy="21.7" r="18.2" fill={`url(#${rimId})`} stroke="#C8AA8A" strokeWidth="1.1" />
        {/* Crisp top-left rim sheen */}
        <path d="M8.5 14.5 A 16 16 0 0 1 28.5 6.8" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.82" />
        {/* Inner recessed dish */}
        <circle cx="22" cy="21.7" r="13.6" fill={`url(#${dishId})`} stroke="#D4B798" strokeWidth="0.9" />
        {/* Inner lip highlight on bottom-right edge */}
        <path d="M33.2 29.2 A 13.2 13.2 0 0 1 16 33.6" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />

        {/* 4 recessed buttonholes */}
        <circle cx="15.8" cy="15.5" r="2.25" fill="#7D5B3E" />
        <circle cx="15.6" cy="15.2" r="1.5" fill="#4C321C" />
        <circle cx="28.2" cy="15.5" r="2.25" fill="#7D5B3E" />
        <circle cx="28.0" cy="15.2" r="1.5" fill="#4C321C" />
        <circle cx="15.8" cy="27.9" r="2.25" fill="#7D5B3E" />
        <circle cx="15.6" cy="27.6" r="1.5" fill="#4C321C" />
        <circle cx="28.2" cy="27.9" r="2.25" fill="#7D5B3E" />
        <circle cx="28.0" cy="27.6" r="1.5" fill="#4C321C" />

        {/* Soft cast shadow of threads onto dish */}
        <path d="M15.8 16.3 L28.2 28.7" stroke="#6E4A29" strokeWidth="3.6" strokeLinecap="round" opacity="0.24" filter={`url(#${blurId})`} />
        <path d="M28.2 16.3 L15.8 28.7" stroke="#6E4A29" strokeWidth="3.6" strokeLinecap="round" opacity="0.24" filter={`url(#${blurId})`} />

        {/* Bottom diagonal stitch (\) */}
        <path d="M15.8 15.5 L28.2 27.9" stroke={`url(#${threadAId})`} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M16.2 15.1 L27.6 26.5" stroke="#B68557" strokeWidth="0.9" strokeLinecap="round" opacity="0.65" />

        {/* Micro shadow where top stitch crosses bottom stitch */}
        <path d="M24.2 19.5 L19.8 23.9" stroke="#3B1F0A" strokeWidth="4.2" strokeLinecap="round" opacity="0.35" filter={`url(#${blurId})`} />

        {/* Top diagonal stitch (/) */}
        <path d="M28.2 15.5 L15.8 27.9" stroke={`url(#${threadBId})`} strokeWidth="3.6" strokeLinecap="round" />
        <path d="M27.6 15.1 L16.2 26.5" stroke="#CFA073" strokeWidth="1.0" strokeLinecap="round" opacity="0.72" />
      </svg>
    </button>
  );
}
