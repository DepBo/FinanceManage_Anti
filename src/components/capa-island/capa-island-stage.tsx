"use client";

import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Locale } from "@/lib/i18n";
import {
  BACKDROP_SEED,
  buildCapaFaces,
  buildDizzyHaloMarkup,
  CAPA_AUDIO_TUNES,
  CAPA_BLUSH_OPACITY,
  CAPA_PULSE_SMIL,
  CAPA_SPIN_SMIL,
  getCapaDialogues,
  type CapaAuthEvent,
  type CapaPoseIndex,
} from "./capa-island-config";
import styles from "./capa-island.module.css";

export interface CapaIslandHandle {
  notifyAuth: (event: CapaAuthEvent) => void;
}

interface CapaIslandStageProps {
  brandName: string;
  locale: Locale;
  isNight: boolean;
  onToggleTheme: () => void;
  children: ReactNode;
}

function clamp(x: number, bound: number): number {
  return Math.max(-bound, Math.min(bound, x));
}

function detectLowEndDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const cores = navigator.hardwareConcurrency;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return (typeof cores === "number" && cores <= 8) || (typeof mem === "number" && mem <= 8);
}

const CapaIslandBackdrop = memo(function CapaIslandBackdrop({
  idPrefix,
  stride,
}: {
  idPrefix: string;
  stride: number;
}) {
  const clRef = `#${idPrefix}cl`;
  const shoreRef = `#${idPrefix}shore`;

  return (
    <>
      <div className={styles.skyLights} aria-hidden="true">
        {BACKDROP_SEED.stars.map((s) => (
          <i
            key={s.index}
            className={
              s.index % stride === 0
                ? `${styles.starDot} ${styles.starMoving}`
                : styles.starDot
            }
            style={{
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              animationDelay: s.delay,
            }}
          />
        ))}
      </div>
      <div className={styles.orb} aria-hidden="true" />
      <svg className={`${styles.cloud} ${styles.cloudA}`} viewBox="0 0 270 100" aria-hidden="true">
        <use href={clRef} />
      </svg>
      <svg className={`${styles.cloud} ${styles.cloudB}`} viewBox="0 0 270 100" aria-hidden="true">
        <use href={clRef} />
      </svg>
      <svg className={`${styles.cloud} ${styles.cloudC}`} viewBox="0 0 270 100" aria-hidden="true">
        <use href={clRef} />
      </svg>

      <svg
        className={styles.landscape}
        viewBox="0 0 1440 560"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 480Q53 425 121 490Q213 400 289 494Q355 419 450 521L1061 545Q1153 452 1218 516Q1335 407 1396 472L1440 445V560H0Z"
          fill="var(--ink-89d3bf, #89d3bf)"
        />
        <path
          d="M0 493Q67 455 143 529Q182 504 278 554L1220 560Q1382 483 1440 489V561H0Z"
          fill="var(--ink-4cb899, #4cb899)"
        />
        <path
          d="M0 538Q83 522 231 560H0M1440 541Q1312 537 1267 560H1440"
          fill="var(--ink-ffdf96, #ffdf96)"
        />
        <g
          stroke="var(--ink-39747c, #39747c)"
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
        >
          <path d="M176 328q12 -4 23 7q2 -15 18 -20M242 295q7 -2 14 6q4 -12 13 -12M1216 353q11 -5 18 5q6 -13 20 -13" />
        </g>
      </svg>

      <div className={styles.sea} aria-hidden="true">
        {BACKDROP_SEED.ripples.map((r) => (
          <b
            key={r.index}
            className={
              r.index % stride === 0
                ? `${styles.ripple} ${styles.rippleMoving}`
                : styles.ripple
            }
            style={{
              left: r.left,
              top: r.top,
              width: r.width,
              animationDelay: r.delay,
            }}
          />
        ))}
        {BACKDROP_SEED.shines.map((s) => (
          <div
            key={s.index}
            className={
              s.index % stride === 0 ? `${styles.shine} ${styles.shineMoving}` : styles.shine
            }
            style={{
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              animationDelay: s.delay,
            }}
          />
        ))}
      </div>

      <svg className={styles.boat} viewBox="0 0 140 120" aria-hidden="true">
        <g stroke="#604032" strokeLinejoin="round" strokeWidth="3.5">
          <path d="M67 100V7" strokeLinecap="round" />
          <path d="M67 9L99 16L67 24Z" fill="#ff745b" />
          <path d="M60 21L15 87H60Z" fill="#fff8e0" />
          <path d="M75 32Q103 41 119 86H75Z" fill="#ff9463" />
          <path d="M6 96H132L112 114H25Z" fill="#b96b31" />
        </g>
        <path
          d="M3 114Q40 109 79 114T137 113"
          fill="none"
          stroke="#e6fff8"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>

      <div className={`${styles.foliage} ${styles.folL}`} aria-hidden="true">
        <svg viewBox="0 0 290 232">
          <use href={shoreRef} transform="translate(0 238)" />
        </svg>
      </div>
      <div className={`${styles.foliage} ${styles.folR}`} aria-hidden="true">
        <svg viewBox="0 0 290 232">
          <use href={shoreRef} transform="translate(0 238)" />
        </svg>
      </div>
    </>
  );
});

interface SceneRefs {
  stageRef: React.RefObject<HTMLDivElement | null>;
  islandRef: React.RefObject<HTMLDivElement | null>;
  sceneRef: React.RefObject<SVGSVGElement | null>;
  tiltRef: React.RefObject<SVGGElement | null>;
  bobRef: React.RefObject<SVGGElement | null>;
  bodyRef: React.RefObject<SVGGElement | null>;
  earLRef: React.RefObject<SVGGElement | null>;
  earRRef: React.RefObject<SVGGElement | null>;
  trunkRef: React.RefObject<SVGGElement | null>;
  houseRef: React.RefObject<SVGGElement | null>;
  houseWindowRef: React.RefObject<SVGGElement | null>;
  flagRef: React.RefObject<SVGPathElement | null>;
  treasureRef: React.RefObject<SVGGElement | null>;
  haloRef: React.RefObject<SVGGElement | null>;
  gazeRef: React.RefObject<SVGGElement | null>;
  faceRef: React.RefObject<SVGGElement | null>;
  blushRef: React.RefObject<SVGGElement | null>;
  leftEyeRef: React.RefObject<SVGGElement | null>;
  rightEyeRef: React.RefObject<SVGGElement | null>;
  bridgeRef: React.RefObject<SVGGElement | null>;
  browsRef: React.RefObject<SVGPathElement | null>;
  mouthRef: React.RefObject<SVGGElement | null>;
  sprayRef: React.RefObject<SVGGElement | null>;
}

const CapaIslandSceneSvg = memo(function CapaIslandSceneSvg({
  idPrefix,
  refs,
  sceneAria,
  capaAria,
  houseAria,
  treasureAria,
}: {
  idPrefix: string;
  refs: SceneRefs;
  sceneAria: string;
  capaAria: string;
  houseAria: string;
  treasureAria: string;
}) {
  const furUrl = `url(#${idPrefix}fur)`;
  const grassUrl = `url(#${idPrefix}grass)`;
  const leafRef = `#${idPrefix}leaf`;
  const goldRef = `#${idPrefix}gold`;
  const bushRef = `#${idPrefix}bush`;
  const flowerRef = `#${idPrefix}flower`;
  const pawId = `${idPrefix}paw`;

  return (
    <div ref={refs.stageRef} className={styles.stage}>
      <div ref={refs.islandRef} className={styles.islandWrap}>
        <svg
          ref={refs.sceneRef}
          className={styles.scene}
          viewBox="0 0 1000 800"
          aria-label={sceneAria}
        >
          <g strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="500" cy="674" rx="459" ry="52" fill="#087d88" opacity=".48" />
            <ellipse
              cx="500"
              cy="671"
              rx="448"
              ry="44"
              fill="none"
              stroke="var(--wave)"
              strokeWidth="6"
            />
            <g className={styles.floatLayer}>
              <g ref={refs.tiltRef} className={styles.tiltLayer}>
                <g ref={refs.bobRef} className={styles.bobLayer}>
                  <g
                    ref={refs.bodyRef}
                    className={styles.interactivePart}
                    stroke="#542d20"
                    strokeWidth="10"
                  >
                    <g ref={refs.earLRef} style={{ transformOrigin: "237px 375px" }}>
                      <ellipse
                        cx="223"
                        cy="346"
                        rx="77"
                        ry="79"
                        fill={furUrl}
                        transform="rotate(-26 223 346)"
                      />
                      <ellipse cx="225" cy="349" rx="46" ry="49" fill="#bd613c" stroke="none" />
                      <path
                        d="M166 330Q180 289 216 287"
                        stroke="#ffe1a0"
                        fill="none"
                        strokeWidth="9"
                      />
                    </g>
                    <g ref={refs.earRRef} style={{ transformOrigin: "763px 375px" }}>
                      <ellipse cx="777" cy="346" rx="77" ry="79" fill={furUrl} />
                      <ellipse cx="775" cy="349" rx="46" ry="49" fill="#bd613c" stroke="none" />
                      <path
                        d="M751 293Q780 277 809 299"
                        stroke="#ffe1a0"
                        fill="none"
                        strokeWidth="9"
                      />
                    </g>
                    <path
                      tabIndex={0}
                      role="button"
                      aria-label={capaAria}
                      d="M133 665 C106 583 128 476 201 397 Q305 281 499 277 Q698 281 799 397 C875 477 894 588 867 665 Q832 714 500 714 Q163 714 133 665Z"
                      fill={furUrl}
                    />
                    <path
                      d="M153 542Q163 480 226 411"
                      stroke="#ffdd9b"
                      strokeWidth="16"
                      fill="none"
                    />
                    <path d="M151 573l-1 8" stroke="#ffdd9b" strokeWidth="15" />
                    <path
                      d="M148 628Q476 716 853 623L855 666Q570 744 150 666Z"
                      fill="#d96738"
                      opacity=".38"
                      stroke="none"
                    />
                    <ellipse
                      cx="500"
                      cy="331"
                      rx="230"
                      ry="36"
                      stroke="none"
                      fill="#bb4e27"
                      opacity=".28"
                    />

                    {/* Miniature Eco-Island on Capa's head */}
                    <g stroke="#59361d" strokeWidth="6">
                      <path
                        d="M245 294Q244 268 331 251Q493 202 684 254Q762 271 756 300C755 364 241 367 245 294Z"
                        fill="#e39847"
                      />
                      <path
                        d="M246 287Q254 244 462 233Q646 216 751 279Q781 313 638 327Q501 346 354 326Q231 309 246 287Z"
                        fill="#ffdc86"
                      />
                      <path
                        d="M267 280Q258 260 301 253Q310 231 360 238Q392 209 447 232Q540 200 606 230Q658 215 693 245Q749 244 737 275Q742 299 664 295Q626 316 559 297Q509 308 437 299Q388 309 345 293Q284 304 267 280Z"
                        fill={grassUrl}
                        stroke="#456432"
                        strokeWidth="5"
                      />
                      <path
                        d="M510 264Q510 284 475 291Q434 302 473 319Q515 326 543 314Q494 305 533 293Q562 277 557 264"
                        fill="#ffda85"
                        stroke="none"
                      />
                      <use href={bushRef} transform="translate(428 253) scale(.92)" />
                      <use href={bushRef} transform="translate(639 263) scale(1.08)" />

                      {/* Interactive Wooden Cabin */}
                      <g
                        ref={refs.houseRef}
                        className={`${styles.interactivePart} ${styles.houseGroup}`}
                        role="button"
                        tabIndex={0}
                        aria-label={houseAria}
                        transform="translate(451 138)"
                      >
                        <path d="M110 13V-42" strokeWidth="5" />
                        <path
                          ref={refs.flagRef}
                          className={styles.flagLayer}
                          d="M111 -43L155 -32L111 -19Z"
                          fill="#ff6855"
                          strokeWidth="4"
                          style={{ transformOrigin: "111px -43px" }}
                        />
                        <path d="M-2 57L76 -3L162 56V128H-2Z" fill="#ffce7b" />
                        <path d="M-1 80H161M-1 100H161M-1 118H161" stroke="#e59346" strokeWidth="4" />
                        <path
                          d="M-3 63L76 -4L162 58V78L76 19L-2 81Z"
                          fill="#a54524"
                          opacity=".36"
                          stroke="none"
                        />
                        <path
                          d="M-20 57L65 -17Q75 -25 87 -17L181 52Q189 62 179 70Q174 76 165 71L76 5L-7 75Q-24 80 -20 57Z"
                          fill="#fb6a42"
                          strokeWidth="7"
                        />
                        <path
                          d="M-9 59L74 -10 165 53"
                          stroke="#ffac65"
                          fill="none"
                          strokeWidth="5"
                        />
                        <path d="M55 128V91A22 22 0 0 1 99 91V128" fill="#995034" strokeWidth="5" />
                        <circle cx="87" cy="104" r="4" fill="#ffce53" stroke="none" />
                        <g
                          ref={refs.houseWindowRef}
                          className={styles.houseWindow}
                          fill="#fff2ac"
                          strokeWidth="4.5"
                        >
                          <rect x="11" y="77" width="29" height="30" rx="5" />
                          <rect x="116" y="77" width="29" height="30" rx="5" />
                          <circle cx="77" cy="43" r="12" />
                        </g>
                        <path d="M26 79V105M130 79V105M52 129H104" strokeWidth="4" />
                      </g>

                      {/* Swaying Coconut Palm */}
                      <g ref={refs.trunkRef} className={styles.trunkLayer}>
                        <g className={styles.palmLayer}>
                          <path
                            d="M362 274Q385 151 297 104L309 91Q418 131 401 270Q387 282 362 274Z"
                            fill="#c47a3f"
                            strokeWidth="7"
                          />
                          <path
                            d="M377 258Q396 159 318 110"
                            fill="none"
                            stroke="#f6b75c"
                            strokeWidth="8"
                          />
                          <path
                            d="M371 235L401 231M373 203L396 195M367 173L386 164M349 142L367 133"
                            strokeWidth="5"
                          />
                          <g transform="translate(300 101)">
                            <use href={leafRef} transform="rotate(25) scale(.88)" />
                            <use href={leafRef} transform="scale(-.95 .91) rotate(19)" />
                            <use href={leafRef} transform="rotate(-19)" />
                            <use href={leafRef} transform="scale(-1 1) rotate(-12)" />
                            <use href={leafRef} transform="rotate(-57) scale(.71)" />
                            <use href={leafRef} transform="scale(-.68 .69) rotate(-57)" />
                            <circle cx="-13" cy="20" r="16" fill="#ac592b" />
                            <circle cx="15" cy="17" r="17" fill="#d68d45" />
                            <circle cx="1" cy="37" r="14" fill="#b56930" />
                          </g>
                        </g>
                      </g>

                      <use href={bushRef} transform="translate(326 278) scale(.75)" />
                      <use href={bushRef} transform="translate(403 281) scale(.52)" />
                      <use href={flowerRef} transform="translate(326 269) scale(.59)" />
                      <use href={flowerRef} transform="translate(366 284) scale(.39) rotate(10)" />

                      {/* Interactive Gold Coin */}
                      <g
                        ref={refs.treasureRef}
                        className={`${styles.interactivePart} ${styles.treasureGroup}`}
                        role="button"
                        tabIndex={0}
                        aria-label={treasureAria}
                        transform="translate(674 233) rotate(12)"
                      >
                        <circle r="44" fill="transparent" stroke="none" />
                        <g className={styles.coinGroup}>
                          <circle className={styles.coinGlow} r="41" fill="#fffaba" stroke="none" pointerEvents="none" />
                          <use href={goldRef} />
                        </g>
                      </g>

                      <use href={bushRef} transform="translate(705 278) scale(.51)" />
                      <use href={flowerRef} transform="translate(643 274) scale(.55) rotate(24)" />
                      <path
                        d="M325 306l14 3M586 315l25 -4M404 318l6 1"
                        stroke="#d68d42"
                        strokeWidth="5"
                      />
                    </g>

                    {/* Dizzy 3D Halo */}
                    <g transform="translate(546 55)">
                      <g ref={refs.haloRef} className={styles.haloLayer} />
                    </g>

                    {/* Spring-Tracked Face & Imperative WAAPI Expressions */}
                    <g ref={refs.gazeRef} stroke="none">
                      <g ref={refs.faceRef}>
                        <ellipse cx="500" cy="548" rx="125" ry="99" fill="#cc713e" />
                        <ellipse cx="500" cy="540" rx="124" ry="94" fill="#df8950" />
                        <g fill="#ff8261">
                          <ellipse
                            cx="273"
                            cy="530"
                            rx="55"
                            ry="31"
                            transform="rotate(-10 273 530)"
                          />
                          <ellipse
                            cx="727"
                            cy="530"
                            rx="55"
                            ry="31"
                            transform="rotate(10 727 530)"
                          />
                        </g>
                        <g ref={refs.blushRef} className={styles.blush} fill="#ff5261" opacity="0">
                          <ellipse cx="273" cy="531" rx="59" ry="33" />
                          <ellipse cx="727" cy="531" rx="59" ry="33" />
                        </g>
                        <g stroke="#ffbd94" strokeWidth="9">
                          <path d="M259 527l-5 11M280 523l-5 11M720 523l-5 11M741 527l-5 11" />
                        </g>
                        <g fill="none" stroke="#472519" strokeWidth="9">
                          <g transform="translate(335 474) scale(1.25)">
                            <g ref={refs.leftEyeRef} className={styles.facePart} />
                          </g>
                          <g transform="translate(665 474) scale(1.25)">
                            <g ref={refs.rightEyeRef} className={styles.facePart} />
                          </g>
                          <g transform="translate(500 474)">
                            <g ref={refs.bridgeRef} className={styles.facePart} />
                          </g>
                          <path
                            ref={refs.browsRef}
                            d="M303 411Q318 398 338 403M662 403Q682 398 697 411"
                            strokeWidth="10"
                          />
                          <path
                            d="M462 502Q457 491 469 494Q501 505 531 494Q544 491 538 502L509 522Q500 528 491 522Z"
                            fill="#472519"
                            strokeWidth="4"
                          />
                          <path d="M500 518V548" strokeWidth="11" />
                          <g transform="translate(500 552)">
                            <g ref={refs.mouthRef} className={styles.facePart} />
                          </g>
                        </g>
                      </g>
                    </g>
                  </g>
                </g>
              </g>
            </g>

            {/* Waterline & Paws */}
            <g className={`${styles.waterlineLayer} ${styles.interactivePart}`}>
              <path
                d="M64 662Q89 640 145 649Q226 665 309 652T481 657T645 657T819 652Q921 639 943 667Q933 706 771 717Q521 752 245 719Q96 707 64 662Z"
                fill="var(--sea)"
              />
              <path
                d="M77 657Q104 641 149 650Q230 665 309 652T481 657T645 657T819 652Q903 639 931 657"
                fill="none"
                stroke="var(--foam)"
                strokeWidth="12"
              />
              <path
                d="M92 678Q201 707 330 682M664 679Q798 703 917 675M375 691q50 7 81 1M485 721q86 3 150 -7"
                fill="none"
                stroke="var(--wave)"
                strokeWidth="8"
              />
            </g>
            <g
              className={styles.interactivePart}
              stroke="#562c1c"
              strokeWidth="9"
              fill={furUrl}
            >
              <g id={pawId}>
                <path d="M177 673C175 576 308 575 309 669Q293 693 242 693Q198 692 177 673Z" />
                <path d="M218 678L221 657M263 677L260 657" fill="none" strokeWidth="7" />
                <path d="M202 633Q214 618 234 617" stroke="#ffd59a" strokeWidth="9" />
                <path
                  d="M149 666Q224 708 328 671"
                  stroke="var(--foam)"
                  strokeWidth="10"
                  fill="none"
                />
              </g>
              <use href={`#${pawId}`} transform="translate(1000 0) scale(-1 1)" />
            </g>
            <g ref={refs.sprayRef} pointerEvents="none" />
          </g>
        </svg>
      </div>
    </div>
  );
});

const CapaIslandDefs = memo(function CapaIslandDefs({ idPrefix }: { idPrefix: string }) {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <linearGradient id={`${idPrefix}fur`} x2="0" y2="1">
          <stop stopColor="#ffca84" />
          <stop offset=".38" stopColor="#ffac67" />
          <stop offset="1" stopColor="#ee8046" />
        </linearGradient>
        <linearGradient id={`${idPrefix}grass`} x2="0" y2="1">
          <stop stopColor="#ceee68" />
          <stop offset="1" stopColor="#76c35a" />
        </linearGradient>
        <g id={`${idPrefix}cl`}>
          <path
            d="M8 90C-8 90 5 67 28 67C33 45 52 41 67 48C69 5 138 -4 148 44C165 35 190 43 195 62C230 55 244 74 234 82Q271 85 267 90Z"
            fill="#fffef1"
          />
          <path d="M15 90Q71 72 153 80Q216 75 267 90Z" fill="#e3f7fc" />
        </g>
        <g
          id={`${idPrefix}leaf`}
          stroke="#49321b"
          strokeWidth="5.5"
          strokeLinejoin="round"
        >
          <path
            d="M0 0C-23 -50 -119 -82 -163 6Q-139 -6 -109 -5L-95 -20L-99 -5Q-76 -7 -51 0L-41 -10L-42 2Q-15 10 0 0Z"
            fill="#43b868"
          />
          <path
            d="M-148 -2Q-85 -53 -6 -2Q-25 -65 -98 -46Q-129 -38 -148 -2"
            fill="#89d856"
            stroke="none"
          />
          <path d="M-5 0Q-66 -40 -127 -16" fill="none" stroke="#24754d" strokeWidth="4" />
        </g>
        <g id={`${idPrefix}gold`} stroke="#74411d" strokeWidth="5">
          <ellipse rx="33" ry="34" cy="4" fill="#e88416" />
          <circle r="33" fill="#ffda46" />
          <circle r="24" fill="#ffab19" stroke="#ee8917" strokeWidth="3" />
          <path
            d="M0 -20Q4 -4 17 0Q4 4 0 20Q-4 4 -17 0Q-4 -4 0 -20"
            fill="#fffac2"
            stroke="none"
          />
          <path d="M-23 -16Q-18 -24 -9 -26" stroke="#fffdd7" fill="none" />
        </g>
        <g id={`${idPrefix}bush`} stroke="#4a411e" strokeWidth="5">
          <path
            d="M0 4Q-50 -7 -56 -48Q-22 -50 -6 -21Q-17 -59 8 -76Q27 -60 21 -25Q43 -60 67 -45Q58 -9 12 6Z"
            fill="#4db66b"
          />
          <path d="M7 -50L7 -5M38 -30L10 -3M-35 -32L1 1" stroke="#9de452" strokeWidth="6" />
        </g>
        <g id={`${idPrefix}flower`}>
          <g
            fill="var(--ink-ff7962, #ff7962)"
            stroke="var(--ink-813c2a, #813c2a)"
            strokeWidth="2.3"
          >
            <path d="M-9 -14C-16 -44 17 -44 11 -13C39 -30 45 4 16 6C45 27 8 43 3 15C-7 46 -40 26 -14 7C-43 7 -35 -27 -9 -14Z" />
          </g>
          <circle r="10" fill="var(--ink-ffdb4d, #ffdb4d)" />
          <circle r="5" fill="var(--ink-fff5ae, #fff5ae)" />
        </g>
        <g id={`${idPrefix}frontleaf`}>
          <path
            d="M0 0Q25 -155 193 -166Q171 -131 132 -108L94 -103L115 -94Q72 -69 51 -39Z"
            fill="var(--ink-207661, #207661)"
            stroke="var(--ink-134e4a, #134e4a)"
            strokeWidth="4"
          />
          <path
            d="M1 -1Q55 -127 191 -165Q38 -164 1 -1"
            fill="var(--ink-45ad78, #45ad78)"
          />
          <path
            d="M2 -2Q53 -109 158 -149"
            stroke="var(--ink-15564b, #15564b)"
            fill="none"
            strokeWidth="4"
          />
        </g>
        <g id={`${idPrefix}shore`}>
          <use href={`#${idPrefix}frontleaf`} transform="rotate(-40) scale(1.1)" />
          <use href={`#${idPrefix}frontleaf`} transform="rotate(-9)" />
          <use href={`#${idPrefix}frontleaf`} transform="rotate(26) scale(1.15)" />
          <use href={`#${idPrefix}flower`} transform="translate(53 -66) rotate(-25) scale(1.1)" />
          <use href={`#${idPrefix}flower`} transform="translate(110 -37) scale(.61)" />
        </g>
        <path
          id={`${idPrefix}heart`}
          d="M0 22C-8 16 -34 -2 -22 -17Q-12 -28 0 -14Q12 -28 22 -17C34 -2 8 16 0 22Z"
          fill="#ff5077"
          stroke="#a12a4e"
          strokeWidth="4"
        />
        <path
          id={`${idPrefix}star`}
          d="M0 -26L8 -9L26 -7L13 6L16 24L0 15L-16 24L-13 6L-26 -7L-8 -9Z"
          fill="#ffdf51"
          stroke="#b1621b"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </defs>
    </svg>
  );
});

export const CapaIslandStage = forwardRef<CapaIslandHandle, CapaIslandStageProps>(
  function CapaIslandStage({ brandName, locale, isNight, onToggleTheme, children }, ref) {
    const rawId = useId();
    const idPrefix = `${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}_`;

    const [soundOn, setSoundOn] = useState(false);
    const [stride, setStride] = useState(24);

    const rootRef = useRef<HTMLElement | null>(null);
    const speechSpanRef = useRef<HTMLSpanElement | null>(null);
    const stageRef = useRef<HTMLDivElement | null>(null);
    const islandRef = useRef<HTMLDivElement | null>(null);
    const sceneRef = useRef<SVGSVGElement | null>(null);
    const tiltRef = useRef<SVGGElement | null>(null);
    const bobRef = useRef<SVGGElement | null>(null);
    const bodyRef = useRef<SVGGElement | null>(null);
    const earLRef = useRef<SVGGElement | null>(null);
    const earRRef = useRef<SVGGElement | null>(null);
    const trunkRef = useRef<SVGGElement | null>(null);
    const houseRef = useRef<SVGGElement | null>(null);
    const houseWindowRef = useRef<SVGGElement | null>(null);
    const flagRef = useRef<SVGPathElement | null>(null);
    const treasureRef = useRef<SVGGElement | null>(null);
    const haloRef = useRef<SVGGElement | null>(null);
    const gazeRef = useRef<SVGGElement | null>(null);
    const faceRef = useRef<SVGGElement | null>(null);
    const blushRef = useRef<SVGGElement | null>(null);
    const leftEyeRef = useRef<SVGGElement | null>(null);
    const rightEyeRef = useRef<SVGGElement | null>(null);
    const bridgeRef = useRef<SVGGElement | null>(null);
    const browsRef = useRef<SVGPathElement | null>(null);
    const mouthRef = useRef<SVGGElement | null>(null);
    const sprayRef = useRef<SVGGElement | null>(null);

    const sceneRefsRef = useRef<SceneRefs>({
      stageRef,
      islandRef,
      sceneRef,
      tiltRef,
      bobRef,
      bodyRef,
      earLRef,
      earRRef,
      trunkRef,
      houseRef,
      houseWindowRef,
      flagRef,
      treasureRef,
      haloRef,
      gazeRef,
      faceRef,
      blushRef,
      leftEyeRef,
      rightEyeRef,
      bridgeRef,
      browsRef,
      mouthRef,
      sprayRef,
    });

    const localeRef = useRef<Locale>(locale);
    localeRef.current = locale;

    const soundOnRef = useRef(false);
    soundOnRef.current = soundOn;

    const engineApiRef = useRef<{
      notifyAuth: (event: CapaAuthEvent) => void;
      toggleSound: () => Promise<void>;
      onThemeChanged: (nextNight: boolean) => void;
    } | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        notifyAuth(event: CapaAuthEvent) {
          engineApiRef.current?.notifyAuth(event);
        },
      }),
      []
    );

    useEffect(() => {
      const rootEl = rootRef.current;
      const stageEl = stageRef.current;
      const islandEl = islandRef.current;
      const sceneEl = sceneRef.current;
      const tiltEl = tiltRef.current;
      const bobEl = bobRef.current;
      const bodyEl = bodyRef.current;
      const earLEl = earLRef.current;
      const earREl = earRRef.current;
      const trunkEl = trunkRef.current;
      const houseEl = houseRef.current;
      const houseWindowEl = houseWindowRef.current;
      const flagEl = flagRef.current;
      const treasureEl = treasureRef.current;
      const haloEl = haloRef.current;
      const gazeEl = gazeRef.current;
      const faceEl = faceRef.current;
      const blushEl = blushRef.current;
      const leftEyeEl = leftEyeRef.current;
      const rightEyeEl = rightEyeRef.current;
      const bridgeEl = bridgeRef.current;
      const browsEl = browsRef.current;
      const mouthEl = mouthRef.current;
      const sprayEl = sprayRef.current;
      const speechSpanEl = speechSpanRef.current;

      if (
        !rootEl ||
        !stageEl ||
        !islandEl ||
        !sceneEl ||
        !tiltEl ||
        !bobEl ||
        !bodyEl ||
        !earLEl ||
        !earREl ||
        !trunkEl ||
        !houseEl ||
        !houseWindowEl ||
        !flagEl ||
        !treasureEl ||
        !haloEl ||
        !gazeEl ||
        !faceEl ||
        !blushEl ||
        !leftEyeEl ||
        !rightEyeEl ||
        !bridgeEl ||
        !browsEl ||
        !mouthEl ||
        !sprayEl ||
        !speechSpanEl
      ) {
        return;
      }

      const light = detectLowEndDevice();
      setStride(light ? 24 : 16);

      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
      const faces = buildCapaFaces(idPrefix);
      const parts: SVGGElement[] = [leftEyeEl, rightEyeEl, mouthEl, bridgeEl];
      const movingParts: SVGGElement[] = [bobEl, trunkEl, earLEl, earREl];
      const effects = new WeakMap<Element, Animation>();
      const activeDrops = new Set<Animation>();
      const motionStarts = new Map<Element, string>();
      const voices = new Set<OscillatorNode>();

      let seed = 14;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };

      let disposed = false;
      let audio: AudioContext | null = null;
      let master: GainNode | null = null;
      let transition = 0;
      let current: CapaPoseIndex = 0;
      let serial = 0;
      let taps: number[] = [];
      let resetTimer: number | null = null;
      let blinkInterval: number | null = null;
      let due = 0;
      let remaining = 0;
      let frame = 0;
      let measureFrame = 0;
      let prev = 0;
      let rocking: Animation | null = null;
      let pausedAnims: Animation[] = [];
      let pointer: { x: number; y: number } | null = null;
      let box = stageEl.getBoundingClientRect();
      let passwordActive = false;

      const motors = [
        { x: 0, v: 0, to: 0 },
        { x: 0, v: 0, to: 0 },
        { x: 0, v: 0, to: 0 },
      ];

      const getLines = () => getCapaDialogues(localeRef.current, new Date().getHours());

      const playEffect = (
        el: Element,
        frames: Keyframe[] | PropertyIndexedKeyframes,
        options: KeyframeAnimationOptions
      ): Animation => {
        effects.get(el)?.cancel();
        const anim = el.animate(frames, options);
        effects.set(el, anim);
        return anim;
      };

      const speak = (text: string) => {
        speechSpanEl.textContent = text;
        if (!reduce.matches) {
          playEffect(
            speechSpanEl,
            [
              { opacity: 0.25, transform: "translateY(5px) scale(.96)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 245, easing: "ease-out" }
          );
        }
      };

      const chime = (n: CapaPoseIndex = 0) => {
        if (!audio || !master || document.hidden || !soundOnRef.current) return;
        const tune = CAPA_AUDIO_TUNES[n] ?? [392, 523];
        tune.forEach((hz, i) => {
          if (!audio || !master || voices.size >= 16) return;
          const osc = audio.createOscillator();
          const gain = audio.createGain();
          const t = audio.currentTime + (n === 7 ? 0.095 : 0.075) * i;
          voices.add(osc);
          osc.onended = () => {
            voices.delete(osc);
            osc.disconnect();
            gain.disconnect();
          };
          osc.frequency.value = hz;
          gain.gain.setValueAtTime(0.00001, t);
          gain.gain.exponentialRampToValueAtTime(n === 6 ? 0.024 : 0.045, t + 0.018);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);
          osc.connect(gain).connect(master);
          osc.start(t);
          osc.stop(t + 0.48);
        });
      };

      // Cache detached SVG children per slot so identical eyes never share a node.
      const slots = [...parts, haloEl].map((el) => {
        const cache = new Map<string, ChildNode[]>();
        let previous: string | undefined;
        return (markup: string) => {
          if (previous === markup) return;
          previous = markup;
          const nodes = cache.get(markup);
          if (nodes) el.replaceChildren(...nodes);
          else if (!markup) el.replaceChildren();
          else {
            el.innerHTML = markup;
            cache.set(markup, Array.from(el.childNodes));
          }
        };
      });
      const applyPose = (n: CapaPoseIndex) => {
        const anim = reduce.matches ? "" : n === 3 ? CAPA_PULSE_SMIL : n === 8 ? CAPA_SPIN_SMIL : "";
        parts.forEach((_, i) => {
          const path = faces[n][i] ?? "";
          slots[i](i < 2 && anim ? `<g>${path}${anim}</g>` : path);
        });
        browsEl.setAttribute("transform", n === 4 ? "translate(0 -18)" : "translate(0 0)");
        slots[parts.length](n === 8 ? buildDizzyHaloMarkup(idPrefix, reduce.matches) : "");
        faceEl.dataset.pose = String(n);
      };

      const snapshot = (el: Element) => {
        const anim = effects.get(el);
        if (!anim || anim.playState === "idle" || anim.playState === "finished") {
          return { transform: "none", opacity: "1" };
        }
        const computed = getComputedStyle(el);
        return { transform: computed.transform, opacity: computed.opacity };
      };

      const squash = (
        el: Element,
        idx: number,
        out: boolean,
        start?: { transform: string; opacity: string }
      ) => {
        const closed = { opacity: 0, transform: idx === 2 ? "scale(.5)" : "scaleY(.1)" };
        const open = { opacity: 1, transform: "scale(1)" };
        const frames: Keyframe[] = out
          ? [start ?? { transform: "none", opacity: 1 }, closed]
          : [
              closed,
              { opacity: 1, transform: idx === 2 ? "scale(1.07)" : "scaleY(1.06)", offset: 0.58 },
              open,
            ];
        return playEffect(el, frames, {
          duration: out ? 125 : 255,
          easing: out ? "cubic-bezier(.53,.03,.89,.48)" : "cubic-bezier(.2,.68,.36,1)",
          fill: out ? "forwards" : "none",
        });
      };

      const express = (n: CapaPoseIndex) => {
        current = n;
        const seq = ++transition;
        // Capture interrupted motion before settle() or any DOM writes.
        const animatedParts = bridgeEl.hasChildNodes() || faces[n][3] ? parts : parts.slice(0, 3);
        const starts = reduce.matches ? [] : animatedParts.map(snapshot);
        settle();
        blushEl.style.opacity = String(CAPA_BLUSH_OPACITY[n]);
        if (reduce.matches) {
          parts.forEach((el) => effects.get(el)?.cancel());
          applyPose(n);
          return;
        }
        const closing = animatedParts.map((el, i) => squash(el, i, true, starts[i]));
        closing[0].onfinish = () => {
          if (disposed || seq !== transition) return;
          applyPose(n);
          animatedParts.forEach((el, i) => squash(el, i, false));
        };
      };

      const blink = () => {
        if (reduce.matches || current !== 0 || effects.get(leftEyeEl)?.playState === "running") {
          return;
        }
        for (const el of [leftEyeEl, rightEyeEl]) {
          playEffect(
            el,
            [
              { transform: "scaleY(1)" },
              { transform: "scaleY(.09)", offset: 0.44 },
              { transform: "scaleY(.09)", offset: 0.55 },
              { transform: "scaleY(1)" },
            ],
            { duration: 195, easing: "ease-in-out" }
          );
        }
      };

      const follow = (now: number) => {
        if (disposed) return;
        const dt = Math.min(0.05, Math.max(0, (now - prev) / 1000));
        prev = now;
        let more = false;
        for (const [i, m] of motors.entries()) {
          const k = i === 2 ? 11 : 19;
          const dist = m.x - m.to;
          const q = m.v + k * dist;
          const d = Math.exp(-k * dt);
          m.x = m.to + (dist + q * dt) * d;
          m.v = (m.v - k * q * dt) * d;
          if (Math.abs(m.x - m.to) + Math.abs(m.v) > 0.002) {
            more = true;
          } else {
            m.x = m.to;
            m.v = 0;
          }
        }
        gazeEl.style.transform = `translate(${motors[0].x}px,${motors[1].x}px)`;
        tiltEl.style.transform = `rotate(${clamp(motors[2].x, 2.2)}deg)`;
        frame = more ? requestAnimationFrame(follow) : 0;
      };

      const aim = () => {
        if (disposed || reduce.matches || document.hidden || box.width <= 0 || box.height <= 0) {
          return;
        }
        const x = pointer ? (pointer.x - box.left) / box.width - 0.5 : 0;
        const y = pointer ? (pointer.y - box.top) / box.height - 474 / 800 : 0;
        motors[0].to = clamp(x * 85, 39);
        motors[1].to = clamp(y * 40, 24);
        motors[2].to = rocking ? 0 : clamp(x * 7, 2.2);
        if (!frame) {
          prev = performance.now();
          frame = requestAnimationFrame(follow);
        }
      };

      const measure = () => {
        if (disposed) return;
        box = stageEl.getBoundingClientRect();
        aim();
      };

      const queueMeasure = () => {
        if (!measureFrame && !document.hidden && !disposed) {
          measureFrame = requestAnimationFrame(() => {
            measureFrame = 0;
            measure();
          });
        }
      };

      const settle = () => {
        if (!rocking) return;
        if (rocking.playState === "finished") {
          motors[2].x = 0;
        } else {
          const m = new DOMMatrixReadOnly(getComputedStyle(tiltEl).transform);
          motors[2].x = clamp((Math.atan2(m.b, m.a) * 180) / Math.PI, 2.2);
        }
        motors[2].v = 0;
        tiltEl.style.transform = `rotate(${motors[2].x}deg)`;
        rocking.cancel();
        rocking = null;
        aim();
      };

      const wiggle = (el: Element, frames: string[], duration: number) => {
        const start = motionStarts.get(el) || "none";
        playEffect(
          el,
          [start, ...frames, "none"].map((transform) => ({ transform, easing: "ease-in-out" })),
          { duration }
        );
      };

      const bounce = (n: CapaPoseIndex) => {
        if (reduce.matches) return;
        const y = n === 4 ? 20 : n === 6 ? 10 : 13;
        const down = `translateY(${y}px) scale(1.035,${n === 4 ? 0.91 : 0.95})`;
        const up = `translateY(${n === 4 ? -16 : -7}px) scale(.99,1.025)`;
        wiggle(
          bobEl,
          n === 2 || n === 7 ? [up, down, up] : [down, up, "translateY(3px)"],
          n === 6 ? 610 : 740
        );
        if (n === 8) {
          const anim = tiltEl.animate(
            [motors[2].x, -2.8, 2.8, -2.8, 2.8, -1.4, 0].map((r) => ({
              transform: `rotate(${r}deg)`,
              easing: "ease-in-out",
            })),
            { duration: 1700 }
          );
          rocking = anim;
          aim();
          anim.onfinish = () => {
            if (!disposed && rocking === anim) settle();
          };
        }
      };

      // Invisible between bursts. Only the active animations override opacity.
      const makeParticle = (tag: "ellipse" | "use") => {
        const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
        el.setAttribute("opacity", "0");
        sprayEl.append(el);
        return el;
      };
      const sides = [-1, 1].map((s) => ({
        s,
        drops: Array.from({ length: light ? 3 : 4 }, (_, j) => {
          const drop = makeParticle("ellipse");
          drop.setAttribute("rx", String(5 + rand() * 6));
          drop.setAttribute("ry", String(9 + rand() * 9));
          drop.setAttribute("fill", j % 2 ? "#a8faff" : "#fffdf1");
          return drop;
        }),
        symbols: Array.from({ length: light ? 1 : 2 }, () => makeParticle("use")),
      }));

      const clearSpray = () => {
        for (const a of activeDrops) a.cancel();
        activeDrops.clear();
      };

      type ParticlePath = (t: number) => [number, number, number, number];
      const spawnParticle = (
        el: SVGElement,
        duration: number,
        delay: number,
        pathFn: ParticlePath
      ) => {
        const steps = 4;
        const keys: Keyframe[] = Array.from({ length: steps + 1 }, (_, i) => {
          const t = i / steps;
          const [x, y, r, s] = pathFn(t);
          return {
            transform: `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`,
            opacity: Math.min(1, 7 * t, 5 * (1 - t)),
          };
        });
        const anim = el.animate(keys, { duration, delay });
        activeDrops.add(anim);
        anim.onfinish = () => activeDrops.delete(anim);
      };

      const launchSymbol = (
        el: SVGElement,
        symbol: string,
        duration: number,
        delay: number,
        path: ParticlePath
      ) => {
        const href = "#" + idPrefix + symbol;
        if (el.getAttribute("href") !== href) el.setAttribute("href", href);
        spawnParticle(el, duration, delay, path);
      };

      const splash = (n: CapaPoseIndex) => {
        clearSpray();
        chime(n);
        if (reduce.matches) return;
        wiggle(trunkEl, ["rotate(-4deg)", "rotate(3deg)"], 740);
        for (const { s, drops, symbols } of sides) {
          wiggle(
            s < 0 ? earLEl : earREl,
            [`rotate(${s * 10}deg)`, `rotate(${-s * 5}deg)`],
            540
          );
          const count = n === 4 ? drops.length : drops.length - 1;
          for (let j = 0; j < count; j++) {
            const x = 500 + s * (320 + rand() * 74);
            const dx = s * (29 + rand() * 80);
            const h = (55 + rand() * 100) * (n === 4 ? 1.55 : n === 6 ? 0.48 : 1);
            spawnParticle(
              drops[j],
              500 + rand() * 380,
              70 + rand() * 100,
              (t) => [
                x + dx * t,
                660 - 4 * h * t * (1 - t),
                s * (18 + 60 * t),
                0.4 + Math.sin(t * Math.PI) * 0.7,
              ]
            );
          }
          if (n === 2 || n === 3 || n === 5) {
            for (let j = 0; j < symbols.length; j++) {
              const symbol = n === 3 ? "heart" : n === 5 && j === symbols.length - 1 ? "gold" : "star";
              launchSymbol(symbols[j], symbol, 1150, j * 130, (t) => [
                500 + s * (320 + j * 48 + 34 * Math.sin(5 * t)),
                470 - j * 46 - 220 * t,
                s * (t - 0.5) * 50,
                0.42 + 0.48 * Math.sin(Math.PI * t),
              ]);
            }
          }
        }
        if (n === 7) {
          launchSymbol(sides[0].symbols[0], "gold", 990, 110, (t) => [
            674 - 236 * t,
            232 - 676 * t * (1 - t) + 17 * t,
            340 * t,
            0.95 * Math.sin(Math.PI * t),
          ]);
        }
      };

      const scheduleReset = (delay: number) => {
        if (resetTimer !== null) {
          window.clearTimeout(resetTimer);
          resetTimer = null;
        }
        remaining = delay;
        if (delay && !document.hidden) {
          due = performance.now() + delay;
          resetTimer = window.setTimeout(rest, delay);
        }
      };

      const rest = () => {
        if (disposed) return;
        scheduleReset(0);
        express(0);
        speak(getLines().defaultGreeting);
      };

      const react = (
        n: CapaPoseIndex,
        text?: string,
        duration = 2800,
        play = true
      ) => {
        if (disposed || document.hidden) return;
        if (!reduce.matches) {
          for (const el of movingParts) {
            motionStarts.set(el, snapshot(el).transform);
          }
        }
        express(n);
        speak(text ?? getLines().poseLines[n]);
        scheduleReset(duration);
        if (play) {
          bounce(n);
          splash(n);
        }
      };

      const visitHouse = () => {
        react(3, getLines().houseVisit);
        if (reduce.matches) return;
        playEffect(
          houseWindowEl,
          [{ fill: "#ffbd4f" }, { fill: "#fffde4" }, { fill: "#ffca5c" }],
          { duration: 430, iterations: 3 }
        );
        playEffect(
          flagEl,
          ["rotate(0)", "rotate(-12deg) scaleX(.73)", "rotate(9deg)", "rotate(0)"].map(
            (transform) => ({ transform })
          ),
          { duration: 390, iterations: 3 }
        );
      };

      const nextCycle = () => {
        const now = performance.now();
        taps = taps.filter((t) => now - t <= 2000).slice(-5);
        taps.push(now);
        if (taps.length === 6 && current === 8) {
          scheduleReset(2800);
          return;
        }
        const poseIndex = (taps.length >= 6 ? 8 : (serial++ % 7) + 1) as CapaPoseIndex;
        react(poseIndex);
      };

      const activateTarget = (target: EventTarget | null) => {
        if (!(target instanceof Node)) return;
        if (houseEl.contains(target)) visitHouse();
        else if (treasureEl.contains(target)) react(7);
        else nextCycle();
      };

      const handleIslandClick = (e: MouseEvent) => activateTarget(e.target);
      const handleBodyKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (!e.repeat) activateTarget(e.target);
        }
      };
      const handleBodyPointerEnter = (e: PointerEvent) => {
        if (e.pointerType === "mouse" && current === 0 && !passwordActive) {
          react(9, getLines().poseLines[9], 1300, false);
        }
      };

      const handlePointerMove = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        pointer = { x: e.clientX, y: e.clientY };
        aim();
      };
      const handlePointerLeave = () => {
        pointer = null;
        aim();
      };

      const stopSpring = () => {
        if (frame) {
          cancelAnimationFrame(frame);
          frame = 0;
        }
      };

      const syncVisibility = () => {
        if (blinkInterval !== null) {
          window.clearInterval(blinkInterval);
          blinkInterval = null;
        }
        rootEl.classList.toggle(styles.paused, document.hidden);
        if (document.hidden) {
          if (remaining) remaining = Math.max(1, due - performance.now());
          if (measureFrame) {
            cancelAnimationFrame(measureFrame);
            measureFrame = 0;
          }
          if (resetTimer !== null) {
            window.clearTimeout(resetTimer);
            resetTimer = null;
          }
          stopSpring();
          taps = [];
          pausedAnims = rootEl
            .getAnimations({ subtree: true })
            .filter((a) => a.playState === "running" && !(a instanceof CSSAnimation));
          pausedAnims.forEach((a) => a.pause());
          sceneEl.pauseAnimations();
          void audio?.suspend();
        } else {
          pausedAnims.forEach((a) => {
            if (a.playState === "paused") a.play();
          });
          pausedAnims = [];
          if (!reduce.matches) {
            sceneEl.unpauseAnimations();
            blinkInterval = window.setInterval(blink, 4400);
          }
          if (soundOnRef.current) void audio?.resume();
          if (remaining) scheduleReset(remaining);
          measure();
        }
      };

      const handleReduceChange = () => {
        if (reduce.matches) {
          stopSpring();
          rocking = null;
          rootEl.getAnimations({ subtree: true }).forEach((a) => a.cancel());
          clearSpray();
          motors.forEach((m) => {
            m.x = 0;
            m.v = 0;
            m.to = 0;
          });
          tiltEl.style.transform = "none";
          gazeEl.style.transform = "none";
        }
        express(current);
        syncVisibility();
      };

      engineApiRef.current = {
        notifyAuth(event: CapaAuthEvent) {
          const d = getLines();
          switch (event) {
            case "emailFocus":
              passwordActive = false;
              react(1, d.auth.emailFocus, 0, false);
              break;
            case "passwordFocus":
              passwordActive = true;
              react(6, d.auth.passwordFocus, 0, false);
              bounce(6);
              break;
            case "passwordReveal":
              passwordActive = true;
              react(9, d.auth.passwordReveal, 0, false);
              break;
            case "blur":
              passwordActive = false;
              rest();
              break;
            case "modeLogin":
              passwordActive = false;
              react(1, d.auth.modeLogin, 2800, true);
              break;
            case "modeRegister":
              passwordActive = false;
              react(5, d.auth.modeRegister, 2800, true);
              break;
            case "modeForgot":
              passwordActive = false;
              react(3, d.auth.modeForgot, 2800, false);
              break;
            case "submitHover":
              if (!passwordActive) {
                react(2, d.auth.submitHover, 1700, false);
              }
              break;
            case "submitError":
              passwordActive = false;
              react(4, d.auth.submitError, 3200, true);
              break;
            case "googleBusy":
              passwordActive = false;
              react(2, d.auth.googleBusy, 3200, true);
              break;
            case "forgotSent":
              passwordActive = false;
              react(7, d.auth.forgotSent, 3600, true);
              break;
          }
        },
        async toggleSound() {
          const nextOn = !soundOnRef.current;
          try {
            if (!audio) {
              const AudioCtx = window.AudioContext;
              audio = new AudioCtx();
              master = audio.createGain();
              master.connect(audio.destination);
            }
            if (nextOn) await audio.resume();
            master?.gain.setTargetAtTime(nextOn ? 1 : 0, audio.currentTime, 0.012);
          } catch {
            speak(getLines().audioUnavailable);
            return;
          }
          soundOnRef.current = nextOn;
          setSoundOn(nextOn);
          if (nextOn) chime(0);
        },
        onThemeChanged(nextNight: boolean) {
          const d = getLines();
          speak(nextNight ? d.themeNight : d.themeDay);
          chime(0);
        },
      };

      const resizeObserver = new ResizeObserver(measure);
      resizeObserver.observe(stageEl);

      islandEl.addEventListener("click", handleIslandClick);
      bodyEl.addEventListener("keydown", handleBodyKeyDown);
      bodyEl.addEventListener("pointerenter", handleBodyPointerEnter);
      window.addEventListener("resize", queueMeasure);
      window.addEventListener("scroll", queueMeasure, { passive: true });
      stageEl.addEventListener("transitionend", queueMeasure);
      document.addEventListener("pointermove", handlePointerMove);
      document.documentElement.addEventListener("pointerleave", handlePointerLeave);
      document.addEventListener("visibilitychange", syncVisibility);
      reduce.addEventListener("change", handleReduceChange);

      applyPose(0);
      speak(getLines().defaultGreeting);
      syncVisibility();

      return () => {
        disposed = true;
        engineApiRef.current = null;
        stopSpring();
        if (measureFrame) cancelAnimationFrame(measureFrame);
        if (resetTimer !== null) window.clearTimeout(resetTimer);
        if (blinkInterval !== null) window.clearInterval(blinkInterval);
        resizeObserver.disconnect();
        islandEl.removeEventListener("click", handleIslandClick);
        bodyEl.removeEventListener("keydown", handleBodyKeyDown);
        bodyEl.removeEventListener("pointerenter", handleBodyPointerEnter);
        window.removeEventListener("resize", queueMeasure);
        window.removeEventListener("scroll", queueMeasure);
        stageEl.removeEventListener("transitionend", queueMeasure);
        document.removeEventListener("pointermove", handlePointerMove);
        document.documentElement.removeEventListener("pointerleave", handlePointerLeave);
        document.removeEventListener("visibilitychange", syncVisibility);
        reduce.removeEventListener("change", handleReduceChange);
        clearSpray();
        sprayEl.replaceChildren();
        rocking?.cancel();
        rootEl.getAnimations({ subtree: true }).forEach((a) => a.cancel());
        voices.forEach((osc) => {
          try {
            osc.stop();
            osc.disconnect();
          } catch {
            // Oscillator may already be stopped
          }
        });
        voices.clear();
        if (audio) {
          void audio.close().catch(() => {});
          audio = null;
          master = null;
        }
      };
    }, [idPrefix]);

    // Refresh greeting smoothly when user switches app language while idle
    useEffect(() => {
      if (speechSpanRef.current && faceRef.current?.dataset.pose === "0") {
        speechSpanRef.current.textContent = getCapaDialogues(
          locale,
          new Date().getHours()
        ).defaultGreeting;
      }
    }, [locale]);

    const handleToggleSound = useCallback(() => {
      void engineApiRef.current?.toggleSound();
    }, []);

    const handleToggleTheme = useCallback(() => {
      const nextNight = !isNight;
      onToggleTheme();
      engineApiRef.current?.onThemeChanged(nextNight);
    }, [isNight, onToggleTheme]);

    const uiText = getCapaDialogues(locale).ui;

    return (
      <main
        ref={rootRef}
        className={isNight ? `${styles.root} ${styles.night}` : styles.root}
      >
        <CapaIslandDefs idPrefix={idPrefix} />
        <CapaIslandBackdrop idPrefix={idPrefix} stride={stride} />

        <header className={styles.header}>
          <div className={styles.logo}>
            <svg viewBox="0 0 66 56" aria-hidden="true">
              <g stroke="#492d1d" strokeWidth="4" strokeLinejoin="round">
                <path
                  d="M34 17Q17 18 17 4Q29 3 33 11Q36 1 50 3Q50 15 34 17Z"
                  fill="#94de59"
                />
                <circle cx="13" cy="23" r="8" fill="#e38143" />
                <circle cx="53" cy="23" r="8" fill="#e38143" />
                <path d="M4 39C4 7 61 6 62 39C62 58 4 58 4 39Z" fill="#ffb16d" />
              </g>
              <g fill="#41281b">
                <circle cx="19" cy="34" r="3" />
                <circle cx="47" cy="34" r="3" />
              </g>
              <path
                d="M30 36L33 38L36 36M33 38V42Q28 46 26 42M33 42Q38 46 40 42"
                stroke="#492d1d"
                strokeWidth="3"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
            <span>{brandName}</span>
          </div>

          <nav className={styles.nav} aria-label={uiText.controlsAria}>
            <button
              type="button"
              className={styles.navBtn}
              onClick={handleToggleSound}
              aria-pressed={soundOn}
              aria-label={soundOn ? uiText.soundOn : uiText.soundOff}
              title={soundOn ? uiText.soundOn : uiText.soundOff}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 9H7L13 4V20L7 15H3Z" fill="#ffc85f" />
                <path
                  d={
                    soundOn
                      ? "M17 9Q20 12 17 15M20 6Q25 12 20 18"
                      : "M17 10L22 15M22 10L17 15"
                  }
                />
              </svg>
            </button>

            <button
              type="button"
              className={styles.navBtn}
              onClick={handleToggleTheme}
              aria-pressed={isNight}
              aria-label={isNight ? uiText.toDay : uiText.toNight}
              title={isNight ? uiText.toDay : uiText.toNight}
            >
              <svg
                viewBox="0 0 24 24"
                fill="#ffd564"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path
                  d={
                    isNight
                      ? "M17 12a5 5 0 1 0-10 0a5 5 0 1 0 10 0 M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"
                      : "M21 14A9.5 9.5 0 0 1 10 3A9.5 9.5 0 1 0 21 14Z"
                  }
                />
              </svg>
            </button>
          </nav>
        </header>

        <div className={styles.authSlot}>{children}</div>

        <CapaIslandSceneSvg
          idPrefix={idPrefix}
          refs={sceneRefsRef.current}
          sceneAria={uiText.sceneAria}
          capaAria={uiText.capaAria}
          houseAria={uiText.houseAria}
          treasureAria={uiText.treasureAria}
        />

        <div className={styles.speech} role="status" aria-live="polite" aria-atomic="true">
          <span ref={speechSpanRef}>{getCapaDialogues(locale).defaultGreeting}</span>
        </div>
      </main>
    );
  }
);
