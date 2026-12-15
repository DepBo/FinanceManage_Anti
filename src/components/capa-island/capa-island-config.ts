import type { Locale } from "@/lib/i18n";

export type CapaPoseIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type CapaAuthEvent =
  | "emailFocus"
  | "passwordFocus"
  | "passwordReveal"
  | "blur"
  | "modeLogin"
  | "modeRegister"
  | "modeForgot"
  | "submitHover"
  | "submitError"
  | "googleBusy"
  | "forgotSent";

export const CAPA_BLUSH_OPACITY: readonly number[] = [
  0, 0.85, 0.85, 0.9, 0.32, 0.35, 0.95, 0.75, 0.65, 0.45,
];

export const CAPA_AUDIO_TUNES: Partial<Record<CapaPoseIndex, readonly number[]>> = {
  2: [392, 523, 659, 784],
  3: [523, 659, 784],
  6: [392, 330],
  7: [784, 1047, 1319, 1568],
  8: [659, 494, 587, 392, 440],
};

export const CAPA_PULSE_SMIL =
  '<animateTransform attributeName="transform" type="scale" values="1;1.17;1;1.1;1" keyTimes="0;.18;.35;.52;1" dur="1s" repeatCount="indefinite"/>';

export const CAPA_SPIN_SMIL =
  '<animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="0.85s" repeatCount="indefinite"/>';

export function buildCapaFaces(idPrefix: string): readonly (readonly string[])[] {
  const heartRef = `#${idPrefix}heart`;
  const dot =
    '<ellipse rx="18" ry="21" fill="#402219" stroke="none"/><circle cx="-5" cy="-7" r="6.2" fill="white" stroke="none"/>';
  const lid = '<path d="M-20 -4Q0 17 20 -4M-13 2L-17 8M13 2L17 8" stroke-width="7"/>';
  const happy = '<path d="M-20 8Q0 -22 20 8"/>';
  const smile = '<path d="M-55 -2C-52 20 -18 29 0 -4C18 29 52 20 55 -2" stroke-width="11"/>';
  const wide =
    '<circle r="26" fill="#392119" stroke="none"/><g fill="white" stroke="none"><circle cx="-7" cy="-9" r="8"/><circle cx="9" cy="9" r="4"/></g>';
  const heart = `<use href="${heartRef}"/><path d="M-17 -9Q-15 -14 -10 -13" stroke="#fff2ec" stroke-width="4"/>`;
  const spiral =
    '<path d="M0 0C6 -6 13 5 4 10C-10 17 -21 -4 -9 -15C9 -32 35 -7 21 14Q12 30 -7 25" stroke-width="6.5"/>';
  const shades =
    '<path d="M-52 -24Q-50 -33 0 -32T52 -22L48 6Q45 38 3 38Q-40 38 -47 9Z" fill="#352527" stroke-width="7"/><path d="M-33 6L-15 -15M-15 11L7 -15" stroke="#fff9ec" opacity=".78" stroke-width="6"/>';

  return [
    [dot, dot, smile],
    [
      '<path d="M-16 -16L14 0L-16 16"/>',
      '<path d="M16 -16L-14 0L16 16"/>',
      '<path d="M-62 -7Q-40 44 0 -2Q40 44 62 -7" stroke-width="11"/>',
    ],
    [
      happy,
      happy,
      '<path d="M-49 -9Q0 0 49 -9C44 68 -44 68 -49 -9Z" fill="#752733"/><path d="M-30 33Q0 10 30 33Q0 56 -30 33" fill="#ff8895" stroke="none"/><path d="M-48 -9Q0 0 48 -9Q43 13 0 13T-48 -9Z" fill="white" stroke-width="5"/>',
    ],
    [
      heart,
      heart,
      '<path d="M-42 -2Q-18 36 0 -2Q18 36 42 -2"/><path d="M-21 16Q0 47 21 16Q0 19 0 -2Q0 19 -21 16Z" fill="#ff93a2" stroke-width="5"/>',
    ],
    [
      wide,
      wide,
      '<ellipse cy="16" rx="17" ry="20" fill="#681e2b"/><path d="M-9 26Q0 16 9 26" stroke="#ff879a" stroke-width="6"/>',
    ],
    [
      shades,
      shades,
      '<path d="M-42 -4Q-18 22 0 -2Q35 26 58 -14" stroke-width="10"/>',
      '<path d="M-103 -13Q0 -34 103 -13M-228 -23L-268 -36M228 -23L268 -36" stroke-width="12"/>',
    ],
    [lid, lid, '<path d="M-29 0Q-18 21 0 -3Q18 21 29 0" stroke-width="8"/>'],
    [
      happy,
      wide,
      '<path d="M-51 -6Q-22 30 0 -3Q27 20 53 -8"/><path d="M11 5Q41 53 47 0Q30 11 11 5Z" fill="#ff869a" stroke-width="6"/>',
    ],
    [spiral, spiral, '<path d="M-53 9Q-36 -9 -15 6T20 9T53 7"/>'],
    ['<path d="M-18 -5Q0 18 18 -5"/>', dot, smile],
  ];
}

export function buildDizzyHaloMarkup(idPrefix: string, reducedMotion: boolean): string {
  const orbit = "M-119 0a119 32 0 1 0 238 0a119 32 0 1 0 -238 0";
  const goldRef = `#${idPrefix}gold`;
  const starRef = `#${idPrefix}star`;
  let art = `<path d="${orbit}" stroke="#fff8ae" stroke-width="4" opacity=".9" fill="none"/>`;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const motion = reducedMotion
      ? ""
      : `<animateMotion path="${orbit}" begin="-${(i * 0.4).toFixed(1)}s" dur="2.4s" repeatCount="indefinite"/>`;
    const fixed = reducedMotion
      ? ` transform="translate(${(-119 * Math.cos(a)).toFixed(1)} ${(32 * Math.sin(a)).toFixed(1)})"`
      : "";
    const depth = reducedMotion
      ? ""
      : `<animateTransform attributeName="transform" type="scale" values=".57;.78;.57;.4;.57" begin="-${(i * 0.4).toFixed(1)}s" dur="2.4s" repeatCount="indefinite"/>`;
    art += `<g${fixed}>${motion}<g${reducedMotion ? ' transform="scale(.57)"' : ""}>${depth}<use href="${i % 2 ? goldRef : starRef}"/></g></g>`;
  }
  return art;
}

export interface CapaDialogues {
  defaultGreeting: string;
  poseLines: readonly string[];
  houseVisit: string;
  themeNight: string;
  themeDay: string;
  audioUnavailable: string;
  auth: Record<Exclude<CapaAuthEvent, "blur">, string>;
  ui: {
    sceneAria: string;
    capaAria: string;
    houseAria: string;
    treasureAria: string;
    controlsAria: string;
    soundOn: string;
    soundOff: string;
    toNight: string;
    toDay: string;
  };
}

export function getTimeGreeting(locale: Locale, hour: number): string {
  if (locale === "en") {
    if (hour < 5 || hour >= 23) return "Late night already! Log a quick note and get some rest.";
    if (hour < 11) return "Good morning! Ready to open your island ledger today?";
    if (hour < 14) return "Midday break! Come chill on the island with Capa.";
    if (hour < 18) return "Good afternoon! How much have we saved today?";
    return "Good evening! Let's review today's spending together.";
  }
  if (hour < 5 || hour >= 23) return "Khuya rồi, ghi sổ xong mình đi ngủ nhé!";
  if (hour < 11) return "Chào buổi sáng! Mình cùng mở sổ đón ngày mới nhé!";
  if (hour < 14) return "Trưa rồi! Ghé đảo nghỉ mát cùng Capa nhé!";
  if (hour < 18) return "Chào buổi chiều! Hôm nay bạn để dành được bao nhiêu rồi?";
  return "Chào buổi tối! Mình cùng xem lại chi tiêu hôm nay nhé!";
}

export function getCapaDialogues(locale: Locale, hour?: number): CapaDialogues {
  const greeting =
    typeof hour === "number"
      ? getTimeGreeting(locale, hour)
      : locale === "en"
        ? "Welcome! Ready to open your island ledger with Capa?"
        : "Chào bạn! Hôm nay mình để dành được bao nhiêu rồi?";

  if (locale === "en") {
    return {
      defaultGreeting: greeting,
      poseLines: [
        greeting,
        "Hehe, that tickles! My whole island is wiggling!",
        "A tiny fish is tickling my paws! So fun!",
        "Let's take good care of your wallet together!",
        "Whoa, you just made a giant splash!",
        "Shades on! Ready to budget like a pro!",
        "Eyes closed! Type your password safely.",
        "Cha-ching! Another gold coin for the piggy bank!",
        "Whoa, the stars are spinning right over my island!",
        "Capa sends you a friendly wink!",
      ],
      houseVisit: "Welcome to Capa's cabin! Every ledger entry is a memory.",
      themeNight: "Night has fallen, let's count the stars together!",
      themeDay: "The sun is up! Let's splash into a bright new day!",
      audioUnavailable: "Sound is resting right now. Let's play quietly!",
      auth: {
        emailFocus: "Welcome back to the island! Enter your email to open your ledger.",
        passwordFocus: "Shh! Capa closed both eyes so you can type your password safely.",
        passwordReveal: "Whoa, careful—a little fish might peek at your password!",
        modeLogin: "Welcome back to the island with Capa!",
        modeRegister: "New ledger, new goals! Let's get started!",
        modeForgot: "No worries! Enter your email and we'll help you back on the island.",
        submitHover: "Capa is ready! Let's open your ledger!",
        submitError: "Oops, something wasn't right—check the form and try again!",
        googleBusy: "Opening Google sign-in for you right now!",
        forgotSent: "Reset link sent! Check your inbox to get back on the island.",
      },
      ui: {
        sceneAria: "Capa Island interactive mascot",
        capaAria: "Tap Capa to chat",
        houseAria: "Visit Capa's wooden cabin",
        treasureAria: "Tap gold coin to save with Capa",
        controlsAria: "Island controls",
        soundOn: "Mute sound",
        soundOff: "Enable sound",
        toNight: "Switch to night island",
        toDay: "Switch to day island",
      },
    };
  }

  return {
    defaultGreeting: greeting,
    poseLines: [
      greeting,
      "Hí hí, nhột quá! Đảo của mình rung rinh rồi nè!",
      "Có cá con đang cù chân mình! Vui quá đi!",
      "Thương chiếc ví nhỏ, mình cùng để dành nhé!",
      "Ô kìa, bạn vừa làm sóng to lên đấy!",
      "Kính đã lên, mình quản lý chi tiêu cực ngầu thôi!",
      "Capa nhắm mắt rồi. Bạn cứ nhập mật khẩu nha!",
      "Ting ting! Thêm một đồng cho heo đất nào!",
      "Ôi, sao trên trời xuống tận đảo mình rồi!",
      "Capa nháy mắt chào bạn nè!",
    ],
    houseVisit: "Ghé nhà Capa nhé! Mỗi trang sổ là một kỷ niệm.",
    themeNight: "Đêm rồi, cùng đếm sao với mình nhé!",
    themeDay: "Nắng lên rồi! Ra biển chơi thôi!",
    audioUnavailable: "Loa đang ngủ rồi. Mình chơi trong yên lặng nhé!",
    auth: {
      emailFocus: "Chào mừng bạn về đảo! Nhập email mở sổ nha!",
      passwordFocus: "Suỵt! Capa nhắm mắt lại rồi, bạn yên tâm nhập mật khẩu nha!",
      passwordReveal: "Ơ kìa, cẩn thận có cá con nhìn lén mật khẩu đó nha!",
      modeLogin: "Mừng bạn trở về đảo cùng Capa!",
      modeRegister: "Sổ mới, mục tiêu mới! Mình bắt đầu thôi!",
      modeForgot: "Đừng lo nha! Nhập email để tụi mình tìm lại chìa khóa sổ nhé!",
      submitHover: "Capa sẵn sàng rồi! Cùng mở sổ nào!",
      submitError: "Ối, có chút trục trặc rồi! Bạn kiểm tra lại thông tin bên trái nha!",
      googleBusy: "Đang mở cửa Google đón bạn lên đảo nè!",
      forgotSent: "Đã gửi thư khôi phục rồi! Bạn kiểm tra hộp thư nhé!",
    },
    ui: {
      sceneAria: "Đảo Capa tương tác",
      capaAria: "Chạm Capa để trò chuyện",
      houseAria: "Ghé nhà gỗ của Capa",
      treasureAria: "Bỏ heo cùng Capa",
      controlsAria: "Tùy chỉnh đảo",
      soundOn: "Tắt âm thanh",
      soundOff: "Bật âm thanh",
      toNight: "Chuyển sang ban đêm",
      toDay: "Chuyển sang ban ngày",
    },
  };
}

export interface SeededStar {
  left: string;
  top: string;
  size: string;
  delay: string;
  index: number;
}

export interface SeededRipple {
  left: string;
  top: string;
  width: string;
  delay: string;
  index: number;
}

export interface SeededShine {
  left: string;
  top: string;
  size: string;
  delay: string;
  index: number;
}

// Deterministic LCG matching Capa Island V2 (identical on SSR and client -> zero hydration mismatch)
export const BACKDROP_SEED = (() => {
  let seed = 14;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const stars: SeededStar[] = [];
  const ripples: SeededRipple[] = [];
  const shines: SeededShine[] = [];

  for (let i = 0; i < 93; i++) {
    const w = i < 49 ? rand() * 12 + 3 : rand() * 82 + 10;
    const left = `${(rand() * 100).toFixed(3)}%`;
    const top = `${(rand() * 94).toFixed(3)}%`;
    const delay = `-${(rand() * 6).toFixed(3)}s`;
    if (i < 49) {
      stars.push({ left, top, size: `${w.toFixed(2)}px`, delay, index: i });
    } else {
      ripples.push({ left, top, width: `${w.toFixed(2)}px`, delay, index: i - 49 });
    }
  }

  for (let i = 0; i < 16; i++) {
    const r = rand() * 18 + 9;
    shines.push({
      left: `${(rand() * 100).toFixed(3)}%`,
      top: `${(rand() * 90).toFixed(3)}%`,
      size: `${r.toFixed(2)}px`,
      delay: `-${(rand() * 4).toFixed(3)}s`,
      index: i,
    });
  }

  return { stars, ripples, shines };
})();
