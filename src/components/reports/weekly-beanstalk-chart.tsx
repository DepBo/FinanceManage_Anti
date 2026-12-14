"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { formatDateShort, translateWeekdayShort, type Locale } from "@/lib/i18n";
import { formatVnd } from "@/lib/money";

export interface DailySeriesPoint {
  date: string;
  label: string;
  expense: number;
  income: number;
}

interface WeeklyBeanstalkChartProps {
  dailySeries: DailySeriesPoint[];
  locale: Locale;
}

const PALETTE = {
  thu: {
    gradA: "#7FD15B",
    gradB: "#4A9C3E",
    gradC: "#2C6B28",
    strand: "#69C24B",
    strandDark: "#235920",
    leafA: "#7ED259",
    vein: "#A9E886",
    ink: "#214A1E",
  },
  chi: {
    gradA: "#FDE078",
    gradB: "#E7A625",
    gradC: "#B46F0A",
    strand: "#F5C445",
    strandDark: "#8F5606",
    leafA: "#FCD96B",
    vein: "#FFF2B8",
    ink: "#6B4108",
  },
} as const;

type SeriesKind = keyof typeof PALETTE;

function formatCompactMoney(n: number): string {
  if (n <= 0) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}tr`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

function niceAxisMax(rawMax: number): number {
  if (rawMax <= 0) return 100_000;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const normalized = rawMax / magnitude;
  const step = normalized <= 1.2 ? 1.2 : normalized <= 1.5 ? 1.5 : normalized <= 2 ? 2 : normalized <= 3 ? 3 : normalized <= 5 ? 5 : normalized <= 8 ? 8 : 10;
  return Math.ceil((step * magnitude) / 1000) * 1000;
}

interface BeanstalkProps {
  cx: number;
  baseY: number;
  h: number;
  kind: SeriesKind;
  gradId: string;
}

function Beanstalk({ cx, baseY, h, kind, gradId }: BeanstalkProps) {
  const c = PALETTE[kind];

  const geom = useMemo(() => {
    const N = Math.max(8, Math.round(h / 5));
    // Reduced curve amplitude (Variant C geometry) paired with Variant B hand-drawn ink styling
    const amp = Math.min(3.2, h * 0.055);
    const waves = Math.max(0.75, h / 42);
    const pts: { x: number; y: number; t: number; halfW: number }[] = [];

    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const y = baseY - t * h;
      const x = cx + Math.sin(t * Math.PI * 2 * waves) * amp * (1 - t * 0.25);
      const rootFlare = Math.pow(1 - t, 3) * 3.8;
      const halfW = 1.25 + (1 - t) * 3.4 + rootFlare;
      pts.push({ x, y, t, halfW });
    }

    const leftPts: string[] = [];
    const rightPts: string[] = [];
    const wrapPts: string[] = [];

    for (let i = 0; i <= N; i++) {
      const p = pts[i];
      leftPts.push(`${(p.x - p.halfW).toFixed(1)},${p.y.toFixed(1)}`);
      rightPts.unshift(`${(p.x + p.halfW).toFixed(1)},${p.y.toFixed(1)}`);
      const wx = p.x + Math.cos(p.t * Math.PI * 2 * waves * 1.55) * (p.halfW * 0.78);
      wrapPts.push(`${wx.toFixed(1)},${p.y.toFixed(1)}`);
    }

    const trunkPath = `M ${leftPts[0]} L ${leftPts.slice(1).join(" L ")} L ${rightPts.join(" L ")} Z`;
    const wrapPath = `M ${wrapPts[0]} L ${wrapPts.slice(1).join(" L ")}`;

    const leafSpacing = 19;
    const leafCount = h < 18 ? 0 : Math.max(1, Math.floor((h - 10) / leafSpacing));
    const nodes: {
      x: number;
      y: number;
      dir: number;
      leafScale: number;
      tx: number;
      ty: number;
      tDir: number;
    }[] = [];

    for (let k = 1; k <= leafCount; k++) {
      const frac = k / (leafCount + 0.65);
      const idx = Math.min(N - 1, Math.max(1, Math.round(frac * N)));
      const p = pts[idx];
      const dir = k % 2 === 0 ? 1 : -1;
      const leafScale = 0.74 * (1 - frac * 0.25);
      nodes.push({
        x: p.x + dir * (p.halfW * 0.7),
        y: p.y,
        dir,
        leafScale,
        tx: p.x - dir * (p.halfW * 0.65),
        ty: p.y - 2,
        tDir: -dir,
      });
    }

    return { trunkPath, wrapPath, nodes, tip: pts[N] };
  }, [cx, baseY, h]);

  const moundPath = `M ${cx - 9.5} ${baseY + 1} Q ${cx - 4} ${baseY - 2.2}, ${cx} ${baseY - 1.5} Q ${cx + 5} ${baseY - 2.2}, ${cx + 9.5} ${baseY + 1} Q ${cx + 4} ${baseY + 2.8}, ${cx} ${baseY + 2.4} Q ${cx - 5} ${baseY + 2.8}, ${cx - 9.5} ${baseY + 1} Z`;

  return (
    <g>
      {/* Hand-drawn earthy root mound */}
      <path d={moundPath} fill="#8C6D4F" stroke={c.ink} strokeWidth={1.1} />

      {/* Main tapered beanstalk trunk */}
      <path
        d={geom.trunkPath}
        fill={`url(#${gradId})`}
        stroke={c.ink}
        strokeWidth={1.45}
        strokeLinejoin="round"
      />

      {/* Secondary twisted vine wrapping around trunk */}
      <path
        d={geom.wrapPath}
        fill="none"
        stroke={c.ink}
        strokeWidth={3.1}
        strokeLinecap="round"
        opacity={0.55}
      />
      <path
        d={geom.wrapPath}
        fill="none"
        stroke={c.strand}
        strokeWidth={1.65}
        strokeLinecap="round"
      />

      {/* Leaves & spiral tendrils */}
      {geom.nodes.map((n, idx) => (
        <g key={idx}>
          <g
            transform={`translate(${n.x.toFixed(1)},${n.y.toFixed(1)}) rotate(${n.dir > 0 ? -24 : 24}) scale(${(n.dir > 0 ? n.leafScale : -n.leafScale).toFixed(2)},${n.leafScale.toFixed(2)})`}
          >
            <path
              d="M 0 0 C 3 -4.5, 9.5 -4.2, 13.5 -0.2 C 9.5 4.2, 3.2 4.5, 0 0 Z"
              fill={c.leafA}
              stroke={c.ink}
              strokeWidth={1.25}
              strokeLinejoin="round"
            />
            <path
              d="M 0.5 0 C 4 -0.4, 8 -0.3, 11.8 -0.2"
              fill="none"
              stroke={c.vein}
              strokeWidth={0.9}
              strokeLinecap="round"
              opacity={0.85}
            />
          </g>
          <g
            transform={`translate(${n.tx.toFixed(1)},${n.ty.toFixed(1)}) scale(${(n.tDir > 0 ? 0.68 : -0.68).toFixed(2)},0.68)`}
          >
            <path
              d="M 0 0 C 4 -4, 9 -5, 10 -1.5 C 11 1.5, 7.5 3.5, 6 1.5 C 4.8 0, 6.8 -1.8, 8.2 -0.6"
              fill="none"
              stroke={c.ink}
              strokeWidth={1.45}
              strokeLinecap="round"
            />
          </g>
        </g>
      ))}

      {/* Top 2-leaf magic sprout crown */}
      <g
        transform={`translate(${(geom.tip.x - 0.5).toFixed(1)},${(geom.tip.y + 0.5).toFixed(1)}) rotate(24) scale(-0.66,0.66)`}
      >
        <path
          d="M 0 0 C 3 -4.5, 9.5 -4.2, 13.5 -0.2 C 9.5 4.2, 3.2 4.5, 0 0 Z"
          fill={c.leafA}
          stroke={c.ink}
          strokeWidth={1.25}
          strokeLinejoin="round"
        />
        <path
          d="M 0.5 0 C 4 -0.4, 8 -0.3, 11.8 -0.2"
          fill="none"
          stroke={c.vein}
          strokeWidth={0.9}
          strokeLinecap="round"
          opacity={0.85}
        />
      </g>
      <g
        transform={`translate(${(geom.tip.x + 0.5).toFixed(1)},${(geom.tip.y + 0.5).toFixed(1)}) rotate(-24) scale(0.61,0.61)`}
      >
        <path
          d="M 0 0 C 3 -4.5, 9.5 -4.2, 13.5 -0.2 C 9.5 4.2, 3.2 4.5, 0 0 Z"
          fill={c.leafA}
          stroke={c.ink}
          strokeWidth={1.25}
          strokeLinejoin="round"
        />
        <path
          d="M 0.5 0 C 4 -0.4, 8 -0.3, 11.8 -0.2"
          fill="none"
          stroke={c.vein}
          strokeWidth={0.9}
          strokeLinecap="round"
          opacity={0.85}
        />
      </g>
      {h >= 22 ? (
        <g transform={`translate(${(geom.tip.x + 1).toFixed(1)},${(geom.tip.y + 2).toFixed(1)}) scale(0.48,0.48)`}>
          <path
            d="M 0 0 C 4 -4, 9 -5, 10 -1.5 C 11 1.5, 7.5 3.5, 6 1.5 C 4.8 0, 6.8 -1.8, 8.2 -0.6"
            fill="none"
            stroke={c.ink}
            strokeWidth={1.45}
            strokeLinecap="round"
          />
        </g>
      ) : null}
    </g>
  );
}

export function WeeklyBeanstalkChart({ dailySeries, locale }: WeeklyBeanstalkChartProps) {
  const uid = useId().replace(/:/g, "");
  const gradThu = `bs_thu_${uid}`;
  const gradChi = `bs_chi_${uid}`;

  const firstActiveIdx = useMemo(() => {
    const idx = dailySeries.findIndex((d) => d.expense > 0 || d.income > 0);
    return idx >= 0 ? idx : 0;
  }, [dailySeries]);

  const seriesKey = dailySeries[0]?.date ?? "";
  const [selectedIdx, setSelectedIdx] = useState(firstActiveIdx);

  useEffect(() => {
    setSelectedIdx(firstActiveIdx);
  }, [seriesKey, firstActiveIdx]);

  const W = 380;
  const H = 186;
  const padL = 38;
  const padR = 10;
  const padT = 22;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const baseY = padT + plotH;

  const rawMax = dailySeries.reduce((m, d) => Math.max(m, d.expense, d.income), 0);
  const axisMax = niceAxisMax(rawMax);
  const avgExpense =
    dailySeries.length > 0
      ? dailySeries.reduce((s, d) => s + d.expense, 0) / dailySeries.length
      : 0;
  const yOf = (v: number) => padT + plotH * (1 - Math.min(v, axisMax) / axisMax);
  const colW = dailySeries.length > 0 ? plotW / dailySeries.length : plotW;

  const selectedDay = dailySeries[selectedIdx] ?? dailySeries[0] ?? null;
  const net = selectedDay ? selectedDay.income - selectedDay.expense : 0;

  return (
    <div>
      <div className="mb-2 flex items-center justify-end gap-3 text-xs font-extrabold text-island-bark-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#E7A625] ring-1 ring-[#6B4108]/50" />
          {locale === "vi" ? "Chi" : "Expense"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#4A9C3E] ring-1 ring-[#214A1E]/50" />
          {locale === "vi" ? "Thu" : "Income"}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block w-full select-none overflow-visible"
        role="img"
        aria-label={locale === "vi" ? "Biểu đồ cây đậu thần thu chi 7 ngày" : "7-day beanstalk cashflow chart"}
      >
        <defs>
          <linearGradient id={gradThu} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={PALETTE.thu.gradA} />
            <stop offset="52%" stopColor={PALETTE.thu.gradB} />
            <stop offset="100%" stopColor={PALETTE.thu.gradC} />
          </linearGradient>
          <linearGradient id={gradChi} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={PALETTE.chi.gradA} />
            <stop offset="52%" stopColor={PALETTE.chi.gradB} />
            <stop offset="100%" stopColor={PALETTE.chi.gradC} />
          </linearGradient>
        </defs>

        {/* Gridlines */}
        {[0, axisMax / 2, axisMax].map((tick, idx) => {
          const y = yOf(tick);
          return (
            <g key={idx}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke={tick === 0 ? "var(--island-border)" : "var(--island-border)"}
                strokeOpacity={tick === 0 ? 0.95 : 0.45}
                strokeWidth={tick === 0 ? 2 : 1}
                strokeDasharray={tick === 0 ? undefined : "3 3"}
                strokeLinecap="round"
              />
              <text
                x={padL - 7}
                y={y + 3.5}
                textAnchor="end"
                fontSize={9.5}
                fontWeight={800}
                fill="var(--island-bark-muted)"
              >
                {formatCompactMoney(tick)}
              </text>
            </g>
          );
        })}

        {/* Average daily expense dashed reference line */}
        {avgExpense > 0 ? (
          <g>
            <line
              x1={padL}
              y1={yOf(avgExpense)}
              x2={W - padR}
              y2={yOf(avgExpense)}
              stroke="#D96B52"
              strokeWidth={1.2}
              strokeDasharray="4 3"
              opacity={0.75}
            />
            <rect
              x={W - padR - 66}
              y={yOf(avgExpense) - 14}
              width={66}
              height={13}
              rx={6.5}
              fill="var(--island-coral-soft)"
            />
            <text
              x={W - padR - 33}
              y={yOf(avgExpense) - 4.8}
              textAnchor="middle"
              fontSize={8.5}
              fontWeight={900}
              fill="var(--island-coral)"
            >
              {locale === "vi" ? "TB" : "Avg"} {formatCompactMoney(avgExpense)}
            </text>
          </g>
        ) : null}

        {/* Day Columns */}
        {dailySeries.map((day, idx) => {
          const cx = padL + colW * idx + colW / 2;
          const isSelected = idx === selectedIdx;
          const hasBoth = day.expense > 0 && day.income > 0;
          const offset = hasBoth ? 10 : 0;
          const dayLabel = translateWeekdayShort(day.label, locale);

          return (
            <g key={day.date}>
              {isSelected ? (
                <rect
                  x={padL + colW * idx + 2}
                  y={padT - 8}
                  width={colW - 4}
                  height={plotH + 12}
                  rx={13}
                  fill="var(--island-honey-soft)"
                />
              ) : null}

              {day.expense > 0 ? (
                <Beanstalk
                  cx={cx - offset}
                  baseY={baseY}
                  h={Math.max(14, plotH * (day.expense / axisMax))}
                  kind="chi"
                  gradId={gradChi}
                />
              ) : null}
              {day.income > 0 ? (
                <Beanstalk
                  cx={cx + offset}
                  baseY={baseY}
                  h={Math.max(14, plotH * (day.income / axisMax))}
                  kind="thu"
                  gradId={gradThu}
                />
              ) : null}

              {isSelected ? (
                <rect
                  x={cx - 16}
                  y={H - 22}
                  width={32}
                  height={19}
                  rx={9.5}
                  fill="var(--island-bark)"
                />
              ) : null}
              <text
                x={cx}
                y={H - 9}
                textAnchor="middle"
                fontSize={11}
                fontWeight={900}
                fill={isSelected ? "var(--island-card)" : "var(--island-bark-muted)"}
              >
                {dayLabel}
              </text>

              <rect
                x={padL + colW * idx}
                y={0}
                width={colW}
                height={H}
                fill="transparent"
                className="cursor-pointer"
                onClick={() => setSelectedIdx(idx)}
              />
            </g>
          );
        })}
      </svg>

      {/* Selected Day Detail Pill */}
      {selectedDay ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-island-border bg-island-honey-soft px-3.5 py-2.5">
          <span className="text-xs font-extrabold text-island-bark sm:text-sm">
            {translateWeekdayShort(selectedDay.label, locale)} (
            {formatDateShort(selectedDay.date, locale)})
          </span>
          <div className="tabular-money flex flex-wrap items-center gap-2 text-xs font-extrabold sm:text-sm">
            <span className="text-[#9E650C] dark:text-[#F4CE7C]">
              {locale === "vi" ? "Chi" : "Exp"} {formatVnd(selectedDay.expense)}
            </span>
            <span className="text-island-bark-muted/50">•</span>
            <span className="text-island-leaf-deep dark:text-island-leaf">
              {locale === "vi" ? "Thu" : "Inc"} {formatVnd(selectedDay.income)}
            </span>
            {net !== 0 ? (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-black ${
                  net > 0
                    ? "bg-island-leaf-soft text-island-leaf-ink"
                    : "bg-island-coral-soft text-island-coral"
                }`}
              >
                {net > 0 ? "+" : "-"}
                {formatCompactMoney(Math.abs(net))}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
