"use client";

import { memo, useMemo, useState } from "react";
import { CategoryIcon } from "@/components/ui/category-icon";
import { MoneyText } from "@/components/ui/money-text";
import { formatVnd } from "@/lib/money";
import type { CategoryBreakdownItem } from "@/lib/analytics";

interface CategoryPieChartProps {
  items: CategoryBreakdownItem[];
}

const SIZE = 184;
const CENTER = SIZE / 2;
const RADIUS = 66;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface PieSlice {
  item: CategoryBreakdownItem;
  dashLength: number;
  dashOffset: number;
  percent: number;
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

    const gap = valid.length > 1 ? 2.5 : 0;
    let accumulated = 0;

    const computed: PieSlice[] = valid.map((item) => {
      const fraction = item.total / sum;
      const rawLength = fraction * CIRCUMFERENCE;
      const dashLength = Math.max(1.5, rawLength - gap);
      const dashOffset = -accumulated;
      accumulated += rawLength;

      return {
        item,
        dashLength,
        dashOffset,
        percent: item.sharePercent,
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
    <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-[200px_minmax(0,1fr)]">
      {/* Interactive SVG Donut/Pie Chart */}
      <div className="relative mx-auto flex h-[196px] w-[196px] shrink-0 items-center justify-center">
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`Biểu đồ tròn cơ cấu chi tiêu, tổng ${formatVnd(total)}`}
          className="-rotate-90 overflow-visible"
        >
          {/* Base track */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            stroke="var(--island-sand)"
            strokeWidth={26}
          />

          {slices.map((slice) => {
            const isActive = activeId === slice.item.categoryId;
            const isDimmed = activeId !== null && !isActive;

            return (
              <circle
                key={slice.item.categoryId}
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="none"
                stroke={slice.item.color}
                strokeWidth={isActive ? 31 : 26}
                strokeDasharray={`${slice.dashLength} ${CIRCUMFERENCE}`}
                strokeDashoffset={slice.dashOffset}
                strokeLinecap="butt"
                opacity={isDimmed ? 0.4 : 1}
                className="cursor-pointer transition-[stroke-width,opacity] duration-150"
                onMouseEnter={() => setHoveredId(slice.item.categoryId)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => togglePin(slice.item.categoryId)}
              >
                <title>
                  {slice.item.name}: {formatVnd(slice.item.total)} ({slice.percent}%)
                </title>
              </circle>
            );
          })}
        </svg>

        {/* Center Summary */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          {activeSlice ? (
            <>
              <span className="max-w-[104px] truncate text-[11px] font-bold text-island-bark-muted">
                {activeSlice.item.name}
              </span>
              <span className="font-display text-lg font-extrabold leading-tight tabular-nums text-island-bark">
                {activeSlice.percent}%
              </span>
              <span className="text-[11px] font-extrabold tabular-nums text-island-bark-muted">
                {formatVnd(activeSlice.item.total)}
              </span>
            </>
          ) : (
            <>
              <span className="text-[11px] font-bold text-island-bark-muted">Tổng chi</span>
              <span className="font-display text-base font-extrabold leading-tight tabular-nums text-island-bark">
                {formatVnd(total)}
              </span>
              <span className="mt-0.5 text-[10px] font-bold text-island-bark-muted">
                {slices.length} danh mục
              </span>
            </>
          )}
        </div>
      </div>

      {/* Synchronized Category Breakdown List */}
      <div className="space-y-2.5">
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
              className={`block w-full cursor-pointer rounded-[14px] border-2 px-2.5 py-1.5 text-left transition-all ${
                isActive
                  ? "border-island-border bg-island-sand/75"
                  : "border-transparent hover:bg-island-sand/45"
              } ${isDimmed ? "opacity-60" : "opacity-100"}`}
            >
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: item.color }}
                  >
                    <CategoryIcon name={item.icon} className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate font-bold text-island-bark">{item.name}</span>
                  <span className="text-xs font-bold text-island-bark-muted">
                    ({item.sharePercent}%)
                  </span>
                </div>
                <MoneyText amount={item.total} className="shrink-0 text-sm" />
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-island-sand">
                <div
                  className="h-full rounded-full transition-[width] duration-200"
                  style={{
                    width: `${Math.max(4, item.sharePercent)}%`,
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
