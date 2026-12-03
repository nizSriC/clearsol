"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  HelpCircle,
  Share2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { CurrencyCode, TokenSafetyReport } from "@/lib/types";
import { formatFiat, shortenAddress } from "@/lib/format";
import { CoingeckoBadge } from "./CoingeckoAttribution";
import { ProtectedSwapCard } from "./ProtectedSwapCard";

type PassportSubTab = "checks" | "pools" | "convert";

export function TokenPassportView({
  report,
  currency,
}: {
  report: TokenSafetyReport;
  currency: CurrencyCode;
}) {
  const [subTab, setSubTab] = useState<PassportSubTab>("checks");
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const rates = report.fiatRates;

  const bannerStyle =
    report.verdict === "trusted"
      ? {
          bg: "border-emerald-500/30 bg-emerald-500/10",
          badge: "bg-emerald-600 text-white dark:bg-emerald-400 dark:text-slate-950",
          badgeText: "Verified & Liquid",
          icon: <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />,
          scoreColor: "text-emerald-700 dark:text-emerald-400",
        }
      : report.verdict === "caution"
      ? {
          bg: "border-amber-500/30 bg-amber-500/10",
          badge: "bg-amber-600 text-white dark:bg-amber-400 dark:text-slate-950",
          badgeText: "Proceed with Caution",
          icon: <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />,
          scoreColor: "text-amber-700 dark:text-amber-400",
        }
      : {
          bg: "border-rose-500/30 bg-rose-500/10",
          badge: "bg-rose-600 text-white dark:bg-rose-400 dark:text-slate-950",
          badgeText: "High Risk — Avoid",
          icon: <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-400" />,
          scoreColor: "text-rose-700 dark:text-rose-400",
        };

  function copyAddress() {
    navigator.clipboard.writeText(report.address);
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 1800);
  }

  function copySafetyLink() {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/?token=${encodeURIComponent(
      report.address
    )}`;
    navigator.clipboard.writeText(url);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  }

  return (
    <div className="cs-card space-y-5 p-6 sm:p-7">
      {/* Top Identity Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {report.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={report.imageUrl}
              alt={report.symbol}
              className="h-11 w-11 rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface-soft)] object-cover"
            />
          ) : (
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface-soft)] text-sm font-bold text-[var(--cs-ink)]">
              {report.symbol.slice(0, 3)}
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight text-[var(--cs-ink)]">
                {report.name}
              </h2>
              <span className="rounded-full bg-[var(--cs-surface-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--cs-ink-muted)]">
                {report.symbol}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-[var(--cs-ink-subtle)]">
              <button
                type="button"
                onClick={copyAddress}
                className="inline-flex items-center gap-1 font-mono text-[var(--cs-ink-muted)] hover:text-[var(--cs-ink)]"
              >
                <span>{shortenAddress(report.address, 6)}</span>
                {copiedAddr ? (
                  <Check className="h-3 w-3 text-emerald-500" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
              <a
                href={`https://solscan.io/token/${report.address}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[var(--cs-ink)] hover:underline"
              >
                <span>Solscan</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              {report.coingeckoId && (
                <a
                  href={`https://www.coingecko.com/en/coins/${report.coingeckoId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--cs-forest)] hover:underline"
                >
                  <span>CoinGecko</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={copySafetyLink}
          className="cs-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
        >
          {copiedShare ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-500" />
              <span>Link Copied</span>
            </>
          ) : (
            <>
              <Share2 className="h-3.5 w-3.5" />
              <span>Share Safety Link</span>
            </>
          )}
        </button>
      </div>

      {/* Verdict Banner */}
      <div className={`rounded-xl border p-4 sm:p-5 ${bannerStyle.bg}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 shrink-0">{bannerStyle.icon}</div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${bannerStyle.badge}`}
                >
                  {bannerStyle.badgeText}
                </span>
                {report.gtScore !== null && (
                  <span className="text-xs font-medium text-[var(--cs-ink-muted)]">
                    CoinGecko Onchain Score: {Math.round(report.gtScore)}/100
                  </span>
                )}
              </div>
              <h3 className="mt-2 text-base font-bold text-[var(--cs-ink)]">
                {report.headline}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--cs-ink-muted)] sm:text-sm">
                {report.plainExplanation}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface)] px-4 py-2 text-right">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
              Trust Score
            </span>
            <p
              className={`text-2xl font-extrabold tabular-nums ${bannerStyle.scoreColor}`}
            >
              {report.trustScore}
              <span className="text-xs font-semibold text-[var(--cs-ink-subtle)]">
                /100
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Key Numbers */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="cs-panel p-4">
          <span className="text-xs text-[var(--cs-ink-subtle)]">
            Price ({currency.toUpperCase()})
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold text-[var(--cs-ink)] tabular-nums">
              {formatFiat(report.priceUsd, currency, rates)}
            </span>
            {report.priceChange24h !== null && (
              <span
                className={`text-xs font-semibold tabular-nums ${
                  report.priceChange24h >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {report.priceChange24h >= 0 ? "+" : ""}
                {report.priceChange24h.toFixed(2)}%
              </span>
            )}
          </div>
        </div>

        <div className="cs-panel p-4">
          <span className="text-xs text-[var(--cs-ink-subtle)]">
            Real Pool Cash
          </span>
          <p className="mt-1 text-xl font-bold text-[var(--cs-ink)] tabular-nums">
            {formatFiat(report.totalReserveUsd, currency, rates, true)}
          </p>
          <span className="text-[11px] text-[var(--cs-ink-subtle)]">
            24h vol: {formatFiat(report.volume24hUsd, currency, rates, true)}
          </span>
        </div>

        <div className="cs-panel p-4">
          <span className="text-xs text-[var(--cs-ink-subtle)]">
            {formatFiat(100, currency, rates)} Exit Test
          </span>
          <p
            className={`mt-1 text-xl font-bold tabular-nums ${
              report.cashOut100UsdEstimate !== null &&
              report.cashOut100UsdEstimate >= 95
                ? "text-emerald-700 dark:text-emerald-400"
                : report.cashOut100UsdEstimate !== null &&
                  report.cashOut100UsdEstimate >= 75
                ? "text-amber-700 dark:text-amber-400"
                : "text-rose-700 dark:text-rose-400"
            }`}
          >
            {report.cashOut100UsdEstimate !== null
              ? formatFiat(report.cashOut100UsdEstimate, currency, rates)
              : "—"}
          </p>
          <span className="text-[11px] text-[var(--cs-ink-subtle)]">
            Immediate cash-back estimate
          </span>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--cs-border)] pb-3">
        {[
          { id: "checks", label: `Safety Checks (${report.checks.length})` },
          { id: "pools", label: "Pools & Top Holders" },
          { id: "convert", label: `Convert ${report.symbol}` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as PassportSubTab)}
            className={`px-3.5 py-1.5 text-xs ${
              subTab === t.id ? "cs-pill-active" : "cs-pill"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === "checks" && (
        <div className="grid gap-3 sm:grid-cols-2">
          {report.checks.map((check) => (
            <div
              key={check.id}
              className="cs-panel flex items-start gap-3 p-4"
            >
              <div className="mt-0.5 shrink-0">
                {check.status === "good" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                ) : check.status === "warn" ? (
                  <AlertTriangle className="h-4 w-4 text-amber-500 dark:text-amber-400" />
                ) : check.status === "bad" ? (
                  <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                ) : (
                  <HelpCircle className="h-4 w-4 text-[var(--cs-ink-subtle)]" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[var(--cs-ink)]">
                  {check.label}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--cs-ink-muted)]">
                  {check.plainSummary}
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-[var(--cs-ink-subtle)]">
                  {check.rawMetric}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === "pools" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="cs-panel p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
              Active Solana Pools
            </h4>
            {report.topPools.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--cs-ink-subtle)]">
                No active DEX pools reported.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[var(--cs-border)]">
                {report.topPools.map((pool) => (
                  <div
                    key={pool.address || pool.name}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[var(--cs-ink)]">
                        {pool.name}
                      </p>
                      <p className="text-[11px] text-[var(--cs-ink-subtle)]">
                        {pool.dex} • {pool.buys24h} buys / {pool.sells24h} sells
                      </p>
                    </div>
                    <p className="font-bold text-[var(--cs-ink)] tabular-nums">
                      {formatFiat(pool.reserveUsd, currency, rates, true)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="cs-panel p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
              Top Holders
            </h4>
            {report.holders.topHolders.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--cs-ink-subtle)]">
                {report.holders.top10Pct !== null
                  ? `Top 10 wallets hold ${report.holders.top10Pct.toFixed(1)}% of supply.`
                  : "Holder breakdown available with CoinGecko Analyst key."}
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[var(--cs-border)]">
                {report.holders.topHolders.map((h, i) => (
                  <div
                    key={h.address || i}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <span className="font-mono text-[var(--cs-ink-muted)]">
                      #{i + 1} {shortenAddress(h.address, 5)}
                      {h.label ? ` (${h.label})` : ""}
                    </span>
                    <span className="font-bold text-[var(--cs-ink)] tabular-nums">
                      {h.percentage.toFixed(2)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === "convert" && (
        <ProtectedSwapCard
          targetMint={report.address}
          targetSymbol={report.symbol}
          verdict={report.verdict}
          currency={currency}
          rates={rates}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cs-border)] pt-3">
        <CoingeckoBadge onchain tier={report.apiTierUsed} />
        {subTab !== "convert" && (
          <button
            type="button"
            onClick={() => setSubTab("convert")}
            className="text-xs font-semibold text-[var(--cs-forest)] hover:underline"
          >
            Convert {report.symbol} with Price Shield →
          </button>
        )}
      </div>
    </div>
  );
}
