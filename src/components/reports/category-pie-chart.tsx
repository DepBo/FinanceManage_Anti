"use client";

import { memo, useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { CategoryIcon } from "@/components/ui/category-icon";
import { MoneyText } from "@/components/ui/money-text";
import { formatVnd } from "@/lib/money";
import type { CategoryBreakdownItem } from "@/lib/analytics";

interface CategoryPieChartProps {
  items: CategoryBreakdownItem[];
}

const SIZE = 216;
const CX = SIZE / 2;
const CY = SIZE / 2;
const OUTER_R = 86;
const INNER_R = 52;
const POP_DISTANCE = 6;

interface PieSlice {
  item: CategoryBreakdownItem;
  path: string;
  popX: number;
  popY: number;
  isFullCircle: boolean;
}

function polarToCartesian(cx: number, cy: number, r: number, angleRad: number) {
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}

function buildDonutArcPath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  const p1 = polarToCartesian(cx, cy, outerR, startAngle);
  const p2 = polarToCartesian(cx, cy, outerR, endAngle);
  const p3 = polarToCartesian(cx, cy, innerR, endAngle);
  const p4 = polarToCartesian(cx, cy, innerR, startAngle);

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

export const CategoryPieChart = memo(function CategoryPieChart({
  items,
}: CategoryPieChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);

  const { total, slices } = useMemo(() => {
    const valid = items.filter((it) => it.total > 0);
    const sum = valid.reduce((acc, it) => acc + it.total, 0);
    if (sum <= 0) return { total: 0, slices: [] as PieSlice[] };

    if (valid.length === 1) {
      return {
        total: sum,
        slices: [
          {
            item: valid[0],
            path: "",
            popX: 0,
            popY: 0,
            isFullCircle: true,
          },
        ],
      };
    }

    // Start from 12 o'clock (-PI / 2)
    let cursor = -Math.PI / 2;
    const computed: PieSlice[] = valid.map((item) => {
      const sweep = Math.max(0.06, (item.total / sum) * Math.PI * 2);
      const start = cursor;
      const end = cursor + sweep;
      cursor = end;

      const mid = (start + end) / 2;
      return {
        item,
        path: buildDonutArcPath(CX, CY, OUTER_R, INNER_R, start, end),
        popX: Number((Math.cos(mid) * POP_DISTANCE).toFixed(2)),
        popY: Number((Math.sin(mid) * POP_DISTANCE).toFixed(2)),
        isFullCircle: false,
      };
    });

    return { total: sum, slices: computed };
  }, [items]);

  if (slices.length === 0 || total <= 0) {
    return (
      <p className="py-4 text-center text-sm font-semibold text-island-bark-muted">
        Chưa có khoản chi nào trong kỳ này.
      </p>
    );
  }

  const activeId = hoveredId ?? pinnedId;
  const activeSlice = activeId
    ? slices.find((s) => s.item.categoryId === activeId) ?? null
    : null;

  const togglePin = (id: string) => {
    setPinnedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-[224px_minmax(0,1fr)]">
      {/* Animal Island Tactile Donut Plate */}
      <div className="relative mx-auto flex h-[220px] w-[220px] shrink-0 items-center justify-center rounded-full border-2 border-island-border bg-island-sand/50 shadow-[0_4px_0_var(--island-border)]">
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`Biểu đồ tròn cơ cấu chi tiêu, tổng ${formatVnd(total)}`}
          className="overflow-visible"
        >
          {/* Decorative stitched outer ring */}
          <circle
            cx={CX}
            cy={CY}
            r={OUTER_R + 10}
            fill="none"
            stroke="var(--island-border)"
            strokeWidth={1.75}
            strokeDasharray="4 5"
            opacity={0.85}
          />

          {slices.map((slice) => {
            const isActive = activeId === slice.item.categoryId;
            const isDimmed = activeId !== null && !isActive;

            if (slice.isFullCircle) {
              return (
                <circle
                  key={slice.item.categoryId}
                  cx={CX}
                  cy={CY}
                  r={(OUTER_R + INNER_R) / 2}
                  fill="none"
                  stroke={slice.item.color}
                  strokeWidth={OUTER_R - INNER_R}
                  className="cursor-pointer transition-opacity duration-150"
                  onMouseEnter={() => setHoveredId(slice.item.categoryId)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => togglePin(slice.item.categoryId)}
                >
                  <title>
                    {slice.item.name}: {formatVnd(slice.item.total)} ({slice.item.sharePercent}%)
                  </title>
                </circle>
              );
            }

            return (
              <path
                key={slice.item.categoryId}
                d={slice.path}
                fill={slice.item.color}
                stroke="var(--island-card)"
                strokeWidth={3.2}
                strokeLinejoin="round"
                opacity={isDimmed ? 0.42 : 1}
                style={{
                  transform: isActive
                    ? `translate(${slice.popX}px, ${slice.popY}px)`
                    : "translate(0px, 0px)",
                }}
                className="cursor-pointer transition-[transform,opacity] duration-200 ease-out"
                onMouseEnter={() => setHoveredId(slice.item.categoryId)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => togglePin(slice.item.categoryId)}
              >
                <title>
                  {slice.item.name}: {formatVnd(slice.item.total)} ({slice.item.sharePercent}%)
                </title>
              </path>
            );
          })}
        </svg>

        {/* Cozy Cream Inner Medallion */}
        <div className="pointer-events-none absolute flex h-[102px] w-[102px] flex-col items-center justify-center rounded-full border-2 border-island-border bg-island-card px-2 text-center shadow-[0_3px_0_var(--island-border)]">
          {activeSlice ? (
            <>
              <span
                className="mb-0.5 flex h-6 w-6 items-center justify-center rounded-full text-white shadow-xs"
                style={{ backgroundColor: activeSlice.item.color }}
              >
                <CategoryIcon name={activeSlice.item.icon} className="h-3.5 w-3.5" />
              </span>
              <span className="max-w-[82px] truncate text-[10px] font-extrabold text-island-bark-muted">
                {activeSlice.item.name}
              </span>
              <span className="font-display text-base font-extrabold leading-none tabular-nums text-island-bark">
                {activeSlice.item.sharePercent}%
              </span>
              <span className="mt-0.5 text-[10px] font-extrabold tabular-nums text-island-bark-muted">
                {formatVnd(activeSlice.item.total)}
              </span>
            </>
          ) : (
            <>
              <span className="mb-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-island-honey-soft text-island-honey-ink">
                <Sparkles aria-hidden="true" className="h-3 w-3" strokeWidth={2.5} />
              </span>
              <span className="text-[10px] font-bold text-island-bark-muted">Tổng chi</span>
              <span className="max-w-[88px] truncate font-display text-[15px] font-extrabold leading-tight tabular-nums text-island-bark">
                {formatVnd(total)}
              </span>
              <span className="mt-0.5 rounded-full bg-island-sand px-2 py-0.5 text-[9px] font-extrabold text-island-bark-muted">
                {slices.length} danh mục
              </span>
            </>
          )}
        </div>
      </div>

      {/* Synchronized Tactile Category Rows */}
      <div className="space-y-2">
        {slices.map(({ item }) => {
          const isActive = activeId === item.categoryId;
          const isDimmed = activeId !== null && !isActive;

          return (
            <button
              key={item.categoryId}
              type="button"
              onMouseEnter={() => setHoveredId(item.categoryId)}
              onMouseLeave={() => setHoveredId(null)}
              onFocus={() => setHoveredId(item.categoryId)}
              onBlur={() => setHoveredId(null)}
              onClick={() => togglePin(item.categoryId)}
              className={`block w-full cursor-pointer rounded-[16px] border-2 px-3 py-2 text-left transition-all ${
                isActive
                  ? "border-island-border bg-island-sand/85 shadow-[0_3px_0_var(--island-border)]"
                  : "border-transparent bg-island-sand/30 hover:border-island-border/60 hover:bg-island-sand/55"
              } ${isDimmed ? "opacity-55" : "opacity-100"}`}
            >
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-island-card text-white shadow-xs"
                    style={{ backgroundColor: item.color }}
                  >
                    <CategoryIcon name={item.icon} className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate font-bold text-island-bark">{item.name}</span>
                  <span className="rounded-full bg-island-card px-2 py-0.5 text-[11px] font-extrabold text-island-bark-muted">
                    {item.sharePercent}%
                  </span>
                </div>
                <MoneyText amount={item.total} className="shrink-0 text-sm" />
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full border border-island-border/60 bg-island-card/80 p-[1px]">
                <div
                  className="h-full rounded-full transition-[width] duration-200"
                  style={{
                    width: `${Math.max(5, item.sharePercent)}%`,
                    backgroundColor: item.color,
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
});
