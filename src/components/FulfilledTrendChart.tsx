"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FulfilledTrendPoint } from "@/server/db";
import { fill } from "@/shared/i18n";
import { useLang } from "./LanguageProvider";

interface ChartPoint {
  date: string;
  shortLabel: string;
  fullLabel: string;
  count: number;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatUtcDate(isoDate: string): { shortLabel: string; fullLabel: string } {
  const [y, m, d] = isoDate.split("-").map(Number);
  const month = MONTHS[(m ?? 1) - 1] ?? "";
  const day = d ?? 1;
  return {
    shortLabel: `${month} ${day}`,
    fullLabel: `${month} ${day}, ${y ?? ""}`,
  };
}

function ChartTooltip({
  active,
  payload,
  unitLabel,
}: {
  active?: boolean;
  payload?: Array<{ value?: number; payload?: ChartPoint }>;
  unitLabel: string;
}) {
  if (!active || !payload?.length || !payload[0]?.payload) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-medium text-ink-soft">{point.fullLabel}</p>
      <p className="mt-0.5 font-mono text-sm font-semibold text-safe tabular">
        {point.count} {unitLabel}
      </p>
    </div>
  );
}

export function FulfilledTrendChart({
  data,
}: {
  data: FulfilledTrendPoint[];
}) {
  const { t } = useLang();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const chartData = useMemo<ChartPoint[]>(
    () =>
      data.map((point) => {
        const labels = formatUtcDate(point.date);
        return {
          date: point.date,
          shortLabel: labels.shortLabel,
          fullLabel: labels.fullLabel,
          count: point.count,
        };
      }),
    [data],
  );

  const totalFulfilled = useMemo(
    () => data.reduce((sum, item) => sum + item.count, 0),
    [data],
  );

  return (
    <section className="border-b border-line bg-white">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-ink sm:text-xl">
              {t.home.trendTitle}
            </h2>
            <p className="mt-1 text-xs text-ink-soft sm:text-sm">
              {totalFulfilled === 0
                ? t.home.trendEmptyNote
                : t.home.trendSubtitle}
            </p>
          </div>
          <p className="font-mono text-sm font-semibold text-safe tabular">
            {fill(t.home.trendTotalLabel, { n: totalFulfilled })}
          </p>
        </div>

        <div
          role="img"
          className="mt-5 h-48 w-full sm:h-56"
          aria-label={t.home.trendTitle}
        >
          {mounted ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="#e6dcde"
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="shortLabel"
                  tickLine={false}
                  axisLine={{ stroke: "#e6dcde" }}
                  tick={{ fill: "#5e5054", fontSize: 11 }}
                  interval={5}
                  minTickGap={24}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#5e5054", fontSize: 11 }}
                  domain={[0, (dataMax: number) => Math.max(dataMax, 4)]}
                />
                <Tooltip
                  cursor={{ stroke: "#cfc1c4", strokeWidth: 1 }}
                  content={<ChartTooltip unitLabel={t.home.trendTooltipUnit} />}
                />
                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="#186a42"
                  strokeWidth={2.25}
                  dot={false}
                  activeDot={{
                    r: 4,
                    fill: "#186a42",
                    stroke: "#ffffff",
                    strokeWidth: 2,
                  }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full w-full rounded-lg border border-line/60 bg-paper/40" />
          )}
        </div>
      </div>
    </section>
  );
}
