"use client";

import React, { useEffect, useState } from "react";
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

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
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

  // Live RWA onchain spread cards (Solana DEX price vs CoinGecko Global RWA Benchmark)
  const rwaSpreadCards = (discover?.familiarAssets ?? []).filter(
    (a) => (a.category === "stock" || a.category === "commodity") && a.priceUsd !== null
  );

  // SVG Chart Geometry
  const chartWidth = 760;
  const chartHeight = 250;
  const padX = 46;
  const padY = 22;

  const allSeries = data?.series ?? [];
  const allMultipliers = allSeries.flatMap((s) =>
    s.points.map((p) => p.multiplier)
  );
  const minMult =
    allMultipliers.length > 0 ? Math.min(0.92, ...allMultipliers) : 0.8;
  const maxMult =
    allMultipliers.length > 0 ? Math.max(1.08, ...allMultipliers) : 1.2;
  const multSpan = Math.max(maxMult - minMult, 0.05);

  function mapY(multiplier: number): number {
    const ratio = (multiplier - minMult) / multSpan;
    return chartHeight - padY - ratio * (chartHeight - padY * 2);
  }

  function buildPath(points: CompareSeries["points"]): string {
    if (points.length < 2) return "";
    const innerW = chartWidth - padX * 2;
    return points
      .map((pt, idx) => {
        const x = padX + (idx / (points.length - 1)) * innerW;
        const y = mapY(pt.multiplier);
        return `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }

  const baselineY = mapY(1);
  const activeRates = data?.fiatRates ?? rates;

  return (
    <div className="space-y-6">
      {/* Attention-Grabbing Hero Banner */}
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

      {/* Main 2-Column Interactive Simulator + Live Spread Monitor */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left: Interactive Real-World vs Crypto Chart */}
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
                What would{" "}
                <strong className="text-[var(--cs-ink)]">
                  {formatFiat(investUsd, currency, activeRates)}
                </strong>{" "}
                invested {days} days ago be worth today—and how bumpy was the
                ride?
              </p>
            </div>

            {/* Amount + Timeframe Controls */}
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

          {/* Asset Selector Pills + Custom Token Input */}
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

          {/* Interactive SVG Multi-Line Chart */}
          <div className="cs-panel relative overflow-hidden p-4">
            {loading ? (
              <div className="flex h-60 items-center justify-center gap-2 text-xs text-[var(--cs-ink-subtle)]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading CoinGecko historical OHLCV data…</span>
              </div>
            ) : error ? (
              <p className="py-12 text-center text-xs text-rose-600 dark:text-rose-400">
                {error}
              </p>
            ) : (
              <div>
                {/* Legend */}
                <div className="mb-3 flex flex-wrap items-center gap-4 text-xs">
                  {allSeries.map((s) => (
                    <div key={s.id} className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="font-semibold text-[var(--cs-ink)]">
                        {s.symbol}
                      </span>
                      <span
                        className={`font-mono text-[11px] font-bold ${
                          s.returnPct >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {s.returnPct >= 0 ? "+" : ""}
                        {s.returnPct.toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>

                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  className="h-56 w-full overflow-visible"
                  role="img"
                  aria-label="Historical asset comparison chart"
                >
                  {/* Baseline (1.0x starting investment) */}
                  <line
                    x1={padX}
                    x2={chartWidth - padX}
                    y1={baselineY}
                    y2={baselineY}
                    stroke="currentColor"
                    strokeOpacity={0.22}
                    strokeDasharray="4 4"
                  />
                  <text
                    x={4}
                    y={baselineY + 4}
                    fill="currentColor"
                    fillOpacity={0.55}
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    Start
                  </text>

                  {/* Top & Bottom Reference Labels */}
                  <text
                    x={4}
                    y={padY + 4}
                    fill="currentColor"
                    fillOpacity={0.55}
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {Math.round((maxMult - 1) * 100) >= 0 ? "+" : ""}
                    {Math.round((maxMult - 1) * 100)}%
                  </text>
                  <text
                    x={4}
                    y={chartHeight - padY + 4}
                    fill="currentColor"
                    fillOpacity={0.55}
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {Math.round((minMult - 1) * 100)}%
                  </text>

                  {/* Asset Curves */}
                  {allSeries.map((s) => (
                    <path
                      key={s.id}
                      d={buildPath(s.points)}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                </svg>
              </div>
            )}
          </div>

          {/* Plain-English Outcome & Comfort Table */}
          {allSeries.length > 0 && (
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
                  {allSeries.map((s) => {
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
                          {spreadPct.toFixed(2)}%{" "}
                          {isFair ? "Fair" : "Spread"}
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
