"use client";

import { memo, useMemo, useState } from "react";
import { Eye, Sparkles } from "lucide-react";
import { CategoryIcon } from "@/components/ui/category-icon";
import { MoneyText } from "@/components/ui/money-text";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { getAppMessages, translateCategoryName } from "@/lib/i18n";
import { formatVnd } from "@/lib/money";
import type { CategoryBreakdownItem } from "@/lib/analytics";

interface CategoryPieChartProps {
  items: CategoryBreakdownItem[];
  onInspectCategory?: (categoryId: string) => void;
}

const SIZE = 228;
const CX = SIZE / 2;
const CY = SIZE / 2;
const PLATE_R = 104;
const CRUST_R = 84;
const FILLING_R = 73;
const POP_DISTANCE = 9;

interface PieSlice {
  item: CategoryBreakdownItem;
  crustPath: string;
  fillingPath: string;
  glossPath: string;
  crimps: Array<{ x: number; y: number }>;
  labelPos: { x: number; y: number } | null;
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

function buildWedgePath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  const p1 = polarToCartesian(cx, cy, r, startAngle);
  const p2 = polarToCartesian(cx, cy, r, endAngle);

  return [
    `M ${cx} ${cy}`,
    `L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${r} ${r} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function buildArcPath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  const p1 = polarToCartesian(cx, cy, r, startAngle);
  const p2 = polarToCartesian(cx, cy, r, endAngle);
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
}

function buildCrimps(startAngle: number, endAngle: number): Array<{ x: number; y: number }> {
  const step = 0.24; // ~14 deg per scalloped crust bump
  const points: Array<{ x: number; y: number }> = [];
  for (let a = startAngle + step / 2; a < endAngle - 0.04; a += step) {
    points.push(polarToCartesian(CX, CY, CRUST_R - 4.5, a));
  }
  return points;
}

export const CategoryPieChart = memo(function CategoryPieChart({
  items,
  onInspectCategory,
}: CategoryPieChartProps) {
  const { locale } = useIslandApp();
  const t = getAppMessages(locale).reports;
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
            crustPath: "",
            fillingPath: "",
            glossPath: buildArcPath(CX, CY, FILLING_R - 11, -Math.PI * 0.78, -Math.PI * 0.18),
            crimps: buildCrimps(0, Math.PI * 2),
            labelPos: { x: CX, y: CY },
            popX: 0,
            popY: 0,
            isFullCircle: true,
          },
        ],
      };
    }

    let cursor = -Math.PI / 2;
    const computed: PieSlice[] = valid.map((item) => {
      const sweep = (item.total / sum) * Math.PI * 2;
      const start = cursor;
      const end = cursor + sweep;
      cursor = end;

      const mid = (start + end) / 2;
      const glossPad = Math.min(0.14, sweep * 0.22);
      const hasGloss = sweep > 0.35;
      const showLabel = sweep >= 0.48; // >= ~8%

      return {
        item,
        crustPath: buildWedgePath(CX, CY, CRUST_R, start, end),
        fillingPath: buildWedgePath(CX, CY, FILLING_R, start, end),
        glossPath: hasGloss
          ? buildArcPath(CX, CY, FILLING_R - 10, start + glossPad, end - glossPad)
          : "",
        crimps: buildCrimps(start, end),
        labelPos: showLabel ? polarToCartesian(CX, CY, FILLING_R * 0.58, mid) : null,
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
        {t.pieEmpty}
      </p>
    );
  }

  const rawActiveId = hoveredId ?? pinnedId;
  const activeSlice = rawActiveId
    ? slices.find((s) => s.item.categoryId === rawActiveId) ?? null
    : null;
  const activeId = activeSlice ? activeSlice.item.categoryId : null;

  const togglePin = (id: string) => {
    setPinnedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-[240px_minmax(0,1fr)]">
      {/* Animal Island Baked Pie on Ceramic Plate */}
      <div className="flex flex-col items-center gap-2.5">
        <div className="relative flex h-[228px] w-[228px] shrink-0 items-center justify-center">
          <svg
            width={SIZE}
            height={SIZE}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            role="img"
            aria-label={t.pieAria(formatVnd(total))}
            className="overflow-visible"
          >
            {/* Soft shadow under the ceramic plate */}
            <circle cx={CX} cy={CY + 5} r={PLATE_R} fill="var(--island-border)" opacity={0.55} />

            {/* Ceramic Plate base */}
            <circle
              cx={CX}
              cy={CY}
              r={PLATE_R}
              fill="var(--island-card)"
              stroke="var(--island-border)"
              strokeWidth={2.5}
            />

            {/* Plate inner glaze rim */}
            <circle
              cx={CX}
              cy={CY}
              r={PLATE_R - 10}
              fill="var(--island-sand)"
              fillOpacity={0.45}
              stroke="var(--island-border)"
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />

            {/* Warm shadow right beneath the baked pie */}
            <circle cx={CX} cy={CY + 4} r={CRUST_R + 1} fill="#5B3E26" opacity={0.14} />

            {/* Sliced Baked Pie */}
            {slices.map((slice) => {
              const isActive = activeId === slice.item.categoryId;
              const isDimmed = activeId !== null && !isActive;

              if (slice.isFullCircle) {
                return (
                  <g
                    key={slice.item.categoryId}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredId(slice.item.categoryId)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => togglePin(slice.item.categoryId)}
                  >
                    <title>
                      {translateCategoryName(slice.item.name, locale, slice.item.isDefault)}: {formatVnd(slice.item.total)} ({slice.item.sharePercent}%)
                    </title>
                    {/* Golden crust */}
                    <circle
                      cx={CX}
                      cy={CY}
                      r={CRUST_R}
                      fill="#E5AA58"
                      stroke="#B97B2E"
                      strokeWidth={2}
                    />
                    {slice.crimps.map((pt, idx) => (
                      <circle
                        key={idx}
                        cx={pt.x}
                        cy={pt.y}
                        r={3.2}
                        fill="#F4C982"
                        stroke="#C88A3A"
                        strokeWidth={0.8}
                      />
                    ))}
                    {/* Pie filling */}
                    <circle
                      cx={CX}
                      cy={CY}
                      r={FILLING_R}
                      fill={slice.item.color}
                      stroke="#FFF6E5"
                      strokeWidth={2.2}
                    />
                    <path
                      d={slice.glossPath}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={4}
                      strokeLinecap="round"
                      opacity={0.26}
                    />
                    <text
                      x={CX}
                      y={CY + 5}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="16"
                      fontWeight="800"
                      style={{ paintOrder: "stroke", stroke: "rgba(59,39,24,0.45)", strokeWidth: 3 }}
                    >
                      100%
                    </text>
                  </g>
                );
              }

              return (
                <g
                  key={slice.item.categoryId}
                  opacity={isDimmed ? 0.45 : 1}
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
                    {translateCategoryName(slice.item.name, locale, slice.item.isDefault)}: {formatVnd(slice.item.total)} ({slice.item.sharePercent}%)
                  </title>

                  {/* Baked golden pie crust wedge */}
                  <path
                    d={slice.crustPath}
                    fill="#E5AA58"
                    stroke="#B97B2E"
                    strokeWidth={1.8}
                    strokeLinejoin="round"
                  />

                  {/* Scalloped pastry crust crimps */}
                  {slice.crimps.map((pt, idx) => (
                    <circle
                      key={idx}
                      cx={pt.x}
                      cy={pt.y}
                      r={2.9}
                      fill="#F5CC86"
                      stroke="#C58636"
                      strokeWidth={0.75}
                    />
                  ))}

                  {/* Colorful fruit/jam filling wedge */}
                  <path
                    d={slice.fillingPath}
                    fill={slice.item.color}
                    stroke="#FFF6E5"
                    strokeWidth={2.2}
                    strokeLinejoin="round"
                  />

                  {/* Soft glossy glaze sheen */}
                  {slice.glossPath ? (
                    <path
                      d={slice.glossPath}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={3.5}
                      strokeLinecap="round"
                      opacity={0.25}
                    />
                  ) : null}

                  {/* Slice percentage readout */}
                  {slice.labelPos ? (
                    <text
                      x={slice.labelPos.x}
                      y={slice.labelPos.y + 4}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="11.5"
                      fontWeight="800"
                      style={{
                        paintOrder: "stroke",
                        stroke: "rgba(59,39,24,0.45)",
                        strokeWidth: 2.8,
                      }}
                    >
                      {slice.item.sharePercent}%
                    </text>
                  ) : null}
                </g>
              );
            })}

            {/* Tiny cream pastry center dot where cut lines meet */}
            {slices.length > 1 ? (
              <circle
                cx={CX}
                cy={CY}
                r={4.2}
                fill="#FFF6E5"
                stroke="#C58636"
                strokeWidth={1.2}
                className="pointer-events-none"
              />
            ) : null}
          </svg>
        </div>

        {/* Cozy Plate Caption Pill */}
        <div className="inline-flex max-w-full items-center gap-2 rounded-full border-2 border-island-border bg-island-sand/70 px-3 py-1.5 text-xs font-bold text-island-bark shadow-[0_2px_0_var(--island-border)]">
          {activeSlice ? (
            <>
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: activeSlice.item.color }}
              >
                <CategoryIcon name={activeSlice.item.icon} className="h-3 w-3" />
              </span>
              <span className="max-w-[92px] truncate font-extrabold">
                {translateCategoryName(activeSlice.item.name, locale, activeSlice.item.isDefault)}
              </span>
              <span className="tabular-nums text-island-bark-muted">
                {formatVnd(activeSlice.item.total)}
              </span>
            </>
          ) : (
            <>
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-island-honey-ink" />
              <span className="text-island-bark-muted">{t.pieTotalPrefix}</span>
              <span className="font-display text-sm font-extrabold tabular-nums">
                {formatVnd(total)}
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
            <div
              key={item.categoryId}
              onMouseEnter={() => setHoveredId(item.categoryId)}
              onMouseLeave={() => setHoveredId(null)}
              className={`flex items-center gap-2 rounded-[16px] border-2 px-3 py-2 transition-all ${
                isActive
                  ? "border-island-border bg-island-sand/85 shadow-[0_3px_0_var(--island-border)]"
                  : "border-transparent bg-island-sand/30 hover:border-island-border/60 hover:bg-island-sand/55"
              } ${isDimmed ? "opacity-55" : "opacity-100"}`}
            >
              <button
                type="button"
                onFocus={() => setHoveredId(item.categoryId)}
                onBlur={() => setHoveredId(null)}
                onClick={() => togglePin(item.categoryId)}
                className="min-w-0 flex-1 cursor-pointer text-left"
              >
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-island-card text-white shadow-xs"
                      style={{ backgroundColor: item.color }}
                    >
                      <CategoryIcon name={item.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate font-bold text-island-bark">
                      {translateCategoryName(item.name, locale, item.isDefault)}
                    </span>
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

              {onInspectCategory ? (
                <button
                  type="button"
                  onClick={() => onInspectCategory(item.categoryId)}
                  aria-label={
                    locale === "vi"
                      ? `Xem giao dịch ${translateCategoryName(item.name, locale, item.isDefault)} trong Sổ tuần`
                      : `View ${translateCategoryName(item.name, locale, item.isDefault)} in Weekly Ledger`
                  }
                  title={locale === "vi" ? "Xem trong Sổ tuần" : "View in Weekly Ledger"}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-card text-island-bark-muted shadow-[0_2px_0_var(--island-border)] transition-colors hover:border-island-leaf hover:bg-island-leaf-soft hover:text-island-leaf-ink active:translate-y-[1px]"
                >
                  <Eye className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
});
