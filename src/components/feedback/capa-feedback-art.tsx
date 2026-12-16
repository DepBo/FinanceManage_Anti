"use client";

import { memo } from "react";

export const CapaMailMascot = memo(function CapaMailMascot({
  className = "h-[65px] w-[72px]",
}: {
  className?: string;
}) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 90" className={className}>
      <g
        stroke="#502b1b"
        strokeWidth="3.3"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M48 21Q31 18 30 6Q46 3 50 15Q56 0 71 4Q68 19 48 21"
          fill="#86ca52"
        />
        <circle cx="24" cy="28" r="11" fill="#ee9555" />
        <circle cx="76" cy="28" r="11" fill="#ee9555" />
        <path
          d="M9 53C8 1 91 2 91 53Q91 72 50 72T9 53Z"
          fill="#ffb575"
        />
        <path
          d="M20 37Q23 30 34 26"
          stroke="#ffdc9a"
          fill="none"
          strokeWidth="4.5"
        />
        <g fill="#462919" stroke="none">
          <circle cx="30" cy="42" r="3.7" />
          <circle cx="70" cy="42" r="3.7" />
        </g>
        <path d="M18 49h7M75 49h7" stroke="#fc8264" strokeWidth="5.5" />
        <path
          d="M46 43L50 45L54 43M50 45V49Q45 54 41 49M50 49Q55 54 59 49"
          fill="none"
        />
        <rect x="16" y="55" width="68" height="32" rx="6" fill="#fffdf1" />
        <path
          d="M18 84L41 67M82 84L59 67"
          strokeWidth="2.3"
          stroke="#cc9965"
        />
        <path
          d="M18 57L46 74Q50 77 54 74L82 57"
          strokeWidth="2.7"
          fill="#fff6d8"
        />
        <path
          d="M50 81C28 68 47 61 50 70C55 61 71 68 50 81Z"
          fill="#ff7358"
          strokeWidth="2.3"
        />
        <ellipse cx="15" cy="63" rx="9" ry="8" fill="#ffac65" />
        <ellipse cx="85" cy="63" rx="9" ry="8" fill="#ffac65" />
      </g>
      <path
        d="M91 6Q92 14 99 15Q92 16 91 24Q89 16 83 15Q90 14 91 6Z"
        fill="#ffcb38"
        stroke="#905422"
        strokeWidth="1.7"
      />
    </svg>
  );
});

export const FeedbackMegaphoneSvg = memo(function FeedbackMegaphoneSvg({
  className = "h-[31px] w-[31px]",
}: {
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      stroke="#492b17"
      strokeWidth="2.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      className={className}
    >
      <path d="M8 23l4 11h6l-4-12" fill="#ff9a53" />
      <path d="M14 12q9 0 15-7v24q-7-6-15-6z" fill="#fffcda" />
      <path d="M14 12H8q-5 0-5 5.5T8 23h6Z" fill="#ffae58" />
      <path d="M34 12l3-2M34 18h4M34 24l3 2" />
    </svg>
  );
});

export type FeedbackIconName =
  | "x"
  | "mail"
  | "bug"
  | "book"
  | "idea"
  | "chat"
  | "image"
  | "send";

export const FeedbackIcon = memo(function FeedbackIcon({
  name,
  className = "h-[21px] w-[21px]",
}: {
  name: FeedbackIconName;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "image" ? 1.85 : 1.95}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {name === "x" ? <path d="M6 6l12 12M18 6L6 18" /> : null}
      {name === "mail" ? (
        <>
          <rect x="2" y="4.5" width="20" height="15" rx="3.5" />
          <path d="m3 7 7.5 5.5q1.5 1 3 0L21 7" />
        </>
      ) : null}
      {name === "bug" ? (
        <>
          <path d="M8 7V6a4 4 0 0 1 8 0v1M9 3 7 1.5M15 3l2-1.5M6 11Q3 11 3 8M18 11q3 0 3-3M3 15h3m12 0h3M6.5 18Q3 18 3 21m14.5-3Q21 18 21 21M12 13v9" />
          <rect x="6" y="7" width="12" height="15" rx="6" />
        </>
      ) : null}
      {name === "book" ? (
        <>
          <rect x="5" y="2" width="16" height="20" rx="3" />
          <path d="M3 7h4M3 12h4M3 17h4M11 8h6m-6 4h4m-4 4h6" />
        </>
      ) : null}
      {name === "idea" ? (
        <path d="M9 16c0-3-4-3.5-4-8a7 7 0 0 1 14 0c0 4.5-4 5-4 8zM9.5 19h5M11 22h2m-1-6v-6m-2-2 2 2 2-2" />
      ) : null}
      {name === "chat" ? (
        <>
          <path d="M4 17A9 9 0 0 1 2 11C2-1 22-1 22 11c0 6-7 10-13 8l-6 3z" />
          <path d="M7.5 11h.1m4.4 0h.1m4.4 0h.1" strokeWidth="2.8" />
        </>
      ) : null}
      {name === "image" ? (
        <>
          <path d="M13 3H6q-3 0-3 3v12q0 3 3 3h12q3 0 3-3v-7M16 5h7M19.5 1.5v7M4 19l4-4q1-1 2 0l1 1 4-4q1-1 2 0l4 4" />
          <circle cx="8.5" cy="8.5" r="2" />
        </>
      ) : null}
      {name === "send" ? (
        <path d="M21.5 2.5 2 10.25l8.5 3.25 3.25 8.5zM10.5 13.5l11-11" />
      ) : null}
    </svg>
  );
});
