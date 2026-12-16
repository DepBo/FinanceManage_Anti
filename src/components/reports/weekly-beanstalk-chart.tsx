"use client";

import { memo, useId, useMemo, useState } from "react";
import { formatDateShort, translateWeekdayShort, type Locale } from "@/lib/i18n";
import { formatVnd } from "@/lib/money";

export interface DailySeriesPoint {
  date: string;
  label: string;
  expense: number;
  income: number;
  detailLabel?: string;
}

interface WeeklyBeanstalkChartProps {
  dailySeries: DailySeriesPoint[];
  locale: Locale;
  rawLabel?: boolean;
  avgLabel?: string;
  ariaLabel?: string;
}

function formatCompactMoney(n: number, locale: Locale): string {
  if (n <= 0) return "0";
  if (n >= 1e15) return `${+(n / 1e15).toFixed(1)}Q`;
  if (n >= 1e12) return `${+(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9) return `${+(n / 1e9).toFixed(1)}${locale === "vi" ? "tỷ" : "B"}`;
  if (n >= 1e6) return `${+(n / 1e6).toFixed(1)}${locale === "vi" ? "tr" : "M"}`;
  if (n >= 1_000) return `${+(n / 1_000).toFixed(1)}k`;
  return String(Math.round(n));
}

function niceAxisMax(rawMax: number): number {
  if (rawMax <= 0) return 100_000;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const normalized = rawMax / magnitude;
  const step =
    normalized <= 1.2
      ? 1.2
      : normalized <= 1.5
        ? 1.5
        : normalized <= 2
          ? 2
          : normalized <= 3
            ? 3
            : normalized <= 5
              ? 5
              : normalized <= 8
                ? 8
                : 10;
  return Math.ceil((step * magnitude) / 1000) * 1000;
}

function LanceLeaf({
  len,
  wid,
  fill,
  veinColor,
  stroke,
  sw,
  curlAmt = 0,
}: {
  len: number;
  wid: number;
  fill: string;
  veinColor: string;
  stroke: string;
  sw: number;
  curlAmt?: number;
}) {
  if (!curlAmt) {
    const d = `M 0 0 C ${(len * 0.22).toFixed(2)} ${(-wid).toFixed(2)}, ${(len * 0.66).toFixed(2)} ${(-wid * 0.62).toFixed(2)}, ${len.toFixed(2)} 0 C ${(len * 0.66).toFixed(2)} ${(wid * 0.62).toFixed(2)}, ${(len * 0.22).toFixed(2)} ${wid.toFixed(2)}, 0 0 Z`;
    return (
      <>
        <path d={d} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
        <line
          x1={0.8}
          y1={0}
          x2={Number((len * 0.82).toFixed(2))}
          y2={0}
          stroke={veinColor}
          strokeWidth={0.55}
          strokeLinecap="round"
          opacity={0.8}
        />
      </>
    );
  }
  const c = curlAmt;
  const d = `M 0 0 C ${(len * 0.28).toFixed(2)} ${(-wid * 0.8).toFixed(2)}, ${(len * 0.72).toFixed(2)} ${(c * 0.32 - wid * 0.38).toFixed(2)}, ${len.toFixed(2)} ${c.toFixed(2)} C ${(len * 0.7).toFixed(2)} ${(c * 0.58 + wid * 0.55).toFixed(2)}, ${(len * 0.26).toFixed(2)} ${(wid * 0.75).toFixed(2)}, 0 0 Z`;
  const veinD = `M 0.7 0 Q ${(len * 0.55).toFixed(2)} ${(c * 0.22).toFixed(2)}, ${(len * 0.84).toFixed(2)} ${(c * 0.78).toFixed(2)}`;
  return (
    <>
      <path d={d} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
      <path d={veinD} fill="none" stroke={veinColor} strokeWidth={0.5} strokeLinecap="round" opacity={0.7} />
    </>
  );
}

function TwigLeafFan({
  nx,
  ny,
  dir,
  scale,
  wilted,
}: {
  nx: number;
  ny: number;
  dir: number;
  scale: number;
  wilted: boolean;
}) {
  const stroke = wilted ? "#573B0F" : "#16451F";
  const sw = 0.8;

  if (!wilted) {
    const tx = nx + dir * 4.4 * scale;
    const ty = ny - 4.0 * scale;
    const twigD = `M ${nx.toFixed(2)} ${ny.toFixed(2)} Q ${(nx + dir * 2.1 * scale).toFixed(2)} ${(ny - 2.3 * scale).toFixed(2)}, ${tx.toFixed(2)} ${ty.toFixed(2)}`;
    const angles = dir > 0 ? [-48, -17, 13] : [-132, -163, 167];
    const lens = [11.2, 13.4, 9.8];
    const fills = ["#65C866", "#45A84C", "#7FD87A"];
    return (
      <g>
        <path d={twigD} fill="none" stroke={stroke} strokeWidth={0.95 * scale} strokeLinecap="round" />
        {angles.map((ang, idx) => (
          <g key={idx} transform={`translate(${tx.toFixed(2)},${ty.toFixed(2)}) rotate(${ang})`}>
            <LanceLeaf
              len={lens[idx] * scale}
              wid={1.52 * scale}
              fill={fills[idx]}
              veinColor="#BFF5BA"
              stroke={stroke}
              sw={sw}
            />
          </g>
        ))}
      </g>
    );
  }

  const tx = nx + dir * 3.8 * scale;
  const ty = ny + 3.0 * scale;
  const twigD = `M ${nx.toFixed(2)} ${ny.toFixed(2)} Q ${(nx + dir * 2.6 * scale).toFixed(2)} ${(ny + 0.2 * scale).toFixed(2)}, ${tx.toFixed(2)} ${ty.toFixed(2)}`;
  const angles = dir > 0 ? [58, 80, 104] : [122, 100, 76];
  const lens = [10.4, 12.4, 9.0];
  const fills = ["#C79A44", "#AD7E2B", "#D8B15E"];
  return (
    <g>
      <path d={twigD} fill="none" stroke={stroke} strokeWidth={0.9 * scale} strokeLinecap="round" />
      {angles.map((ang, idx) => (
        <g key={idx} transform={`translate(${tx.toFixed(2)},${ty.toFixed(2)}) rotate(${ang})`}>
          <LanceLeaf
            len={lens[idx] * scale}
            wid={1.32 * scale}
            fill={fills[idx]}
            veinColor="#8A611B"
            stroke={stroke}
            sw={sw}
            curlAmt={(dir > 0 ? 1.9 : -1.9) * scale}
          />
        </g>
      ))}
    </g>
  );
}

const BambooPlant = memo(function BambooPlant({
  cx,
  baseY,
  h,
  kind,
  hasBoth,
  gradId,
}: {
  cx: number;
  baseY: number;
  h: number;
  kind: "chi" | "thu";
  hasBoth: boolean;
  gradId: string;
}) {
  const wilted = kind === "chi";
  const stroke = wilted ? "#573B0F" : "#16451F";
  const sw = 1.05;
  const preferDir = hasBoth ? (wilted ? -1 : 1) : wilted ? -1 : 0;
  const droopDir = preferDir !== 0 ? preferDir : -1;

  const geom = useMemo(() => {
    const baseHW = 3.55;
    const tipHW = 2.05;
    const segCount = Math.max(1, Math.round(h / 18.5));
    const segH = h / segCount;

    const xAt = (t: number) => {
      if (wilted) {
        return cx + droopDir * Math.pow(t, 2.0) * Math.min(5.2, h * 0.058);
      }
      return cx + (preferDir || 1) * Math.sin(t * Math.PI * 0.9) * Math.min(1.1, h * 0.012);
    };
    const hwAt = (t: number) => baseHW + (tipHW - baseHW) * Math.pow(t, 0.82);

    const segments: {
      d: string;
      x0: number;
      y0: number;
      x1: number;
      y1: number;
      xm: number;
      hw0: number;
      hw1: number;
    }[] = [];

    for (let s = 0; s < segCount; s++) {
      const t0 = s / segCount;
      const t1 = (s + 1) / segCount;
      const y0 = baseY - s * segH;
      const y1 = baseY - (s + 1) * segH;
      const x0 = xAt(t0);
      const x1 = xAt(t1);
      const xm = (x0 + x1) / 2;
      const ym = (y0 + y1) / 2;
      const hw0 = hwAt(t0);
      const hw1 = hwAt(t1);
      const flare0 = s === 0 ? 0.55 : 0.34;
      const flare1 = 0.34;
      const waist = (hw0 + hw1) / 2 - 0.32;

      const d = `M ${(x0 - hw0 - flare0).toFixed(2)} ${y0.toFixed(2)} Q ${(xm - waist).toFixed(2)} ${ym.toFixed(2)}, ${(x1 - hw1 - flare1).toFixed(2)} ${y1.toFixed(2)} L ${(x1 + hw1 + flare1).toFixed(2)} ${y1.toFixed(2)} Q ${(xm + waist).toFixed(2)} ${ym.toFixed(2)}, ${(x0 + hw0 + flare0).toFixed(2)} ${y0.toFixed(2)} Z`;
      segments.push({ d, x0, y0, x1, y1, xm, hw0, hw1 });
    }

    const joints: {
      nx: number;
      ny: number;
      collarHW: number;
      twigDir: number | null;
      leafSc: number;
    }[] = [];

    for (let s = 1; s < segCount; s++) {
      const t = s / segCount;
      const ny = baseY - s * segH;
      const nx = xAt(t);
      const collarHW = hwAt(t) + 0.92;
      const isUpperNode = s >= Math.max(1, segCount - 4);
      let twigDir: number | null = null;
      if (isUpperNode && (s % 2 === 1 || s === segCount - 1 || segCount <= 2)) {
        twigDir = preferDir !== 0 && s < segCount - 1 ? preferDir : s % 2 === 1 ? 1 : -1;
      }
      joints.push({ nx, ny, collarHW, twigDir, leafSc: 0.68 + 0.14 * t });
    }

    return {
      segH,
      segments,
      joints,
      topX: xAt(1),
      topY: baseY - h,
      topHW: hwAt(1),
    };
  }, [cx, baseY, h, wilted, droopDir, preferDir]);

  const moundD = `M ${(cx - 6).toFixed(1)} ${(baseY + 0.9).toFixed(1)} Q ${cx.toFixed(1)} ${(baseY - 1.9).toFixed(1)}, ${(cx + 6).toFixed(1)} ${(baseY + 0.9).toFixed(1)} Q ${cx.toFixed(1)} ${(baseY + 2.3).toFixed(1)}, ${(cx - 6).toFixed(1)} ${(baseY + 0.9).toFixed(1)} Z`;

  const spireH = Math.min(6.5, Math.max(3.8, h * 0.07));
  const hookX = geom.topX + droopDir * 6.2;
  const hookY = geom.topY + 5.2;
  const hookD = `M ${(geom.topX - geom.topHW * 0.55).toFixed(2)} ${geom.topY.toFixed(2)} Q ${(geom.topX + droopDir * 2.8).toFixed(2)} ${(geom.topY - 2.6).toFixed(2)}, ${hookX.toFixed(2)} ${hookY.toFixed(2)} Q ${(geom.topX + droopDir * 2.0).toFixed(2)} ${(geom.topY - 0.2).toFixed(2)}, ${(geom.topX + geom.topHW * 0.55).toFixed(2)} ${geom.topY.toFixed(2)} Z`;

  return (
    <g>
      {/* Root mound */}
      <path d={moundD} fill={wilted ? "#A68B5B" : "#659E52"} stroke={stroke} strokeWidth={0.85} />

      {/* Bamboo internodes */}
      {geom.segments.map((seg, idx) => (
        <g key={idx}>
          <path
            d={seg.d}
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          {!wilted && geom.segH >= 7 ? (
            <line
              x1={seg.x0 - seg.hw0 * 0.38}
              y1={seg.y0 - 1.8}
              x2={seg.x1 - seg.hw1 * 0.38}
              y2={seg.y1 + 2.0}
              stroke="#D4F9CE"
              strokeWidth={1.05}
              strokeLinecap="round"
              opacity={0.72}
            />
          ) : wilted && geom.segH >= 11 ? (
            <line
              x1={seg.xm + 0.4}
              y1={seg.y0 - 2.2}
              x2={seg.x1 + 0.3}
              y2={seg.y1 + 3.0}
              stroke="#7A561A"
              strokeWidth={0.65}
              strokeLinecap="round"
              opacity={0.5}
            />
          ) : null}
        </g>
      ))}

      {/* Double-collar bamboo joints + side twigs */}
      {geom.joints.map((j, idx) => (
        <g key={idx}>
          <rect
            x={j.nx - j.collarHW}
            y={j.ny - 1.15}
            width={j.collarHW * 2}
            height={2.3}
            rx={1.15}
            fill={wilted ? "#DFBE74" : "#A4EA9E"}
            stroke={stroke}
            strokeWidth={sw * 0.88}
          />
          <line
            x1={j.nx - j.collarHW + 0.5}
            y1={j.ny}
            x2={j.nx + j.collarHW - 0.5}
            y2={j.ny}
            stroke={stroke}
            strokeWidth={0.65}
            opacity={0.75}
          />
          {j.twigDir !== null ? (
            <TwigLeafFan
              nx={j.nx + j.twigDir * (j.collarHW * 0.82)}
              ny={j.ny}
              dir={j.twigDir}
              scale={j.leafSc}
              wilted={wilted}
            />
          ) : null}
        </g>
      ))}

      {/* Top Crown */}
      {!wilted ? (
        <g>
          <rect
            x={geom.topX - (geom.topHW + 0.75)}
            y={geom.topY - 0.4}
            width={(geom.topHW + 0.75) * 2}
            height={2.0}
            rx={1}
            fill="#A4EA9E"
            stroke={stroke}
            strokeWidth={sw * 0.85}
          />
          <path
            d={`M ${(geom.topX - geom.topHW * 0.65).toFixed(2)} ${(geom.topY - 0.2).toFixed(2)} L ${geom.topX.toFixed(2)} ${(geom.topY - spireH).toFixed(2)} L ${(geom.topX + geom.topHW * 0.65).toFixed(2)} ${(geom.topY - 0.2).toFixed(2)} Z`}
            fill="#77D872"
            stroke={stroke}
            strokeWidth={sw * 0.85}
            strokeLinejoin="round"
          />
          <g transform={`translate(${geom.topX.toFixed(2)},${(geom.topY - 0.5).toFixed(2)}) rotate(-56)`}>
            <LanceLeaf len={11.8} wid={1.45} fill="#57C059" veinColor="#C5F7C0" stroke={stroke} sw={sw * 0.8} />
          </g>
          <g transform={`translate(${geom.topX.toFixed(2)},${(geom.topY - 0.5).toFixed(2)}) rotate(-124)`}>
            <LanceLeaf len={11.0} wid={1.45} fill="#73D370" veinColor="#C5F7C0" stroke={stroke} sw={sw * 0.8} />
          </g>
          {h >= 24 ? (
            <g transform={`translate(${geom.topX.toFixed(2)},${(geom.topY - 0.5).toFixed(2)}) rotate(-24)`}>
              <LanceLeaf len={9.6} wid={1.45} fill="#43A448" veinColor="#C5F7C0" stroke={stroke} sw={sw * 0.8} />
            </g>
          ) : null}
        </g>
      ) : (
        <g>
          <rect
            x={geom.topX - (geom.topHW + 0.72)}
            y={geom.topY - 0.3}
            width={(geom.topHW + 0.72) * 2}
            height={2.0}
            rx={1}
            fill="#DFBE74"
            stroke={stroke}
            strokeWidth={sw * 0.85}
          />
          <path d={hookD} fill="#C99B42" stroke={stroke} strokeWidth={sw * 0.82} strokeLinejoin="round" />
          <g transform={`translate(${hookX.toFixed(2)},${hookY.toFixed(2)}) rotate(${droopDir > 0 ? 74 : 106})`}>
            <LanceLeaf len={10.6} wid={1.32} fill="#C89A42" veinColor="#875F1A" stroke={stroke} sw={sw * 0.78} curlAmt={droopDir * 1.8} />
          </g>
          <g transform={`translate(${geom.topX.toFixed(2)},${(geom.topY + 0.6).toFixed(2)}) rotate(${droopDir > 0 ? 112 : 68})`}>
            <LanceLeaf len={10.0} wid={1.28} fill="#B3832C" veinColor="#7D5616" stroke={stroke} sw={sw * 0.78} curlAmt={-droopDir * 1.6} />
          </g>
          {h >= 22 ? (
            <g transform={`translate(${geom.topX.toFixed(2)},${(geom.topY + 0.8).toFixed(2)}) rotate(${droopDir > 0 ? 52 : 128})`}>
              <LanceLeaf len={8.8} wid={1.18} fill="#D8B05B" veinColor="#875F1A" stroke={stroke} sw={sw * 0.78} curlAmt={droopDir * 1.5} />
            </g>
          ) : null}
        </g>
      )}

      {/* Fallen dry bamboo leaf at base of wilted Chi */}
      {wilted && h >= 24 ? (
        <g
          transform={`translate(${(cx + (hasBoth ? -3.5 : 4.2)).toFixed(1)},${(baseY + 0.8).toFixed(1)}) rotate(${hasBoth ? 168 : 11})`}
        >
          <LanceLeaf len={7.8} wid={1.05} fill="#C89A42" veinColor="#875F1A" stroke={stroke} sw={0.6} />
        </g>
      ) : null}
    </g>
  );
});

export const WeeklyBeanstalkChart = memo(function WeeklyBeanstalkChart({
  dailySeries,
  locale,
  rawLabel = false,
  avgLabel,
  ariaLabel,
}: WeeklyBeanstalkChartProps) {
  const uid = useId().replace(/:/g, "");
  const gradThu = `bam_fresh_${uid}`;
  const gradChi = `bam_dry_${uid}`;

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const selectedDay =
    dailySeries.find((day) => day.date === selectedDate) ??
    dailySeries.find((day) => day.expense > 0 || day.income > 0) ??
    dailySeries[0];
  const selectedIdx = dailySeries.indexOf(selectedDay);

  const W = 380;
  const H = 190;
  const padL = 38;
  const padR = 10;
  const padT = 24;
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

  const net = selectedDay ? selectedDay.income - selectedDay.expense : 0;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs font-extrabold text-island-bark-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#C49A45] ring-1 ring-[#6E4E15]/60" />
          {locale === "vi" ? "Chi" : "Expense"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#4BA858] ring-1 ring-[#1D5728]/60" />
          {locale === "vi" ? "Thu" : "Income"}
        </span>
        {avgExpense > 0 ? (
          <span className="inline-flex items-center rounded-full bg-island-coral-soft px-2.5 py-0.5 text-[11px] font-extrabold text-island-coral">
            {avgLabel ?? (locale === "vi" ? "TB/ngày:" : "Daily avg:")} {formatCompactMoney(avgExpense, locale)}
          </span>
        ) : null}
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block w-full select-none overflow-visible"
        role="img"
        aria-label={
          ariaLabel ??
          (locale === "vi" ? "Biểu đồ cây trúc thu chi 7 ngày" : "7-day bamboo cashflow chart")
        }
      >
        <defs>
          <linearGradient id={gradThu} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#96E485" />
            <stop offset="42%" stopColor="#4FB058" />
            <stop offset="100%" stopColor="#276C32" />
          </linearGradient>
          <linearGradient id={gradChi} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#E7CA7E" />
            <stop offset="48%" stopColor="#BE923E" />
            <stop offset="100%" stopColor="#7D581A" />
          </linearGradient>
        </defs>

        {/* Layer 1: Selected column highlight (behind dashed lines) */}
        {selectedDay ? (
          <rect
            x={padL + colW * selectedIdx + 2}
            y={padT - 10}
            width={colW - 4}
            height={plotH + 14}
            rx={12}
            fill="var(--island-honey-soft)"
          />
        ) : null}

        {/* Layer 2: Gridlines & coral dashed avg line (above highlight) */}
        {[0, axisMax / 2, axisMax].map((tick, idx) => {
          const y = yOf(tick);
          return (
            <g key={idx}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke="var(--island-border)"
                strokeOpacity={tick === 0 ? 0.95 : 0.55}
                strokeWidth={tick === 0 ? 1.8 : 1}
                strokeDasharray={tick === 0 ? undefined : "3 3"}
                strokeLinecap="round"
              />
              <text
                x={padL - 7}
                y={y + 3}
                textAnchor="end"
                fontSize={8}
                fontWeight={800}
                fill="var(--island-bark-muted)"
              >
                {formatCompactMoney(tick, locale)}
              </text>
            </g>
          );
        })}

        {avgExpense > 0 ? (
          <line
            x1={padL}
            y1={yOf(avgExpense)}
            x2={W - padR}
            y2={yOf(avgExpense)}
            stroke="#D96B52"
            strokeWidth={1.2}
            strokeDasharray="4 3"
            opacity={0.8}
          />
        ) : null}

        {/* Layer 3: Bamboo plants, compact Day Labels & Hit Targets */}
        {dailySeries.map((day, idx) => {
          const cx = padL + colW * idx + colW / 2;
          const isSelected = idx === selectedIdx;
          const hasBoth = day.expense > 0 && day.income > 0;
          const offset = hasBoth ? 9.5 : 0;
          const dayLabel = rawLabel ? day.label : translateWeekdayShort(day.label, locale);
          const pillW = Math.max(25, dayLabel.length * 5.6 + 12);

          return (
            <g key={day.date}>
              {day.expense > 0 ? (
                <BambooPlant
                  cx={cx - offset}
                  baseY={baseY}
                  h={Math.max(15, plotH * (day.expense / axisMax))}
                  kind="chi"
                  hasBoth={hasBoth}
                  gradId={gradChi}
                />
              ) : null}
              {day.income > 0 ? (
                <BambooPlant
                  cx={cx + offset}
                  baseY={baseY}
                  h={Math.max(15, plotH * (day.income / axisMax))}
                  kind="thu"
                  hasBoth={hasBoth}
                  gradId={gradThu}
                />
              ) : null}

              {isSelected ? (
                <rect
                  x={cx - pillW / 2}
                  y={H - 20}
                  width={pillW}
                  height={15}
                  rx={7.5}
                  fill="var(--island-bark)"
                />
              ) : null}
              <text
                x={cx}
                y={H - 9.8}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight={800}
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
                onClick={() => setSelectedDate(day.date)}
              />
            </g>
          );
        })}
      </svg>

      {/* Selected Day Detail Pill */}
      {selectedDay ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-island-border bg-island-honey-soft px-3.5 py-2.5">
          <span className="text-xs font-extrabold text-island-bark sm:text-sm">
            {selectedDay.detailLabel ??
              `${rawLabel ? selectedDay.label : translateWeekdayShort(selectedDay.label, locale)} (${formatDateShort(selectedDay.date, locale)})`}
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
                {formatCompactMoney(Math.abs(net), locale)}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
});
