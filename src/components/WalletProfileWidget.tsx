"use client";

import React, { useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import {
  ArrowRight,
  ArrowUpRight,
  ExternalLink,
  Gift,
  Loader2,
  RefreshCw,
  Sparkles,
  Wallet,
} from "lucide-react";
import { DEMO_WALLET_EXAMPLES } from "@/lib/curated-assets";
import type { CurrencyCode, WalletXRayReport } from "@/lib/types";
import { formatFiat, shortenAddress } from "@/lib/format";

export function WalletProfileWidget({
  currency,
  previewAddress,
  onInspectToken,
  onOpenCleanWallet,
  onOpenAirdrops,
}: {
  currency: CurrencyCode;
  previewAddress?: string | null;
  onInspectToken: (mintAddress: string) => void;
  onOpenCleanWallet: (walletAddress: string) => void;
  onOpenAirdrops: (walletAddress: string) => void;
}) {
  const { publicKey } = useWallet();
  const { setVisible } = useWalletModal();

  const [manualPreview, setManualPreview] = useState<string | null>(null);
  const [report, setReport] = useState<WalletXRayReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeAddress =
    publicKey?.toBase58() ?? previewAddress ?? manualPreview ?? null;

  async function loadProfile(addr: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/wallet-xray?address=${encodeURIComponent(addr)}`
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Could not load wallet profile");
      }
      setReport(json as WalletXRayReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load wallet");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (activeAddress) {
      loadProfile(activeAddress);
    } else {
      setReport(null);
    }
  }, [activeAddress]);

  const topHoldings = (report?.holdings ?? [])
    .filter((h) => h.bucket !== "empty_or_spam")
    .slice(0, 5);

  const reclaimableTotalSol = report
    ? report.reclaimableEmptySol + report.dustReclaimableSol
    : 0;

  return (
    <div className="cs-card p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-[var(--cs-forest)]" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--cs-ink)]">
            Wallet Profile
          </h3>
        </div>
        {activeAddress && (
          <button
            type="button"
            onClick={() => loadProfile(activeAddress)}
            disabled={loading}
            title="Refresh wallet holdings"
            className="rounded-full p-1 text-[var(--cs-ink-subtle)] transition hover:bg-[var(--cs-surface-soft)] hover:text-[var(--cs-ink)] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
          </button>
        )}
      </div>

      {!activeAddress ? (
        <div className="mt-3 space-y-3">
          <p className="text-xs leading-relaxed text-[var(--cs-ink-muted)]">
            Connect your Solana wallet to see your live portfolio, tokens held,
            real cash-out value, and unclaimed airdrops here.
          </p>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setVisible(true)}
              className="cs-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2 text-xs"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>Connect Wallet</span>
            </button>
            <button
              type="button"
              onClick={() => setManualPreview(DEMO_WALLET_EXAMPLES[0].address)}
              className="cs-btn-secondary flex w-full items-center justify-center gap-1.5 px-4 py-2 text-xs"
            >
              <span>Preview Live Mainnet Profile</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : loading && !report ? (
        <div className="mt-4 flex items-center gap-2 py-4 text-xs text-[var(--cs-ink-subtle)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading holdings for {shortenAddress(activeAddress, 4)}…</span>
        </div>
      ) : error ? (
        <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </p>
      ) : report ? (
        <div className="mt-3 space-y-4">
          {/* Address & Net Worth Header */}
          <div className="cs-panel p-3.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[var(--cs-ink)]">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {shortenAddress(report.walletAddress, 5)}
              </span>
              <a
                href={`https://solscan.io/account/${report.walletAddress}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--cs-ink-subtle)] hover:text-[var(--cs-ink)]"
              >
                <span>Solscan</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
                  Real Cash-Out Value
                </span>
                <p className="text-xl font-extrabold text-[var(--cs-ink)] tabular-nums">
                  {formatFiat(
                    report.realizableTotalUsd,
                    currency,
                    report.fiatRates
                  )}
                </p>
              </div>
              <span className="rounded-full bg-[var(--cs-forest-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--cs-forest)]">
                {report.holdings.length + 1} assets
              </span>
            </div>

            {reclaimableTotalSol > 0 && (
              <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                <Sparkles className="h-3 w-3" />
                <span>
                  +{reclaimableTotalSol.toFixed(4)} SOL locked in unused slots
                </span>
              </p>
            )}
          </div>

          {/* Holdings List */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
              <span>Tokens Held</span>
              <span>Value</span>
            </div>

            <div className="divide-y divide-[var(--cs-border)]">
              {/* Native SOL */}
              <div className="flex items-center justify-between gap-2 py-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-[var(--cs-ink)]">SOL</p>
                  <p className="font-mono text-[11px] text-[var(--cs-ink-subtle)] tabular-nums">
                    {report.solBalance.toFixed(4)} SOL
                  </p>
                </div>
                <span className="font-mono font-semibold text-[var(--cs-ink)] tabular-nums">
                  {formatFiat(report.solValueUsd, currency, report.fiatRates)}
                </span>
              </div>

              {topHoldings.map((h) => (
                <button
                  key={h.tokenAccount}
                  type="button"
                  onClick={() => onInspectToken(h.mint)}
                  className="flex w-full items-center justify-between gap-2 py-2 text-left text-xs transition hover:opacity-80"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[var(--cs-ink)]">
                      {h.symbol}
                      {h.bucket === "high_risk" && (
                        <span className="ml-1.5 rounded bg-amber-500/15 px-1 py-0.5 text-[9px] font-semibold text-amber-700 dark:text-amber-300">
                          Thin Pool
                        </span>
                      )}
                    </p>
                    <p className="truncate font-mono text-[11px] text-[var(--cs-ink-subtle)] tabular-nums">
                      {h.uiAmount.toLocaleString("en-US", {
                        maximumFractionDigits: 3,
                      })}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="font-mono font-semibold text-[var(--cs-ink)] tabular-nums">
                      {formatFiat(
                        h.realizableValueUsd,
                        currency,
                        report.fiatRates
                      )}
                    </span>
                    <ArrowUpRight className="h-3 w-3 text-[var(--cs-ink-subtle)]" />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenCleanWallet(report.walletAddress)}
              className="cs-btn-secondary inline-flex items-center justify-center gap-1 px-2.5 py-2 text-[11px]"
            >
              <Wallet className="h-3 w-3" />
              <span>Clean Wallet</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAirdrops(report.walletAddress)}
              className="cs-btn-primary inline-flex items-center justify-center gap-1 px-2.5 py-2 text-[11px]"
            >
              <Gift className="h-3 w-3" />
              <span>Airdrops</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
