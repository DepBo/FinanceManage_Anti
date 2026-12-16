"use client";

import { useId } from "react";

export function CapaHeroMascot({
  dark = false,
  className = "h-full w-full",
}: {
  dark?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const furId = `cw-fur-${uid}`;
  const grassId = `cw-grass-${uid}`;
  const leafId = `cw-leaf-${uid}`;
  const goldId = `cw-gold-${uid}`;
  const bushId = `cw-bush-${uid}`;
  const flowerId = `cw-flower-${uid}`;
  const pawId = `cw-paw-${uid}`;

  const sea = dark ? "#1F6D78" : "#57DFD9";
  const wave = dark ? "#53B5BC" : "#91FFF1";
  const foam = dark ? "#D5F6F5" : "#FFFEF1";

  return (
    <svg
      viewBox="0 0 1000 800"
      aria-hidden="true"
      className={className}
      style={{ overflow: "visible" }}
    >
      <defs>
        <linearGradient id={furId} x2="0" y2="1">
          <stop stopColor="#ffca84" />
          <stop offset="0.38" stopColor="#ffac67" />
          <stop offset="1" stopColor="#ee8046" />
        </linearGradient>
        <linearGradient id={grassId} x2="0" y2="1">
          <stop stopColor="#ceee68" />
          <stop offset="1" stopColor="#76c35a" />
        </linearGradient>
        <g id={leafId} stroke="#49321b" strokeWidth="5.5" strokeLinejoin="round">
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
        <g id={goldId} stroke="#74411d" strokeWidth="5">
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
        <g id={bushId} stroke="#4a411e" strokeWidth="5">
          <path
            d="M0 4Q-50 -7 -56 -48Q-22 -50 -6 -21Q-17 -59 8 -76Q27 -60 21 -25Q43 -60 67 -45Q58 -9 12 6Z"
            fill="#4db66b"
          />
          <path d="M7 -50L7 -5M38 -30L10 -3M-35 -32L1 1" stroke="#9de452" strokeWidth="6" />
        </g>
        <g id={flowerId}>
          <g fill="#ff7962" stroke="#813c2a" strokeWidth="2.3">
            <path d="M-9 -14C-16 -44 17 -44 11 -13C39 -30 45 4 16 6C45 27 8 43 3 15C-7 46 -40 26 -14 7C-43 7 -35 -27 -9 -14Z" />
          </g>
          <circle r="10" fill="#ffdb4d" />
          <circle r="5" fill="#fff5ae" />
        </g>
        <g id={pawId}>
          <path d="M177 673C175 576 308 575 309 669Q293 693 242 693Q198 692 177 673Z" />
          <path d="M218 678L221 657M263 677L260 657" fill="none" strokeWidth="7" />
          <path d="M202 633Q214 618 234 617" stroke="#ffd59a" strokeWidth="9" />
          <path d="M149 666Q224 708 328 671" stroke={foam} strokeWidth="10" fill="none" />
        </g>
      </defs>

      <g strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="500" cy="674" rx="459" ry="52" fill="#087d88" opacity="0.48" />
        <ellipse cx="500" cy="671" rx="448" ry="44" fill="none" stroke={wave} strokeWidth="6" />

        <g className="motion-safe:animate-[capaWelcomeFloat_4s_ease-in-out_infinite]">
          <g stroke="#542d20" strokeWidth="10">
            <g>
              <ellipse
                cx="223"
                cy="346"
                rx="77"
                ry="79"
                fill={`url(#${furId})`}
                transform="rotate(-26 223 346)"
              />
              <ellipse cx="225" cy="349" rx="46" ry="49" fill="#bd613c" stroke="none" />
              <path d="M166 330Q180 289 216 287" stroke="#ffe1a0" fill="none" strokeWidth="9" />
            </g>
            <g>
              <ellipse cx="777" cy="346" rx="77" ry="79" fill={`url(#${furId})`} />
              <ellipse cx="775" cy="349" rx="46" ry="49" fill="#bd613c" stroke="none" />
              <path d="M751 293Q780 277 809 299" stroke="#ffe1a0" fill="none" strokeWidth="9" />
            </g>
            <path
              d="M133 665 C106 583 128 476 201 397 Q305 281 499 277 Q698 281 799 397 C875 477 894 588 867 665 Q832 714 500 714 Q163 714 133 665Z"
              fill={`url(#${furId})`}
            />
            <path d="M153 542Q163 480 226 411" stroke="#ffdd9b" strokeWidth="16" fill="none" />
            <path d="M151 573l-1 8" stroke="#ffdd9b" strokeWidth="15" />
            <path
              d="M148 628Q476 716 853 623L855 666Q570 744 150 666Z"
              fill="#d96738"
              opacity="0.38"
              stroke="none"
            />
            <ellipse cx="500" cy="331" rx="230" ry="36" stroke="none" fill="#bb4e27" opacity="0.28" />

            {/* Island on Capa's head */}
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
                fill={`url(#${grassId})`}
                stroke="#456432"
                strokeWidth="5"
              />
              <path
                d="M510 264Q510 284 475 291Q434 302 473 319Q515 326 543 314Q494 305 533 293Q562 277 557 264"
                fill="#ffda85"
                stroke="none"
              />
              <use href={`#${bushId}`} transform="translate(428 253) scale(0.92)" />
              <use href={`#${bushId}`} transform="translate(639 263) scale(1.08)" />

              {/* Cabin */}
              <g transform="translate(451 138)">
                <path d="M110 13V-42" strokeWidth="5" />
                <path d="M111 -43L155 -32L111 -19Z" fill="#ff6855" strokeWidth="4" />
                <path d="M-2 57L76 -3L162 56V128H-2Z" fill="#ffce7b" />
                <path d="M-1 80H161M-1 100H161M-1 118H161" stroke="#e59346" strokeWidth="4" />
                <path
                  d="M-3 63L76 -4L162 58V78L76 19L-2 81Z"
                  fill="#a54524"
                  opacity="0.36"
                  stroke="none"
                />
                <path
                  d="M-20 57L65 -17Q75 -25 87 -17L181 52Q189 62 179 70Q174 76 165 71L76 5L-7 75Q-24 80 -20 57Z"
                  fill="#fb6a42"
                  strokeWidth="7"
                />
                <path d="M-9 59L74 -10 165 53" stroke="#ffac65" fill="none" strokeWidth="5" />
                <path d="M55 128V91A22 22 0 0 1 99 91V128" fill="#995034" strokeWidth="5" />
                <circle cx="87" cy="104" r="4" fill="#ffce53" stroke="none" />
                <g fill={dark ? "#FFE074" : "#fff2ac"} strokeWidth="4.5">
                  <rect x="11" y="77" width="29" height="30" rx="5" />
                  <rect x="116" y="77" width="29" height="30" rx="5" />
                  <circle cx="77" cy="43" r="12" />
                </g>
                <path d="M26 79V105M130 79V105M52 129H104" strokeWidth="4" />
              </g>

              {/* Palm tree */}
              <g>
                <path
                  d="M362 274Q385 151 297 104L309 91Q418 131 401 270Q387 282 362 274Z"
                  fill="#c47a3f"
                  strokeWidth="7"
                />
                <path d="M377 258Q396 159 318 110" fill="none" stroke="#f6b75c" strokeWidth="8" />
                <path
                  d="M371 235L401 231M373 203L396 195M367 173L386 164M349 142L367 133"
                  strokeWidth="5"
                />
                <g transform="translate(300 101)">
                  <use href={`#${leafId}`} transform="rotate(25) scale(0.88)" />
                  <use href={`#${leafId}`} transform="scale(-0.95 0.91) rotate(19)" />
                  <use href={`#${leafId}`} transform="rotate(-19)" />
                  <use href={`#${leafId}`} transform="scale(-1 1) rotate(-12)" />
                  <use href={`#${leafId}`} transform="rotate(-57) scale(0.71)" />
                  <use href={`#${leafId}`} transform="scale(-0.68 0.69) rotate(-57)" />
                  <circle cx="-13" cy="20" r="16" fill="#ac592b" />
                  <circle cx="15" cy="17" r="17" fill="#d68d45" />
                  <circle cx="1" cy="37" r="14" fill="#b56930" />
                </g>
              </g>

              <use href={`#${bushId}`} transform="translate(326 278) scale(0.75)" />
              <use href={`#${bushId}`} transform="translate(403 281) scale(0.52)" />
              <use href={`#${flowerId}`} transform="translate(326 269) scale(0.59)" />
              <use href={`#${flowerId}`} transform="translate(366 284) scale(0.39) rotate(10)" />
              <g transform="translate(674 233) rotate(12)">
                <use href={`#${goldId}`} />
              </g>
              <use href={`#${bushId}`} transform="translate(705 278) scale(0.51)" />
              <use href={`#${flowerId}`} transform="translate(643 274) scale(0.55) rotate(24)" />
              <path d="M325 306l14 3M586 315l25 -4M404 318l6 1" stroke="#d68d42" strokeWidth="5" />
            </g>

            {/* Face */}
            <g stroke="none">
              <ellipse cx="500" cy="548" rx="125" ry="99" fill="#cc713e" />
              <ellipse cx="500" cy="540" rx="124" ry="94" fill="#df8950" />
              <g fill="#ff8261">
                <ellipse cx="273" cy="530" rx="55" ry="31" transform="rotate(-10 273 530)" />
                <ellipse cx="727" cy="530" rx="55" ry="31" transform="rotate(10 727 530)" />
              </g>
              <g stroke="#ffbd94" strokeWidth="9">
                <path d="M259 527l-5 11M280 523l-5 11M720 523l-5 11M741 527l-5 11" />
              </g>
              <g fill="none" stroke="#472519" strokeWidth="9">
                <g transform="translate(335 474) scale(1.25)">
                  <g
                    className="motion-safe:animate-[capaWelcomeBlink_5s_infinite]"
                    style={{ transformBox: "fill-box", transformOrigin: "center" }}
                  >
                    <ellipse rx="18" ry="21" fill="#402219" stroke="none" />
                    <circle cx="-5" cy="-7" r="6.2" fill="white" stroke="none" />
                  </g>
                </g>
                <g transform="translate(665 474) scale(1.25)">
                  <g
                    className="motion-safe:animate-[capaWelcomeBlink_5s_infinite]"
                    style={{ transformBox: "fill-box", transformOrigin: "center" }}
                  >
                    <ellipse rx="18" ry="21" fill="#402219" stroke="none" />
                    <circle cx="-5" cy="-7" r="6.2" fill="white" stroke="none" />
                  </g>
                </g>
                <path d="M303 411Q318 398 338 403M662 403Q682 398 697 411" strokeWidth="10" />
                <path
                  d="M462 502Q457 491 469 494Q501 505 531 494Q544 491 538 502L509 522Q500 528 491 522Z"
                  fill="#472519"
                  strokeWidth="4"
                />
                <path d="M500 518V548" strokeWidth="11" />
                <g transform="translate(500 552)">
                  <path d="M-55 -2 C-52 20 -18 29 0 -4 C18 29 52 20 55 -2" strokeWidth="11" />
                </g>
              </g>
            </g>
          </g>
        </g>

        {/* Waterline */}
        <g>
          <path
            d="M64 662Q89 640 145 649Q226 665 309 652T481 657T645 657T819 652Q921 639 943 667Q933 706 771 717Q521 752 245 719Q96 707 64 662Z"
            fill={sea}
          />
          <path
            d="M77 657Q104 641 149 650Q230 665 309 652T481 657T645 657T819 652Q903 639 931 657"
            fill="none"
            stroke={foam}
            strokeWidth="12"
          />
          <path
            d="M92 678Q201 707 330 682M664 679Q798 703 917 675M375 691q50 7 81 1M485 721q86 3 150 -7"
            fill="none"
            stroke={wave}
            strokeWidth="8"
          />
        </g>

        {/* Paws */}
        <g stroke="#562c1c" strokeWidth="9" fill={`url(#${furId})`}>
          <use href={`#${pawId}`} />
          <use href={`#${pawId}`} transform="translate(1000 0) scale(-1 1)" />
        </g>
      </g>
    </svg>
  );
}

export function WelcomeScenery({ dark = false }: { dark?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const cloudId = `ws-cl-${uid}`;
  const frontLeafId = `ws-fl-${uid}`;
  const flowerId = `ws-fw-${uid}`;
  const shoreId = `ws-sh-${uid}`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{
        background: dark
          ? "linear-gradient(#1B2542, #2B3960 68%, #1C5C68 68%, #0E3744)"
          : "linear-gradient(#8CDEF7, #FFFAD4 68%, #4DDBD9 68%, #0D9BAB)",
      }}
    >
      <svg width="0" height="0" className="absolute">
        <defs>
          <g id={cloudId}>
            <path
              d="M8 90C-8 90 5 67 28 67C33 45 52 41 67 48C69 5 138 -4 148 44C165 35 190 43 195 62C230 55 244 74 234 82Q271 85 267 90Z"
              fill={dark ? "#3D4E76" : "#fffef1"}
            />
            <path
              d="M15 90Q71 72 153 80Q216 75 267 90Z"
              fill={dark ? "#2E3D61" : "#e3f7fc"}
            />
          </g>
          <g id={frontLeafId}>
            <path
              d="M0 0Q25 -155 193 -166Q171 -131 132 -108L94 -103L115 -94Q72 -69 51 -39Z"
              fill={dark ? "#164A42" : "#207661"}
              stroke={dark ? "#0B2929" : "#134e4a"}
              strokeWidth="4"
            />
            <path
              d="M1 -1Q55 -127 191 -165Q38 -164 1 -1"
              fill={dark ? "#246B54" : "#45ad78"}
            />
            <path
              d="M2 -2Q53 -109 158 -149"
              stroke={dark ? "#0D3530" : "#15564b"}
              fill="none"
              strokeWidth="4"
            />
          </g>
          <g id={flowerId}>
            <g fill="#ff7962" stroke="#813c2a" strokeWidth="2.3">
              <path d="M-9 -14C-16 -44 17 -44 11 -13C39 -30 45 4 16 6C45 27 8 43 3 15C-7 46 -40 26 -14 7C-43 7 -35 -27 -9 -14Z" />
            </g>
            <circle r="10" fill="#ffdb4d" />
            <circle r="5" fill="#fff5ae" />
          </g>
          <g id={shoreId}>
            <use href={`#${frontLeafId}`} transform="rotate(-40) scale(1.1)" />
            <use href={`#${frontLeafId}`} transform="rotate(-9)" />
            <use href={`#${frontLeafId}`} transform="rotate(26) scale(1.15)" />
            <use href={`#${flowerId}`} transform="translate(53 -66) rotate(-25) scale(1.1)" />
            <use href={`#${flowerId}`} transform="translate(110 -37) scale(0.61)" />
          </g>
        </defs>
      </svg>

      {/* Sun / Moon */}
      <div
        className="absolute left-[13%] top-[17%] rounded-full"
        style={{
          width: "min(10vw, 128px)",
          height: "min(10vw, 128px)",
          background: dark ? "#FFF3B0" : "#FFDC77",
          boxShadow: dark
            ? "0 0 0 12px rgba(255,243,176,0.18), 0 0 0 28px rgba(255,243,176,0.08)"
            : "0 0 0 13px rgba(255,250,207,0.4), 0 0 0 29px rgba(255,250,207,0.27)",
        }}
      />

      {/* Clouds */}
      <svg
        viewBox="0 0 270 100"
        className="absolute left-[-4%] top-[28%] w-[29%] max-w-[340px] motion-safe:animate-[capaCloudDrift_15s_ease-in-out_infinite_alternate]"
      >
        <use href={`#${cloudId}`} />
      </svg>
      <svg
        viewBox="0 0 270 100"
        className="absolute right-[-6%] top-[20%] w-[29%] max-w-[340px] motion-safe:animate-[capaCloudDrift_18s_ease-in-out_infinite_alternate-reverse]"
      >
        <use href={`#${cloudId}`} />
      </svg>

      {/* Distant Hills & Birds */}
      <svg
        viewBox="0 0 1440 560"
        preserveAspectRatio="none"
        className="absolute left-0 top-[3%] h-[65%] w-full"
      >
        <path
          d="M0 480Q53 425 121 490Q213 400 289 494Q355 419 450 521L1061 545Q1153 452 1218 516Q1335 407 1396 472L1440 445V560H0Z"
          fill={dark ? "#294D5C" : "#89d3bf"}
        />
        <path
          d="M0 493Q67 455 143 529Q182 504 278 554L1220 560Q1382 483 1440 489V561H0Z"
          fill={dark ? "#1E474C" : "#4cb899"}
        />
        <path
          d="M0 538Q83 522 231 560H0M1440 541Q1312 537 1267 560H1440"
          fill={dark ? "#8E7A56" : "#ffdf96"}
        />
        <g
          stroke={dark ? "#8FB8C8" : "#39747c"}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
        >
          <path d="M176 328q12 -4 23 7q2 -15 18 -20M242 295q7 -2 14 6q4 -12 13 -12M1216 353q11 -5 18 5q6 -13 20 -13" />
        </g>
      </svg>

      {/* Sailboat */}
      <svg
        viewBox="0 0 140 120"
        className="absolute bottom-[30%] right-[10%] w-[9%] min-w-[72px] max-w-[130px] motion-safe:animate-[capaWelcomeFloat_4s_ease-in-out_infinite]"
      >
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
          stroke={dark ? "#7AD0D1" : "#e6fff8"}
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>

      {/* Corner Foliage */}
      <svg
        viewBox="0 0 290 232"
        className="absolute bottom-[-10px] left-0 w-[min(27vw,400px)] max-sm:w-[46vw]"
      >
        <use href={`#${shoreId}`} transform="translate(0 238)" />
      </svg>
      <svg
        viewBox="0 0 290 232"
        className="absolute bottom-[-10px] right-0 w-[min(27vw,400px)] -scale-x-100 max-sm:w-[46vw]"
      >
        <use href={`#${shoreId}`} transform="translate(0 238)" />
      </svg>
    </div>
  );
}
