"use client";

import React, { useState } from "react";
import { ArrowUpRight, Flame, Globe, Info, ShieldCheck, X } from "lucide-react";
import { FAMILIAR_SOLANA_ASSETS } from "@/lib/curated-assets";
import type { CurrencyCode, DiscoverResponse, FiatRates } from "@/lib/types";
import { formatFiat } from "@/lib/format";
import { CoingeckoBadge } from "./CoingeckoAttribution";

const ASSET_GUIDE_BY_ID = new Map(
  FAMILIAR_SOLANA_ASSETS.map((a) => [
    a.id,
    { howItWorks: a.howItWorks, watchOut: a.watchOut },
  ])
);

type FilterTab = "all" | "cash" | "stock_gold" | "crypto" | "radar";

export function ExploreAssetsView({
  discover,
  loading,
  currency,
  rates,
  onInspectToken,
  onConvertToken,
}: {
  discover: DiscoverResponse | null;
  loading: boolean;
  currency: CurrencyCode;
  rates: FiatRates;
  onInspectToken: (mintAddress: string) => void;
  onConvertToken: (mintAddress: string, symbol: string) => void;
}) {
  const [filter, setFilter] = useState<FilterTab>("all");
  const [openInfoId, setOpenInfoId] = useState<string | null>(null);

  const familiar = discover?.familiarAssets ?? [];
  const filteredAssets = familiar.filter((a) => {
    if (filter === "all") return true;
    if (filter === "cash") return a.category === "cash";
    if (filter === "stock_gold")
      return a.category === "stock" || a.category === "commodity";
    if (filter === "crypto") return a.category === "crypto";
    return false;
  });

  function toggleInfo(id: string) {
    setOpenInfoId((prev) => (prev === id ? null : id));
  }

  return (
    <div className="space-y-6">
      <div className="cs-card p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--cs-ink)]">
              Assets you already understand on Solana
            </h1>
            <p className="mt-1.5 text-sm text-[var(--cs-ink-muted)]">
              Regulated digital dollars, tokenized US stocks, physical gold, and
              major crypto. Tap the <strong>i</strong> icon on any card to see
              how it works in plain English.
            </p>
          </div>
          <CoingeckoBadge onchain tier={discover?.apiTierUsed} />
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--cs-border)] pt-4">
          {[
            { id: "all", label: "All Verified" },
            { id: "cash", label: "Dollars & Yield" },
            { id: "stock_gold", label: "Stocks & Gold" },
            { id: "crypto", label: "Bitcoin & SOL" },
            { id: "radar", label: "Speculation Radar" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setFilter(t.id as FilterTab);
                setOpenInfoId(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs ${
                filter === t.id ? "cs-pill-active" : "cs-pill"
              }`}
            >
              {t.id === "radar" && <Flame className="h-3.5 w-3.5" />}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="cs-card h-44 animate-pulse p-5" />
          ))}
        </div>
      ) : filter === "radar" ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
            <strong>Live Speculation Contrast:</strong> Trending Solana pools
            right now. Click <em>Check Safety</em> to inspect contract traps,
            pool age, and real cash-out depth.
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(discover?.wildWestSamples ?? []).map((item) => {
              const infoOpen = openInfoId === item.tokenAddress;
              return (
                <div
                  key={item.tokenAddress}
                  className="cs-card flex flex-col justify-between p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-[var(--cs-ink)]">
                        {item.name}
                      </span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                          {item.symbol}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleInfo(item.tokenAddress)}
                          aria-label={`How ${item.name} works`}
                          title="How this works"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface-soft)] text-[var(--cs-ink-muted)] transition hover:border-[var(--cs-border-strong)] hover:text-[var(--cs-ink)]"
                        >
                          {infoOpen ? (
                            <X className="h-3.5 w-3.5" />
                          ) : (
                            <Info className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {infoOpen ? (
                      <div className="cs-panel mt-3 space-y-2 p-3 text-xs leading-relaxed">
                        <p className="text-[var(--cs-ink)]">
                          <strong className="text-[var(--cs-forest)]">
                            How it works:
                          </strong>{" "}
                          Trending community token trading on a Solana DEX pool
                          tracked live by CoinGecko.
                        </p>
                        <p className="text-amber-800 dark:text-amber-300">
                          <strong>Watch out:</strong> New hype pools can drop
                          80%+ in minutes or lack enough cash to exit cleanly.
                        </p>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs leading-relaxed text-[var(--cs-ink-muted)]">
                        {item.quickRiskNote}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 space-y-3 border-t border-[var(--cs-border)] pt-3">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-[var(--cs-ink-subtle)]">
                        Pool cash
                      </span>
                      <span className="font-bold text-[var(--cs-ink)] tabular-nums">
                        {formatFiat(item.reserveUsd, currency, rates, true)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectToken(item.tokenAddress)}
                      className="cs-btn-secondary flex w-full items-center justify-center gap-1.5 px-3 py-2 text-xs"
                    >
                      <span>Check Safety</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {filteredAssets.map((asset) => {
            const infoOpen = openInfoId === asset.id;
            return (
              <div
                key={asset.id}
                className="cs-card flex flex-col justify-between p-5 transition hover:border-[var(--cs-border-strong)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--cs-forest-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--cs-forest)]">
                      <ShieldCheck className="h-3 w-3" />
                      {asset.categoryLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleInfo(asset.id)}
                      aria-label={`How ${asset.familiarName} works`}
                      title="How this asset works"
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                        infoOpen
                          ? "border-[var(--cs-ink)] bg-[var(--cs-ink)] text-[var(--cs-surface)]"
                          : "border-[var(--cs-border)] bg-[var(--cs-surface-soft)] text-[var(--cs-ink-muted)] hover:border-[var(--cs-border-strong)] hover:text-[var(--cs-ink)]"
                      }`}
                    >
                      {infoOpen ? (
                        <X className="h-3.5 w-3.5" />
                      ) : (
                        <Info className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <h3 className="text-base font-bold text-[var(--cs-ink)]">
                      {asset.familiarName}
                    </h3>
                  </div>
                  <span className="text-[11px] text-[var(--cs-ink-subtle)]">
                    Issued by {asset.issuer}
                  </span>

                  {infoOpen ? (
                    <div className="cs-panel mt-3 space-y-2 p-3 text-xs leading-relaxed">
                      <p className="text-[var(--cs-ink)]">
                        <strong className="text-[var(--cs-forest)]">
                          How it works:
                        </strong>{" "}
                        {asset.howItWorks ||
                          ASSET_GUIDE_BY_ID.get(asset.id)?.howItWorks}
                      </p>
                      <p className="text-[var(--cs-ink-muted)]">
                        <strong className="text-[var(--cs-ink)]">
                          Good to know:
                        </strong>{" "}
                        {asset.watchOut ||
                          ASSET_GUIDE_BY_ID.get(asset.id)?.watchOut}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs leading-relaxed text-[var(--cs-ink-muted)]">
                      {asset.plainTagline}
                    </p>
                  )}
                </div>

                <div className="mt-5 space-y-3 border-t border-[var(--cs-border)] pt-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-bold text-[var(--cs-ink)] tabular-nums">
                      {formatFiat(asset.priceUsd, currency, rates)}
                    </span>
                    {asset.priceChange24h !== null && (
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          asset.priceChange24h >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {asset.priceChange24h >= 0 ? "+" : ""}
                        {asset.priceChange24h.toFixed(2)}%
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectToken(asset.mintAddress)}
                      className="cs-btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      Report
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onConvertToken(asset.mintAddress, asset.symbol)
                      }
                      className="cs-btn-primary px-2.5 py-1.5 text-xs"
                    >
                      Convert
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(filter === "all" || filter === "stock_gold") &&
        discover &&
        discover.rwaHighlights.length > 0 && (
          <div className="cs-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-[var(--cs-ink-muted)]" />
                <h3 className="text-sm font-bold text-[var(--cs-ink)]">
                  CoinGecko Global Real-World Asset (RWA) Reference Prices
                </h3>
              </div>
              <span className="text-xs text-[var(--cs-ink-subtle)]">
                Global tokenized benchmarks
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {discover.rwaHighlights.map((rwa) => (
                <div key={rwa.id} className="cs-panel p-3">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
                    {rwa.assetType}
                  </span>
                  <p className="truncate text-xs font-bold text-[var(--cs-ink)]">
                    {rwa.name}
                  </p>
                  <p className="mt-1 text-sm font-bold text-[var(--cs-ink)] tabular-nums">
                    {formatFiat(rwa.currentPrice, currency, rates)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
    </div>
  );
}
