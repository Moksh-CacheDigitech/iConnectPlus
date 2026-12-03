"use client";

/**
 * Flat circular Recharts donut used by procurement inventory / dashboard mix charts.
 * Export names keep legacy Exploded3d* identifiers so existing call sites stay stable.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { useMemo } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { cn } from "@/lib/utils";

export type Exploded3dPieSlice = {
  key: string;
  label: string;
  value: number;
  color: string;
  href?: string;
  /** @deprecated Kept for call-site compatibility; unused in 2D pies. */
  edgeColor?: string;
};

type ChartRow = Exploded3dPieSlice & { pct: number };

type TooltipPayload = {
  name?: string;
  value?: number;
  payload?: ChartRow;
};

function PieTooltip({
  active,
  payload,
  legendMode,
}: {
  active?: boolean;
  payload?: TooltipPayload[];
  legendMode: "percent" | "count";
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  return (
    <div className="rounded-md border border-border/80 bg-card px-2 py-1 text-[11px] shadow-md">
      <p className="font-normal text-muted-foreground">{row.label}</p>
      <p className="font-semibold tabular-nums" style={{ color: row.color }}>
        {legendMode === "count"
          ? row.value.toLocaleString("en-IN")
          : `${row.pct.toFixed(1)}% · ${row.value.toLocaleString("en-IN")}`}
      </p>
    </div>
  );
}

export function Exploded3dPieChart({
  slices,
  className,
  ariaLabel,
  size = 168,
  layout = "horizontal",
  legendMode = "percent",
}: {
  slices: Exploded3dPieSlice[];
  className?: string;
  ariaLabel: string;
  size?: number;
  layout?: "horizontal" | "compact";
  /** percent = "Label: 40.0%" (colored %), count = "Label: 4" */
  legendMode?: "percent" | "count";
}) {
  const router = useRouter();

  const prepared = useMemo((): ChartRow[] => {
    const positive = slices.filter((s) => s.value > 0);
    const total = positive.reduce((sum, s) => sum + s.value, 0);
    if (total <= 0) return [];
    return positive.map((s) => ({
      ...s,
      pct: (s.value / total) * 100,
    }));
  }, [slices]);

  const total = prepared.reduce((sum, s) => sum + s.value, 0);
  if (prepared.length === 0 || total <= 0) return null;

  const outerRadius = Math.round(size * 0.42);
  const innerRadius = Math.round(size * 0.26);
  const chartBox = size;

  function onSelectSlice(slice: ChartRow) {
    if (!slice.href) return;
    router.push(slice.href);
  }

  const legend = (
    <ul
      className={cn(
        "min-w-0 space-y-2 text-[12px] leading-snug",
        layout === "compact" ? "w-full" : "flex-1",
      )}
    >
      {prepared.map((slice) => (
        <li key={slice.key} className="flex min-w-0 items-baseline gap-1">
          {legendMode === "percent" ? (
            <>
              <span className="min-w-0 truncate font-bold text-foreground">{slice.label}:</span>
              <span
                className="shrink-0 font-semibold tabular-nums"
                style={{ color: slice.color }}
              >
                {slice.pct.toFixed(1)}%
              </span>
            </>
          ) : (
            <>
              <span className="min-w-0 truncate font-bold text-foreground">{slice.label}:</span>
              <span
                className="shrink-0 font-semibold tabular-nums"
                style={{ color: slice.color }}
              >
                {slice.value.toLocaleString("en-IN")}
              </span>
            </>
          )}
          {slice.href ? (
            <Link
              href={slice.href}
              onClick={(event) => event.stopPropagation()}
              className="ml-auto inline-flex shrink-0 cursor-pointer items-center text-muted-foreground transition-colors duration-200 hover:text-foreground"
              aria-label={`Open ${slice.label}`}
            >
              <ExternalLink className="size-3.5 opacity-70" aria-hidden />
            </Link>
          ) : null}
        </li>
      ))}
    </ul>
  );

  const chart = (
    <div
      className="relative shrink-0"
      style={{ width: chartBox, height: chartBox }}
      role="img"
      aria-label={ariaLabel}
    >
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={prepared}
            dataKey="value"
            nameKey="label"
            cx="50%"
            cy="50%"
            innerRadius={innerRadius}
            outerRadius={outerRadius}
            paddingAngle={prepared.length > 1 ? 2 : 0}
            strokeWidth={0}
            onClick={(_, index) => {
              const slice = prepared[index];
              if (slice) onSelectSlice(slice);
            }}
            style={{ outline: "none" }}
          >
            {prepared.map((slice) => (
              <Cell
                key={slice.key}
                fill={slice.color}
                className={cn(
                  "transition-[opacity] duration-200 hover:opacity-90",
                  slice.href ? "cursor-pointer" : undefined,
                )}
              />
            ))}
          </Pie>
          <Tooltip content={<PieTooltip legendMode={legendMode} />} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );

  if (layout === "compact") {
    return (
      <div className={cn("flex min-w-0 flex-col items-center gap-3", className)}>
        {chart}
        {legend}
      </div>
    );
  }

  return (
    <div className={cn("flex min-w-0 items-center gap-3 sm:gap-4", className)}>
      {legend}
      {chart}
    </div>
  );
}
