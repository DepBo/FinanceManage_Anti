"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
  type ClipboardEvent,
} from "react";
import { APP_VERSION } from "@/lib/app-version";
import { ClientApiError } from "@/lib/client-api";
import {
  FEEDBACK_MAX_IMAGE_BYTES,
  FEEDBACK_MAX_IMAGES,
  FEEDBACK_MAX_MESSAGE_LENGTH,
  isValidFeedbackEmail,
  type FeedbackTopic,
} from "@/lib/feedback";
import { formatApiErrorMessage, type Locale } from "@/lib/i18n";
import {
  CapaMailMascot,
  FeedbackIcon,
  type FeedbackIconName,
} from "@/components/feedback/capa-feedback-art";

export interface FeedbackDraftPhoto {
  file: File;
  url: string;
}

export interface FeedbackSessionDraft {
  email: string;
  emailTouched: boolean;
  topic: FeedbackTopic | "";
  message: string;
  photos: FeedbackDraftPhoto[];
}

export function createEmptyFeedbackDraft(defaultEmail = ""): FeedbackSessionDraft {
  return {
    email: defaultEmail,
    emailTouched: false,
    topic: "",
    message: "",
    photos: [],
  };
}

interface TopicOptionMeta {
  value: FeedbackTopic;
  icon: FeedbackIconName;
  stampBgLight: string;
  stampTextLight: string;
  stampBgDark: string;
  stampTextDark: string;
  labelVi: string;
  labelEn: string;
  promptVi: string;
  promptEn: string;
}

const TOPIC_OPTIONS: readonly TopicOptionMeta[] = [
  {
    value: "bug",
    icon: "bug",
    stampBgLight: "#FFEADB",
    stampTextLight: "#B04726",
    stampBgDark: "#4B2B20",
    stampTextDark: "#FFB396",
    labelVi: "Báo lỗi tính năng",
    labelEn: "Report a bug",
    promptVi: "Bạn vừa làm gì thì gặp lỗi? Capa sẽ thử làm lại theo các bước của bạn.",
    promptEn: "What were you doing when the issue happened? Capa will try to reproduce it.",
  },
  {
    value: "data",
    icon: "book",
    stampBgLight: "#E2F2FF",
    stampTextLight: "#26699B",
    stampBgDark: "#1F394D",
    stampTextDark: "#9AD2FF",
    labelVi: "Số liệu trong sổ chưa đúng",
    labelEn: "Numbers look incorrect",
    promptVi: "Số liệu nào chưa khớp? Bạn nhớ ẩn thông tin riêng tư nhé.",
    promptEn: "Which numbers don't match? Remember to hide sensitive personal info.",
  },
  {
    value: "feature",
    icon: "idea",
    stampBgLight: "#FFF1BB",
    stampTextLight: "#925500",
    stampBgDark: "#4A3A18",
    stampTextDark: "#FFE083",
    labelVi: "Đề xuất tính năng mới",
    labelEn: "Suggest a new feature",
    promptVi: "Bạn muốn Capa thêm tính năng gì? Tính năng đó giúp bạn thế nào?",
    promptEn: "What feature would you love Capa to add, and how would it help you?",
  },
  {
    value: "other",
    icon: "chat",
    stampBgLight: "#E7F5DD",
    stampTextLight: "#397341",
    stampBgDark: "#243D28",
    stampTextDark: "#A7E6B0",
    labelVi: "Góp ý khác",
    labelEn: "Other feedback",
    promptVi: "Kể cho Capa nghe nhé…",
    promptEn: "Tell Capa what's on your mind…",
  },
];

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export function FeedbackModal({
  open,
  locale,
  dark,
  accountEmail,
  draftRef,
  registerOpenModal,
  onClose,
}: {
  open: boolean;
  locale: Locale;
  dark: boolean;
  accountEmail: string;
  draftRef: React.MutableRefObject<FeedbackSessionDraft>;
  registerOpenModal: () => () => void;
  onClose: () => void;
}) {
  const isEn = locale === "en";
  const [rendered, setRendered] = useState(open);
  const [exiting, setExiting] = useState(false);

  // Sync account email into untouched draft
  if (!draftRef.current.emailTouched && accountEmail && !draftRef.current.email) {
    draftRef.current.email = accountEmail;
  }

  const [email, setEmail] = useState(draftRef.current.email);
  const [topic, setTopic] = useState<FeedbackTopic | "">(draftRef.current.topic);
  const [message, setMessage] = useState(draftRef.current.message);
  const [photos, setPhotos] = useState<FeedbackDraftPhoto[]>(draftRef.current.photos);

  const [emailError, setEmailError] = useState("");
  const [topicError, setTopicError] = useState("");
  const [messageError, setMessageError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [submitError, setSubmitError] = useState("");

  const [dragging, setDragging] = useState(false);
  const [processingPhotos, setProcessingPhotos] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const thanksTitleRef = useRef<HTMLHeadingElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const firstTopicRef = useRef<HTMLInputElement | null>(null);
  const messageInputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dropBtnRef = useRef<HTMLButtonElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const genRef = useRef(0);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  // Sync open/close lifecycle with smooth 190ms exit animation
  useEffect(() => {
    if (open) {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      if (!draftRef.current.emailTouched && accountEmail && !draftRef.current.email) {
        draftRef.current.email = accountEmail;
      }
      setEmail(draftRef.current.email);
      setTopic(draftRef.current.topic);
      setMessage(draftRef.current.message);
      setPhotos(draftRef.current.photos);
      setSubmitted(false);
      setSubmitError("");
      setExiting(false);
      setRendered(true);
      return;
    }

    if (!rendered) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setRendered(false);
      setExiting(false);
      return;
    }
    setExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      setRendered(false);
      setExiting(false);
      exitTimerRef.current = null;
    }, 190);
  }, [open, rendered, accountEmail, draftRef]);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  // Pause background animations & lock scroll while visible
  useEffect(() => {
    if (!rendered) return;
    const unregister = registerOpenModal();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => {
      titleRef.current?.focus({ preventScroll: true });
    });
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      unregister();
    };
  }, [rendered, registerOpenModal]);

  const requestClose = useCallback(() => {
    if (submitting) return;
    onClose();
  }, [onClose, submitting]);

  // Escape key closes modal
  useEffect(() => {
    if (!rendered || exiting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [rendered, exiting, requestClose]);

  const syncDraft = useCallback(
    (patch: Partial<FeedbackSessionDraft>) => {
      draftRef.current = { ...draftRef.current, ...patch };
    },
    [draftRef]
  );

  const ingestFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;
      const token = genRef.current;
      setProcessingPhotos(true);

      try {
        const issues = new Set<string>();
        const nextPhotos = [...photosRef.current];

        for (const file of files) {
          if (token !== genRef.current) return;
          if (nextPhotos.length >= FEEDBACK_MAX_IMAGES) {
            issues.add(
              isEn
                ? "You can attach up to 3 images."
                : "Bạn có thể đính kèm tối đa 3 ảnh."
            );
            break;
          }
          if (!ALLOWED_TYPES.has(file.type)) {
            issues.add(
              isEn
                ? "Please choose PNG, JPG, or WebP images."
                : "Hãy chọn ảnh PNG, JPG hoặc WebP."
            );
            continue;
          }
          if (file.size > FEEDBACK_MAX_IMAGE_BYTES) {
            issues.add(
              isEn
                ? "An image exceeds 5 MB. Please pick a smaller image."
                : "Có ảnh lớn hơn 5 MB. Bạn chọn ảnh nhỏ hơn nhé."
            );
            continue;
          }
          if (
            nextPhotos.some(
              (p) =>
                p.file.name === file.name &&
                p.file.size === file.size &&
                p.file.lastModified === file.lastModified
            )
          ) {
            issues.add(
              isEn ? "You already selected this image." : "Bạn đã chọn ảnh này rồi."
            );
            continue;
          }

          const url = URL.createObjectURL(file);
          const probe = new Image();
          probe.src = url;
          try {
            await probe.decode();
          } catch {
            URL.revokeObjectURL(url);
            issues.add(
              isEn
                ? "Could not read image. Please try another one."
                : "Không đọc được ảnh. Bạn thử ảnh khác nhé."
            );
            continue;
          }

          if (token !== genRef.current) {
            URL.revokeObjectURL(url);
            return;
          }
          nextPhotos.push({ file, url });
        }

        setPhotos(nextPhotos);
        syncDraft({ photos: nextPhotos });
        setPhotoError(Array.from(issues).join(" "));
      } finally {
        setProcessingPhotos(false);
      }
    },
    [isEn, syncDraft]
  );

  const removePhotoAt = (idx: number) => {
    const target = photos[idx];
    if (target) URL.revokeObjectURL(target.url);
    const next = photos.filter((_, i) => i !== idx);
    setPhotos(next);
    syncDraft({ photos: next });
    setPhotoError("");
    requestAnimationFrame(() => {
      dropBtnRef.current?.focus({ preventScroll: true });
    });
  };

  const resetToFreshForm = () => {
    genRef.current += 1;
    photosRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    const freshEmail = accountEmail || email;
    const fresh = createEmptyFeedbackDraft(freshEmail);
    draftRef.current = fresh;
    setEmail(fresh.email);
    setTopic("");
    setMessage("");
    setPhotos([]);
    setEmailError("");
    setTopicError("");
    setMessageError("");
    setPhotoError("");
    setSubmitError("");
    setSubmitted(false);
    requestAnimationFrame(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
      emailInputRef.current?.focus({ preventScroll: true });
    });
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!submitted && photos.length < FEEDBACK_MAX_IMAGES) {
      setDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragging(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (!submitted && e.dataTransfer?.files?.length) {
      void ingestFiles(e.dataTransfer.files);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    if (!submitted && e.clipboardData?.files?.length) {
      const imageFiles = Array.from(e.clipboardData.files).filter((f) =>
        f.type.startsWith("image/")
      );
      if (imageFiles.length > 0) {
        e.preventDefault();
        void ingestFiles(imageFiles);
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    setEmail(trimmedEmail);
    syncDraft({ email: trimmedEmail });

    const nextEmailErr = !trimmedEmail
      ? isEn
        ? "Please enter your email so Capa can reply."
        : "Bạn nhập email để Capa có thể trả lời nhé."
      : !isValidFeedbackEmail(trimmedEmail)
        ? isEn
          ? "Please check your email address."
          : "Bạn kiểm tra lại địa chỉ email nhé."
        : "";

    const nextTopicErr = topic
      ? ""
      : isEn
        ? "Please choose a topic."
        : "Bạn chọn một chủ đề nhé.";

    const nextMsgErr = message.trim()
      ? ""
      : isEn
        ? "Please write a few lines so Capa understands better."
        : "Bạn viết vài dòng để Capa hiểu rõ hơn nhé.";

    setEmailError(nextEmailErr);
    setTopicError(nextTopicErr);
    setMessageError(nextMsgErr);
    setSubmitError("");

    if (nextEmailErr) {
      emailInputRef.current?.focus({ preventScroll: true });
      emailInputRef.current?.scrollIntoView({ block: "center" });
      return;
    }
    if (nextTopicErr) {
      firstTopicRef.current?.focus({ preventScroll: true });
      firstTopicRef.current?.scrollIntoView({ block: "center" });
      return;
    }
    if (nextMsgErr) {
      messageInputRef.current?.focus({ preventScroll: true });
      messageInputRef.current?.scrollIntoView({ block: "center" });
      return;
    }
    if (processingPhotos) {
      setPhotoError(
        isEn
          ? "Images are still processing. Please wait a moment."
          : "Ảnh đang được xử lý. Bạn đợi một chút nhé."
      );
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("email", trimmedEmail);
      fd.append("topic", topic);
      fd.append("message", message.trim());
      fd.append("platform", "web");
      fd.append("appVersion", APP_VERSION);
      for (const p of photos) {
        fd.append("images", p.file, p.file.name);
      }

      const res = await fetch("/api/v1/feedback", {
        method: "POST",
        body: fd,
        credentials: "same-origin",
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        const apiErr = new ClientApiError(
          res.status,
          payload?.error?.code ?? "FEEDBACK_SAVE_FAILED",
          payload?.error?.message ?? ""
        );
        throw apiErr;
      }

      // Submission confirmed by backend -> cleanup object URLs & clear draft
      genRef.current += 1;
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      const cleared = createEmptyFeedbackDraft(accountEmail || trimmedEmail);
      draftRef.current = cleared;
      setPhotos([]);
      setPhotoError("");
      setSubmitted(true);
      requestAnimationFrame(() => {
        thanksTitleRef.current?.focus({ preventScroll: true });
      });
    } catch (err) {
      setSubmitError(
        formatApiErrorMessage(
          err,
          locale,
          isEn
            ? "Could not send feedback right now. Your draft is safe — please try again."
            : "Chưa gửi được góp ý lúc này. Nội dung của bạn vẫn được giữ nguyên — vui lòng thử lại nhé."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!rendered) return null;

  const activeTopicMeta = TOPIC_OPTIONS.find((o) => o.value === topic);
  const messagePlaceholder = activeTopicMeta
    ? isEn
      ? activeTopicMeta.promptEn
      : activeTopicMeta.promptVi
    : isEn
      ? "Tell Capa what's on your mind…"
      : "Kể cho Capa nghe nhé…";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={submitted ? "capa-fb-thanks-title" : "capa-fb-title"}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onPaste={handlePaste}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
      className={`fixed inset-0 z-[55] flex items-center justify-center p-0 sm:p-4 ${
        exiting
          ? "motion-safe:animate-[capaFbFadeOut_190ms_ease-in_forwards]"
          : "motion-safe:animate-[capaFbFadeIn_220ms_ease-out]"
      }`}
      style={{
        backgroundColor: dark ? "rgba(10, 8, 6, 0.66)" : "rgba(17, 44, 49, 0.36)",
      }}
    >
      <div
        className={`relative flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden border-0 bg-[#FFFCF3] text-[#462D20] [contain:layout_paint] sm:h-auto sm:max-h-[92dvh] sm:max-w-[502px] sm:rounded-[28px] sm:border-[2.5px] sm:border-[#462D20] sm:shadow-[0_7px_0_#462D20,0_24px_60px_rgba(0,0,0,0.28)] dark:bg-[#2B241D] dark:text-[#F6EDE0] dark:sm:border-island-border dark:sm:shadow-[0_7px_0_var(--island-border),0_24px_60px_rgba(0,0,0,0.5)] ${
          exiting
            ? "motion-safe:animate-[capaFbSheetOut_190ms_ease-in_forwards]"
            : "motion-safe:animate-[capaFbSheetIn_290ms_cubic-bezier(0.2,0.8,0.24,1)]"
        }`}
      >
        {/* Fixed Header (Codex Design) */}
        <div className="flex shrink-0 items-center gap-3.5 border-b-2 border-[#462D20] bg-[#FFF3CF] px-5 pb-3.5 pt-[max(14px,env(safe-area-inset-top))] sm:px-6 dark:border-island-border dark:bg-[#392E20]">
          <CapaMailMascot className="h-[56px] w-[62px] shrink-0 -rotate-[5deg] sm:h-[64px] sm:w-[70px]" />
          <div className="min-w-0 flex-1">
            <h2
              ref={titleRef}
              id="capa-fb-title"
              tabIndex={-1}
              className="font-display text-[22px] font-black leading-[1.15] tracking-tight text-[#462D20] outline-none sm:text-[26px] dark:text-[#F6EDE0]"
            >
              {isEn ? "Feedback for Capa" : "Góp ý cho Capa"}
            </h2>
            <p className="mt-0.5 text-[13px] font-bold text-[#765537] sm:text-[14px] dark:text-[#D6BE9E]">
              {isEn ? "Capa is listening to you!" : "Capa đang lắng nghe bạn đây!"}
            </p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            disabled={submitting}
            aria-label={isEn ? "Close feedback" : "Đóng khung góp ý"}
            className="ml-auto grid h-[38px] w-[38px] shrink-0 cursor-pointer place-items-center rounded-full border-[1.8px] border-[#462D20] bg-[#FFFDF6] text-[#462D20] shadow-[0_2px_0_#462D20] transition-all hover:bg-[#FFE181] active:translate-y-[2px] active:shadow-none disabled:opacity-50"
          >
            <FeedbackIcon name="x" className="h-5 w-5" />
          </button>
        </div>

        {!submitted ? (
          <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            {/* Hidden honeypot for spam bots */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />

            {/* Scrollable Middle Body */}
            <div
              ref={scrollRef}
              className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto overscroll-contain px-5 py-5 sm:px-6"
            >
              {/* Email */}
              <div>
                <label
                  htmlFor="capa-fb-email"
                  className="mb-2 flex items-baseline gap-1 text-[15.5px] font-black"
                >
                  <span>{isEn ? "Your email" : "Email của bạn"}</span>
                  <span aria-hidden="true" className="text-[#B9432E] dark:text-[#EE7A6C]">
                    *
                  </span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#816D57] dark:text-[#B8A795]">
                    <FeedbackIcon name="mail" className="h-[21px] w-[21px]" />
                  </span>
                  <input
                    ref={emailInputRef}
                    id="capa-fb-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    maxLength={254}
                    value={email}
                    disabled={submitting}
                    aria-invalid={Boolean(emailError)}
                    aria-describedby={emailError ? "capa-fb-email-err" : undefined}
                    placeholder={isEn ? "you@example.com" : "ban@example.com"}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEmail(val);
                      syncDraft({ email: val, emailTouched: true });
                      if (emailError) setEmailError("");
                    }}
                    className={`min-h-[48px] w-full rounded-[15px] border-[1.7px] bg-white py-2.5 pl-[44px] pr-3.5 text-[15.5px] font-bold text-[#462D20] outline-none transition-shadow placeholder:font-semibold placeholder:text-[#877F78] focus:border-[#23704F] focus:ring-3 focus:ring-[#23704F]/20 dark:bg-[#231D17] dark:text-[#F6EDE0] dark:focus:border-[#65B75B] ${
                      emailError
                        ? "border-[#B64326] dark:border-[#EE7A6C]"
                        : "border-[#9D8D79] dark:border-[#6A5847]"
                    }`}
                  />
                </div>
                {emailError ? (
                  <p
                    id="capa-fb-email-err"
                    role="alert"
                    className="mt-1.5 text-[13.5px] font-extrabold text-[#AA3321] dark:text-[#EE7A6C]"
                  >
                    {emailError}
                  </p>
                ) : null}
              </div>

              {/* Topic Radio Cards */}
              <fieldset
                aria-invalid={Boolean(topicError)}
                aria-describedby={topicError ? "capa-fb-topic-err" : undefined}
                className="m-0 min-w-0 border-0 p-0"
              >
                <legend className="mb-2 flex w-full items-baseline gap-1 p-0 text-[15.5px] font-black">
                  <span>
                    {isEn
                      ? "What would you like to share?"
                      : "Bạn muốn góp ý về điều gì?"}
                  </span>
                  <span aria-hidden="true" className="text-[#B9432E] dark:text-[#EE7A6C]">
                    *
                  </span>
                </legend>
                <div className="grid gap-2">
                  {TOPIC_OPTIONS.map((opt, idx) => {
                    const checked = topic === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`flex min-h-[49px] cursor-pointer items-center gap-3 rounded-[15px] border-[1.7px] px-3.5 py-2 text-[15px] font-extrabold transition-colors ${
                          checked
                            ? "border-[#23704F] bg-[#E3F5E6] text-[#1F603C] shadow-[inset_0_0_0_0.65px_#23704F] dark:border-[#65B75B] dark:bg-[#233724] dark:text-[#C9F2CC]"
                            : topicError
                              ? "border-[#C97560] bg-white dark:border-[#EE7A6C] dark:bg-[#231D17]"
                              : "border-[#DED7C7] bg-white hover:border-[#548869] dark:border-[#4F4134] dark:bg-[#231D17] dark:hover:border-[#65B75B]"
                        }`}
                      >
                        <span
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px]"
                          style={{
                            backgroundColor: dark ? opt.stampBgDark : opt.stampBgLight,
                            color: dark ? opt.stampTextDark : opt.stampTextLight,
                          }}
                        >
                          <FeedbackIcon name={opt.icon} className="h-5 w-5" />
                        </span>
                        <span className="flex-1">{isEn ? opt.labelEn : opt.labelVi}</span>
                        <input
                          ref={idx === 0 ? firstTopicRef : undefined}
                          type="radio"
                          name="feedbackTopic"
                          value={opt.value}
                          checked={checked}
                          disabled={submitting}
                          onChange={() => {
                            setTopic(opt.value);
                            syncDraft({ topic: opt.value });
                            if (topicError) setTopicError("");
                          }}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={`ml-auto grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white dark:bg-[#1B1612] ${
                            checked
                              ? "border-2 border-[#23704F] dark:border-[#65B75B]"
                              : "border-[1.8px] border-[#ADAB9E] dark:border-[#786858]"
                          }`}
                        >
                          {checked ? (
                            <span className="h-2.5 w-2.5 rounded-full bg-[#23704F] dark:bg-[#65B75B]" />
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {topicError ? (
                  <p
                    id="capa-fb-topic-err"
                    role="alert"
                    className="mt-1.5 text-[13.5px] font-extrabold text-[#AA3321] dark:text-[#EE7A6C]"
                  >
                    {topicError}
                  </p>
                ) : null}
              </fieldset>

              {/* Message */}
              <div>
                <label
                  htmlFor="capa-fb-message"
                  className="mb-2 flex w-full items-baseline gap-1 text-[15.5px] font-black"
                >
                  <span>{isEn ? "Feedback details" : "Nội dung góp ý"}</span>
                  <span aria-hidden="true" className="text-[#B9432E] dark:text-[#EE7A6C]">
                    *
                  </span>
                  <small className="ml-auto text-[13px] font-extrabold text-[#736556] dark:text-[#B8A795]">
                    {message.length.toLocaleString(isEn ? "en-US" : "vi-VN")} /{" "}
                    {FEEDBACK_MAX_MESSAGE_LENGTH.toLocaleString(isEn ? "en-US" : "vi-VN")}
                  </small>
                </label>
                <textarea
                  ref={messageInputRef}
                  id="capa-fb-message"
                  value={message}
                  disabled={submitting}
                  maxLength={FEEDBACK_MAX_MESSAGE_LENGTH}
                  placeholder={messagePlaceholder}
                  aria-invalid={Boolean(messageError)}
                  aria-describedby={messageError ? "capa-fb-msg-err" : undefined}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMessage(val);
                    syncDraft({ message: val });
                    if (messageError) setMessageError("");
                  }}
                  className={`min-h-[96px] w-full resize-y rounded-[15px] border-[1.7px] bg-white px-3.5 py-3 text-[15.5px] font-bold leading-relaxed text-[#462D20] outline-none transition-shadow placeholder:font-semibold placeholder:text-[#877F78] focus:border-[#23704F] focus:ring-3 focus:ring-[#23704F]/20 dark:bg-[#231D17] dark:text-[#F6EDE0] dark:focus:border-[#65B75B] ${
                    messageError
                      ? "border-[#B64326] dark:border-[#EE7A6C]"
                      : "border-[#9D8D79] dark:border-[#6A5847]"
                  }`}
                />
                {messageError ? (
                  <p
                    id="capa-fb-msg-err"
                    role="alert"
                    className="mt-1.5 text-[13.5px] font-extrabold text-[#AA3321] dark:text-[#EE7A6C]"
                  >
                    {messageError}
                  </p>
                ) : null}
              </div>

              {/* Attachments */}
              <div>
                <div className="mb-2 flex w-full items-baseline gap-1 text-[15.5px] font-black">
                  <span>{isEn ? "Attachments" : "Ảnh đính kèm"}</span>
                  <small
                    aria-live="polite"
                    className="ml-auto text-[13px] font-extrabold text-[#736556] dark:text-[#B8A795]"
                  >
                    {isEn
                      ? `${photos.length} / ${FEEDBACK_MAX_IMAGES} photos`
                      : `${photos.length} / ${FEEDBACK_MAX_IMAGES} ảnh`}
                  </small>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  hidden
                  onChange={(e) => {
                    if (e.target.files) void ingestFiles(e.target.files);
                    e.target.value = "";
                  }}
                />

                {photos.length < FEEDBACK_MAX_IMAGES ? (
                  <button
                    ref={dropBtnRef}
                    type="button"
                    disabled={submitting}
                    onClick={() => fileInputRef.current?.click()}
                    className={`flex min-h-[82px] w-full cursor-pointer items-center justify-center gap-3.5 rounded-[16px] border-2 border-dashed p-3 text-left text-[14.5px] font-black transition-colors ${
                      dragging
                        ? "border-[#388355] bg-[#D4F3CD] text-[#1F603C] dark:border-[#65B75B] dark:bg-[#2A422B]"
                        : "border-[#94B493] bg-[#F4F9EE] text-[#23704F] hover:border-[#23704F] hover:bg-[#E9F6E7] dark:border-[#537A55] dark:bg-[#253324] dark:text-[#8CE08A]"
                    }`}
                  >
                    <FeedbackIcon name="image" className="h-[30px] w-[30px] shrink-0" />
                    <span>
                      {isEn ? "Choose images" : "Chọn ảnh"}{" "}
                      <span className="hidden sm:inline">
                        {isEn ? "or drag & drop here" : "hoặc kéo thả vào đây"}
                      </span>
                      <small className="mt-0.5 block text-[12.5px] font-bold text-[#657260] dark:text-[#B8A795]">
                        {isEn
                          ? "PNG, JPG, WebP · Max 5 MB each (Ctrl+V supported)"
                          : "PNG, JPG, WebP · Tối đa 5 MB/ảnh"}
                      </small>
                    </span>
                  </button>
                ) : null}

                {photos.length > 0 ? (
                  <div className="mt-3 grid grid-cols-3 gap-3">
                    {photos.map((photo, idx) => (
                      <div
                        key={`${photo.file.name}-${photo.file.lastModified}-${idx}`}
                        className="relative aspect-[1.46] rounded-[12px] border border-[#CBBFAE] bg-[#EAE7DE] dark:border-[#5A4B3D] dark:bg-[#382F26]"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photo.url}
                          alt={photo.file.name}
                          className="h-full w-full rounded-[11px] object-cover"
                        />
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => removePhotoAt(idx)}
                          aria-label={
                            isEn
                              ? `Remove image ${idx + 1} ${photo.file.name}`
                              : `Xóa ảnh ${idx + 1} ${photo.file.name}`
                          }
                          className="absolute -right-1 -top-1.5 grid h-7 w-7 cursor-pointer place-items-center rounded-full border-[1.5px] border-[#462D20] bg-[#FFFDF6] text-[#462D20] shadow-[0_1px_0_#462D20] hover:bg-[#FFE181]"
                        >
                          <FeedbackIcon name="x" className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}

                {photoError ? (
                  <p
                    role="alert"
                    className="mt-1.5 text-[13.5px] font-extrabold text-[#AA3321] dark:text-[#EE7A6C]"
                  >
                    {photoError}
                  </p>
                ) : null}
              </div>

              {submitError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-[#AA3321]/40 bg-[#FDECE8] px-3.5 py-2.5 text-[13.5px] font-extrabold text-[#AA3321] dark:border-[#EE7A6C]/50 dark:bg-[#3F2622] dark:text-[#EE7A6C]"
                >
                  {submitError}
                </p>
              ) : null}
            </div>

            {/* Fixed Footer (Codex Submit Button) */}
            <div className="shrink-0 border-t border-[#E5DCC6] bg-[#FFFCF3] px-5 pb-[max(15px,env(safe-area-inset-bottom))] pt-3.5 sm:px-6 dark:border-island-border dark:bg-[#2B241D]">
              <button
                type="submit"
                disabled={submitting}
                aria-busy={submitting}
                className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[18px] border-[2.3px] border-[#462D20] bg-[#FFB449] px-7 py-2.5 text-[18px] font-black text-[#462D20] shadow-[0_4px_0_#462D20,inset_0_3px_0_#FFD589] transition-all hover:-translate-y-[1px] hover:bg-[#FFC261] active:translate-y-[3px] active:shadow-[0_1px_0_#462D20] disabled:cursor-not-allowed disabled:opacity-65"
              >
                <FeedbackIcon name="send" className="h-[21px] w-[21px]" />
                <span>
                  {submitting
                    ? isEn
                      ? "Sending..."
                      : "Đang gửi..."
                    : isEn
                      ? "Send feedback"
                      : "Gửi góp ý"}
                </span>
              </button>
            </div>
          </form>
        ) : (
          /* Thank-You Screen (Codex Design) */
          <div className="my-auto flex flex-col items-center overflow-y-auto px-6 py-8 text-center">
            <CapaMailMascot className="mb-4 h-[132px] w-[146px]" />
            <h3
              ref={thanksTitleRef}
              id="capa-fb-thanks-title"
              tabIndex={-1}
              className="font-display text-[26px] font-black leading-tight outline-none"
            >
              {isEn ? "Thank you so much!" : "Cảm ơn bạn nhé!"}
            </h3>
            <p className="mx-auto mb-6 mt-3 max-w-[320px] text-[15px] font-bold leading-relaxed text-[#6F5C4E] dark:text-[#B8A795]">
              {isEn
                ? "Capa has tucked your letter away safely. Every note helps make our little island better!"
                : "Capa đã nhận được thư góp ý của bạn rồi. Cảm ơn bạn đã giúp đảo nhỏ tốt hơn mỗi ngày nha!"}
            </p>
            <button
              type="button"
              onClick={requestClose}
              className="flex min-h-[50px] min-w-[205px] cursor-pointer items-center justify-center rounded-[18px] border-[2.3px] border-[#462D20] bg-[#FFB449] px-7 py-2.5 text-[17px] font-black text-[#462D20] shadow-[0_4px_0_#462D20,inset_0_3px_0_#FFD589] transition-all hover:-translate-y-[1px] hover:bg-[#FFC261] active:translate-y-[3px] active:shadow-[0_1px_0_#462D20]"
            >
              {isEn ? "Back to Capa Island" : "Về đảo Capa"}
            </button>
            <button
              type="button"
              onClick={resetToFreshForm}
              className="mt-5 cursor-pointer rounded-xl px-3 py-1.5 text-[15px] font-black text-[#23704F] hover:underline dark:text-[#7CD67A]"
            >
              {isEn ? "Send another note" : "Viết góp ý khác"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
