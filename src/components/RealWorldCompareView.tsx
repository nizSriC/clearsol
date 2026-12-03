"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Loader2,
  Plus,
  Scale,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { CurrencyCode, DiscoverResponse, FiatRates } from "@/lib/types";
import { formatFiat } from "@/lib/format";
import { CoingeckoBadge } from "./CoingeckoAttribution";

interface CompareSeries {
  id: string;
  name: string;
  symbol: string;
  mint: string;
  color: string;
  startPriceUsd: number;
  endPriceUsd: number;
  returnPct: number;
  maxDrawdownPct: number;
  comfortLabel: string;
  points: Array<{
    ts: number;
    date: string;
    multiplier: number;
    priceUsd: number;
  }>;
}

interface CompareApiResponse {
  days: number;
  series: CompareSeries[];
  fiatRates: FiatRates;
  apiTierUsed: "pro" | "demo";
}

const COMPARE_CHOICES = [
  { id: "spyx", label: "S&P 500 (SPYx)" },
  { id: "aaplx", label: "Apple (AAPLx)" },
  { id: "nvdax", label: "NVIDIA (NVDAx)" },
  { id: "xaut", label: "Gold (XAUT0)" },
  { id: "cbbtc", label: "Bitcoin (cbBTC)" },
  { id: "sol", label: "Solana (SOL)" },
  { id: "usdy", label: "US Treasury (USDY)" },
  { id: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", label: "Bonk (BONK)" },
];

const MONTHS_SHORT = [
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

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const m = Number(parts[1]) - 1;
  const d = parts[2];
  return `${MONTHS_SHORT[m] ?? parts[1]} ${d}`;
}

export function RealWorldCompareView({
  discover,
  currency,
  rates,
  onConvertToken,
  onInspectToken,
}: {
  discover: DiscoverResponse | null;
  currency: CurrencyCode;
  rates: FiatRates;
  onConvertToken: (mint: string, symbol: string) => void;
  onInspectToken: (mint: string) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([
    "spyx",
    "xaut",
    "cbbtc",
    "sol",
  ]);
  const [days, setDays] = useState<30 | 90 | 180>(90);
  const [investUsd, setInvestUsd] = useState<number>(500);
  const [customToken, setCustomToken] = useState("");
  const [data, setData] = useState<CompareApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      setHoverIdx(null);
      try {
        const res = await fetch(
          `/api/compare-history?assets=${encodeURIComponent(
            selectedIds.join(",")
          )}&days=${days}`
        );
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || "Could not load historical comparison.");
        }
        if (!cancelled) setData(json as CompareApiResponse);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load chart");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [selectedIds, days]);

  function toggleChoice(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  }

  function handleAddCustom(e: React.FormEvent) {
    e.preventDefault();
    const val = customToken.trim();
    if (!val) return;
    setSelectedIds((prev) => {
      if (prev.includes(val)) return prev;
      return prev.length >= 4 ? [...prev.slice(1), val] : [...prev, val];
    });
    setCustomToken("");
  }

  const rwaSpreadCards = (discover?.familiarAssets ?? []).filter(
    (a) =>
      (a.category === "stock" || a.category === "commodity") &&
      a.priceUsd !== null
  );

  // Align all series onto a unified date timeline (using the longest series as x-axis reference)
  const { timelineDates, alignedSeries, minMult, maxMult } = useMemo(() => {
    const raw = data?.series ?? [];
    if (raw.length === 0) {
      return {
        timelineDates: [] as string[],
        alignedSeries: [] as Array<
          CompareSeries & {
            aligned: Array<{
              date: string;
              multiplier: number;
              priceUsd: number;
            }>;
          }
        >,
        minMult: 0.85,
        maxMult: 1.15,
      };
    }

    const dateSet = new Set<string>();
    for (const s of raw) {
      for (const p of s.points) {
        dateSet.add(p.date);
      }
    }
    const sortedDates = Array.from(dateSet).sort();

    let minM = 0.96;
    let maxM = 1.04;

    const mapped = raw.map((s) => {
      const byDate = new Map(s.points.map((p) => [p.date, p]));
      let lastKnown = s.points[0];
      const aligned = sortedDates.map((d) => {
        const hit = byDate.get(d);
        if (hit) lastKnown = hit;
        if (lastKnown.multiplier < minM) minM = lastKnown.multiplier;
        if (lastKnown.multiplier > maxM) maxM = lastKnown.multiplier;
        return {
          date: d,
          multiplier: lastKnown.multiplier,
          priceUsd: lastKnown.priceUsd,
        };
      });
      return { ...s, aligned };
    });

    const pad = Math.max((maxM - minM) * 0.12, 0.03);
    return {
      timelineDates: sortedDates,
      alignedSeries: mapped,
      minMult: Math.max(0.05, minM - pad),
      maxMult: maxM + pad,
    };
  }, [data]);

  // SVG Chart Geometry
  const chartW = 820;
  const chartH = 310;
  const padL = 68;
  const padR = 24;
  const padT = 22;
  const padB = 38;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const multSpan = Math.max(maxMult - minMult, 0.05);

  const mapX = (idx: number) =>
    timelineDates.length <= 1
      ? padL
      : padL + (idx / (timelineDates.length - 1)) * plotW;

  const mapY = (m: number) =>
    padT + plotH - ((m - minMult) / multSpan) * plotH;

  // 5 horizontal Y-axis grid ticks
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(
    (t) => minMult + t * (maxMult - minMult)
  );

  // Up to 6 vertical X-axis date ticks
  const xTickIndices = useMemo(() => {
    const n = timelineDates.length;
    if (n <= 1) return [];
    const count = Math.min(6, n);
    const idxs: number[] = [];
    for (let i = 0; i < count; i++) {
      idxs.push(Math.round((i / (count - 1)) * (n - 1)));
    }
    return Array.from(new Set(idxs));
  }, [timelineDates]);

  const baselineY = mapY(1);
  const activeRates = data?.fiatRates ?? rates;

  function handlePointerMove(e: React.MouseEvent<SVGSVGElement>) {
    if (timelineDates.length < 2) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * chartW;
    const clamped = Math.max(padL, Math.min(chartW - padR, relX));
    const idx = Math.round(
      ((clamped - padL) / plotW) * (timelineDates.length - 1)
    );
    setHoverIdx(idx);
  }

  const activeHoverDate =
    hoverIdx !== null ? timelineDates[hoverIdx] ?? null : null;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="cs-card overflow-hidden p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cs-forest-soft)] px-3 py-1 text-xs font-bold text-[var(--cs-forest)]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Long Tail Real-World Assets on Solana</span>
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[var(--cs-ink)] sm:text-3xl">
              Yes — you can buy Apple, NVIDIA, S&amp;P 500 &amp; Gold right on
              Solana.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--cs-ink-muted)]">
              No brokerage account, no bank wires, fractional ownership in under
              1 second. Compare real-world stocks and gold against Bitcoin,
              Solana, or any memecoin using live CoinGecko historical data.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() =>
                onConvertToken(
                  "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W",
                  "SPYx"
                )
              }
              className="cs-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs"
            >
              <span>Buy S&amp;P 500 with Solana</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onConvertToken(
                  "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P",
                  "XAUT0"
                )
              }
              className="cs-btn-secondary inline-flex items-center gap-2 px-5 py-2.5 text-xs"
            >
              <span>Buy Physical Gold</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main 2-Column Simulator + Live Spread Monitor */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left: Detailed Interactive Chart */}
        <section className="cs-card space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[var(--cs-forest)]" />
                <h3 className="text-base font-bold text-[var(--cs-ink)]">
                  Real-World vs. Crypto Simulator
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[var(--cs-ink-subtle)]">
                Hover the chart to inspect exact daily values for{" "}
                <strong className="text-[var(--cs-ink)]">
                  {formatFiat(investUsd, currency, activeRates)}
                </strong>{" "}
                invested {days} days ago.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface-soft)] p-0.5 text-xs font-semibold">
                {[100, 500, 1000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setInvestUsd(amt)}
                    className={`rounded-full px-2.5 py-1 transition ${
                      investUsd === amt
                        ? "bg-[var(--cs-ink)] text-[var(--cs-surface)]"
                        : "text-[var(--cs-ink-muted)] hover:text-[var(--cs-ink)]"
                    }`}
                  >
                    ${amt}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface-soft)] p-0.5 text-xs font-semibold">
                {([30, 90, 180] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDays(d)}
                    className={`rounded-full px-2.5 py-1 transition ${
                      days === d
                        ? "bg-[var(--cs-ink)] text-[var(--cs-surface)]"
                        : "text-[var(--cs-ink-muted)] hover:text-[var(--cs-ink)]"
                    }`}
                  >
                    {d}D
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Asset Selector Pills + Custom Token */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {COMPARE_CHOICES.map((c) => {
                const active = selectedIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleChoice(c.id)}
                    className={`px-3 py-1 text-xs ${
                      active ? "cs-pill-active" : "cs-pill"
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleAddCustom}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <div className="cs-input-wrap flex flex-1 items-center px-3 py-1.5">
                <input
                  type="text"
                  value={customToken}
                  onChange={(e) => setCustomToken(e.target.value)}
                  placeholder="Compare any other Solana token (type name or paste mint)…"
                  className="w-full bg-transparent text-xs text-[var(--cs-ink)] outline-none placeholder:text-[var(--cs-ink-subtle)]"
                />
              </div>
              <button
                type="submit"
                className="cs-btn-secondary inline-flex items-center justify-center gap-1 px-3.5 py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add to Chart</span>
              </button>
            </form>
          </div>

          {/* Financial-Grade Interactive Chart */}
          <div className="cs-panel relative p-4 sm:p-5">
            {loading ? (
              <div className="flex h-72 items-center justify-center gap-2 text-xs text-[var(--cs-ink-subtle)]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading CoinGecko daily OHLCV chart…</span>
              </div>
            ) : error ? (
              <p className="py-14 text-center text-xs text-rose-600 dark:text-rose-400">
                {error}
              </p>
            ) : (
              <div className="relative">
                {/* Interactive Live Legend / Hover Readout Bar */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cs-border)] pb-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    {alignedSeries.map((s) => {
                      const pt =
                        hoverIdx !== null
                          ? s.aligned[hoverIdx]
                          : s.aligned[s.aligned.length - 1];
                      const val = investUsd * (pt?.multiplier ?? 1);
                      const pct = ((pt?.multiplier ?? 1) - 1) * 100;
                      return (
                        <div
                          key={s.id}
                          className="inline-flex items-center gap-1.5"
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: s.color }}
                          />
                          <span className="font-bold text-[var(--cs-ink)]">
                            {s.symbol}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[var(--cs-ink)] tabular-nums">
                            {formatFiat(val, currency, activeRates)}
                          </span>
                          <span
                            className={`font-mono text-[11px] font-bold tabular-nums ${
                              pct >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            ({pct >= 0 ? "+" : ""}
                            {pct.toFixed(1)}%)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[var(--cs-ink-subtle)]">
                    {activeHoverDate
                      ? formatShortDate(activeHoverDate)
                      : timelineDates.length > 0
                      ? `${formatShortDate(timelineDates[0])} – ${formatShortDate(
                          timelineDates[timelineDates.length - 1]
                        )}`
                      : ""}
                  </span>
                </div>

                {/* SVG Plot */}
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="h-72 w-full cursor-crosshair select-none"
                  onMouseMove={handlePointerMove}
                  onMouseLeave={() => setHoverIdx(null)}
                  role="img"
                  aria-label="Daily historical comparison chart"
                >
                  <defs>
                    {alignedSeries[0] && (
                      <linearGradient
                        id="cs-lead-area"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={alignedSeries[0].color}
                          stopOpacity="0.16"
                        />
                        <stop
                          offset="100%"
                          stopColor={alignedSeries[0].color}
                          stopOpacity="0"
                        />
                      </linearGradient>
                    )}
                  </defs>

                  {/* Horizontal Dashed Gridlines + Y-Axis Fiat Labels */}
                  {yTicks.map((tick, i) => {
                    const y = mapY(tick);
                    const tickVal = investUsd * tick;
                    return (
                      <g key={i}>
                        <line
                          x1={padL}
                          x2={chartW - padR}
                          y1={y}
                          y2={y}
                          stroke="currentColor"
                          strokeOpacity={0.12}
                          strokeDasharray="3 4"
                        />
                        <text
                          x={padL - 8}
                          y={y + 3.5}
                          textAnchor="end"
                          fill="currentColor"
                          fillOpacity={0.6}
                          fontSize="10.5"
                          fontFamily="monospace"
                        >
                          {formatFiat(tickVal, currency, activeRates, true)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Vertical Dashed Gridlines + X-Axis Calendar Dates */}
                  {xTickIndices.map((idx) => {
                    const x = mapX(idx);
                    return (
                      <g key={idx}>
                        <line
                          x1={x}
                          x2={x}
                          y1={padT}
                          y2={padT + plotH}
                          stroke="currentColor"
                          strokeOpacity={0.1}
                          strokeDasharray="3 4"
                        />
                        <text
                          x={x}
                          y={chartH - 12}
                          textAnchor="middle"
                          fill="currentColor"
                          fillOpacity={0.65}
                          fontSize="10.5"
                          fontFamily="monospace"
                        >
                          {formatShortDate(timelineDates[idx])}
                        </text>
                      </g>
                    );
                  })}

                  {/* X & Y Axis Hairline Borders */}
                  <line
                    x1={padL}
                    x2={padL}
                    y1={padT}
                    y2={padT + plotH}
                    stroke="currentColor"
                    strokeOpacity={0.2}
                  />
                  <line
                    x1={padL}
                    x2={chartW - padR}
                    y1={padT + plotH}
                    y2={padT + plotH}
                    stroke="currentColor"
                    strokeOpacity={0.2}
                  />

                  {/* Highlighted Starting Investment Baseline (1.0x) */}
                  <line
                    x1={padL}
                    x2={chartW - padR}
                    y1={baselineY}
                    y2={baselineY}
                    stroke="currentColor"
                    strokeOpacity={0.35}
                    strokeDasharray="6 4"
                    strokeWidth={1.2}
                  />

                  {/* Subtle Area Fill Under First Series */}
                  {alignedSeries[0] && alignedSeries[0].aligned.length >= 2 && (
                    <path
                      d={`${alignedSeries[0].aligned
                        .map(
                          (pt, idx) =>
                            `${idx === 0 ? "M" : "L"}${mapX(idx).toFixed(
                              1
                            )},${mapY(pt.multiplier).toFixed(1)}`
                        )
                        .join(" ")} L${mapX(
                        alignedSeries[0].aligned.length - 1
                      ).toFixed(1)},${(padT + plotH).toFixed(1)} L${padL},${(
                        padT + plotH
                      ).toFixed(1)} Z`}
                      fill="url(#cs-lead-area)"
                    />
                  )}

                  {/* Data Lines */}
                  {alignedSeries.map((s) => {
                    const d = s.aligned
                      .map(
                        (pt, idx) =>
                          `${idx === 0 ? "M" : "L"}${mapX(idx).toFixed(
                            1
                          )},${mapY(pt.multiplier).toFixed(1)}`
                      )
                      .join(" ");
                    const lastPt = s.aligned[s.aligned.length - 1];
                    return (
                      <g key={s.id}>
                        <path
                          d={d}
                          fill="none"
                          stroke={s.color}
                          strokeWidth={2.4}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        {/* End dot */}
                        {hoverIdx === null && lastPt && (
                          <circle
                            cx={mapX(s.aligned.length - 1)}
                            cy={mapY(lastPt.multiplier)}
                            r={3.5}
                            fill={s.color}
                          />
                        )}
                      </g>
                    );
                  })}

                  {/* Interactive Hover Crosshair + Active Points */}
                  {hoverIdx !== null && (
                    <g>
                      <line
                        x1={mapX(hoverIdx)}
                        x2={mapX(hoverIdx)}
                        y1={padT}
                        y2={padT + plotH}
                        stroke="currentColor"
                        strokeOpacity={0.45}
                        strokeDasharray="4 3"
                        strokeWidth={1.2}
                      />
                      {alignedSeries.map((s) => {
                        const pt = s.aligned[hoverIdx];
                        if (!pt) return null;
                        return (
                          <circle
                            key={s.id}
                            cx={mapX(hoverIdx)}
                            cy={mapY(pt.multiplier)}
                            r={4.5}
                            fill={s.color}
                            stroke="var(--cs-surface)"
                            strokeWidth={2}
                          />
                        );
                      })}
                    </g>
                  )}
                </svg>

                {/* Floating Tooltip Box on Hover */}
                {hoverIdx !== null && activeHoverDate && (
                  <div
                    className="cs-card pointer-events-none absolute top-14 z-20 w-56 p-3 text-xs shadow-xl"
                    style={{
                      left:
                        hoverIdx > timelineDates.length * 0.6
                          ? "1.25rem"
                          : "auto",
                      right:
                        hoverIdx > timelineDates.length * 0.6
                          ? "auto"
                          : "1.25rem",
                    }}
                  >
                    <p className="border-b border-[var(--cs-border)] pb-1.5 font-mono text-[11px] font-bold text-[var(--cs-ink)]">
                      {activeHoverDate} ({formatShortDate(activeHoverDate)})
                    </p>
                    <div className="mt-2 space-y-1.5">
                      {alignedSeries.map((s) => {
                        const pt = s.aligned[hoverIdx];
                        if (!pt) return null;
                        const val = investUsd * pt.multiplier;
                        const pct = (pt.multiplier - 1) * 100;
                        return (
                          <div
                            key={s.id}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--cs-ink)]">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: s.color }}
                              />
                              {s.symbol}
                            </span>
                            <span className="font-mono tabular-nums">
                              <strong className="text-[var(--cs-ink)]">
                                {formatFiat(val, currency, activeRates)}
                              </strong>{" "}
                              <span
                                className={
                                  pct >= 0
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-rose-600 dark:text-rose-400"
                                }
                              >
                                {pct >= 0 ? "+" : ""}
                                {pct.toFixed(1)}%
                              </span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Plain-English Outcome & Comfort Table */}
          {alignedSeries.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--cs-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
                    <th className="py-2.5 pr-3">Asset</th>
                    <th className="px-3 py-2.5 text-right">Value Today</th>
                    <th className="px-3 py-2.5 text-right">{days}D Return</th>
                    <th className="px-3 py-2.5 text-right">Worst Drop</th>
                    <th className="py-2.5 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--cs-border)]">
                  {alignedSeries.map((s) => {
                    const finalUsd = investUsd * (1 + s.returnPct / 100);
                    return (
                      <tr key={s.id}>
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: s.color }}
                            />
                            <div>
                              <p className="font-bold text-[var(--cs-ink)]">
                                {s.name}
                              </p>
                              <p className="text-[11px] text-[var(--cs-ink-subtle)]">
                                {formatFiat(s.startPriceUsd, currency, activeRates)} →{" "}
                                {formatFiat(s.endPriceUsd, currency, activeRates)} •{" "}
                                {s.comfortLabel}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-[var(--cs-ink)] tabular-nums">
                          {formatFiat(finalUsd, currency, activeRates)}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-mono font-semibold tabular-nums ${
                            s.returnPct >= 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {s.returnPct >= 0 ? "+" : ""}
                          {s.returnPct.toFixed(1)}%
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-amber-700 tabular-nums dark:text-amber-300">
                          {s.maxDrawdownPct.toFixed(1)}%
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => onConvertToken(s.mint, s.symbol)}
                            className="cs-btn-secondary px-3 py-1 text-[11px]"
                          >
                            Convert
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="border-t border-[var(--cs-border)] pt-3">
            <CoingeckoBadge onchain tier={data?.apiTierUsed} />
          </div>
        </section>

        {/* Right Column: Live Tokenized Stock & Gold Spread Monitor */}
        <aside className="space-y-5">
          <div className="cs-card p-5">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-[var(--cs-forest)]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--cs-ink)]">
                Live Stock &amp; Gold Spread Check
              </h3>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--cs-ink-muted)]">
              Compares the live Solana DEX price against CoinGecko&apos;s global
              Real-World Asset reference price so you don&apos;t overpay during
              off-hours or weekends.
            </p>

            <div className="mt-4 space-y-3">
              {rwaSpreadCards.map((asset) => {
                const ref = asset.referencePriceUsd;
                const dex = asset.priceUsd;
                const spreadPct =
                  ref && dex ? ((dex - ref) / ref) * 100 : null;
                const isFair =
                  spreadPct === null || Math.abs(spreadPct) <= 1.25;

                return (
                  <div key={asset.id} className="cs-panel p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--cs-ink)]">
                        {asset.familiarName}
                      </span>
                      {spreadPct !== null && (
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                            isFair
                              ? "bg-[var(--cs-forest-soft)] text-[var(--cs-forest)]"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          {spreadPct >= 0 ? "+" : ""}
                          {spreadPct.toFixed(2)}% {isFair ? "Fair" : "Spread"}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className="text-[var(--cs-ink-subtle)]">
                          Solana DEX
                        </span>
                        <p className="font-mono font-bold text-[var(--cs-ink)] tabular-nums">
                          {formatFiat(dex, currency, activeRates)}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-[var(--cs-ink-subtle)]">
                          RWA Reference
                        </span>
                        <p className="font-mono font-semibold text-[var(--cs-ink-muted)] tabular-nums">
                          {ref ? formatFiat(ref, currency, activeRates) : "—"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between border-t border-[var(--cs-border)] pt-2">
                      <button
                        type="button"
                        onClick={() => onInspectToken(asset.mintAddress)}
                        className="text-[11px] font-semibold text-[var(--cs-ink-muted)] hover:text-[var(--cs-ink)]"
                      >
                        Safety Report
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onConvertToken(asset.mintAddress, asset.symbol)
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--cs-forest)] hover:underline"
                      >
                        <span>Buy on Solana</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
