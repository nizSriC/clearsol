"use client";

import React, { useEffect, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Gift,
  Loader2,
  LogOut,
  RefreshCw,
  Repeat,
  Sparkles,
  Wallet,
} from "lucide-react";
import type { CurrencyCode, WalletXRayReport } from "@/lib/types";
import { formatFiat, shortenAddress } from "@/lib/format";

export function WalletMenuButton({
  currency,
  onInspectToken,
  onOpenCleanWallet,
  onOpenAirdrops,
}: {
  currency: CurrencyCode;
  onInspectToken: (mintAddress: string) => void;
  onOpenCleanWallet: (walletAddress: string) => void;
  onOpenAirdrops: (walletAddress: string) => void;
}) {
  const { publicKey, wallet, disconnect, connected } = useWallet();
  const { setVisible } = useWalletModal();

  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<WalletXRayReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const address = publicKey?.toBase58() ?? null;

  async function fetchWalletProfile(addr: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/wallet-xray?address=${encodeURIComponent(addr)}`
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to load wallet");
      }
      setReport(json as WalletXRayReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load holdings");
    } finally {
      setLoading(false);
    }
  }

  // Fetch when wallet connects or when popover opens without cached data
  useEffect(() => {
    if (address) {
      fetchWalletProfile(address);
    } else {
      setReport(null);
      setOpen(false);
    }
  }, [address]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  if (!connected || !address) {
    return (
      <button
        type="button"
        onClick={() => setVisible(true)}
        className="cs-btn-primary inline-flex h-9 items-center gap-2 px-4 text-xs"
      >
        <Wallet className="h-3.5 w-3.5" />
        <span>Select Wallet</span>
      </button>
    );
  }

  const activeHoldings = (report?.holdings ?? []).filter(
    (h) => h.bucket !== "empty_or_spam"
  );
  const reclaimableSol = report
    ? report.reclaimableEmptySol + report.dustReclaimableSol
    : 0;

  function handleCopy() {
    if (!address) return;
    navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          if (!report && !loading) {
            fetchWalletProfile(address);
          }
        }}
        className="cs-btn-primary inline-flex h-9 items-center gap-2 px-3.5 text-xs"
      >
        {wallet?.adapter.icon ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={wallet.adapter.icon}
            alt={wallet.adapter.name}
            className="h-4 w-4 rounded-sm"
          />
        ) : (
          <Wallet className="h-3.5 w-3.5" />
        )}
        <span className="font-mono font-bold">
          {shortenAddress(address, 4)}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="cs-card absolute right-0 z-50 mt-2 w-80 overflow-hidden shadow-2xl sm:w-96">
          {/* Profile Header */}
          <div className="flex items-center justify-between border-b border-[var(--cs-border)] px-4 py-3">
            <div className="flex items-center gap-2.5">
              {wallet?.adapter.icon && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={wallet.adapter.icon}
                  alt={wallet.adapter.name}
                  className="h-6 w-6 rounded-md"
                />
              )}
              <div>
                <p className="font-mono text-xs font-bold text-[var(--cs-ink)]">
                  {shortenAddress(address, 6)}
                </p>
                <p className="text-[11px] text-[var(--cs-ink-subtle)]">
                  {wallet?.adapter.name ?? "Solana Wallet"} • Connected
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleCopy}
                title="Copy address"
                className="rounded-lg p-1.5 text-[var(--cs-ink-muted)] transition hover:bg-[var(--cs-surface-soft)] hover:text-[var(--cs-ink)]"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              <a
                href={`https://solscan.io/account/${address}`}
                target="_blank"
                rel="noopener noreferrer"
                title="View on Solscan"
                className="rounded-lg p-1.5 text-[var(--cs-ink-muted)] transition hover:bg-[var(--cs-surface-soft)] hover:text-[var(--cs-ink)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => fetchWalletProfile(address)}
                disabled={loading}
                title="Refresh balances"
                className="rounded-lg p-1.5 text-[var(--cs-ink-muted)] transition hover:bg-[var(--cs-surface-soft)] hover:text-[var(--cs-ink)] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>

          {/* Net Worth Summary */}
          <div className="border-b border-[var(--cs-border)] bg-[var(--cs-surface-soft)]/70 px-4 py-3.5">
            {loading && !report ? (
              <div className="flex items-center gap-2 py-2 text-xs text-[var(--cs-ink-subtle)]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Scanning Solana holdings…</span>
              </div>
            ) : error ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {error}
              </p>
            ) : report ? (
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
                      Real Cash-Out Balance
                    </span>
                    <p className="text-2xl font-extrabold text-[var(--cs-ink)] tabular-nums">
                      {formatFiat(
                        report.realizableTotalUsd,
                        currency,
                        report.fiatRates
                      )}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="rounded-full bg-[var(--cs-forest-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--cs-forest)]">
                      {activeHoldings.length + 1} active assets
                    </span>
                  </div>
                </div>

                {reclaimableSol > 0 && (
                  <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    <Sparkles className="h-3 w-3" />
                    <span>
                      +{reclaimableSol.toFixed(4)} SOL locked in unused slots
                    </span>
                  </p>
                )}
              </div>
            ) : null}
          </div>

          {/* Scrollable Token Holdings List */}
          {report && (
            <div className="max-h-60 overflow-y-auto px-4 py-2">
              <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
                <span>Tokens Holding</span>
                <span>Value ({currency.toUpperCase()})</span>
              </div>

              <div className="divide-y divide-[var(--cs-border)]">
                {/* Native SOL */}
                <div className="flex items-center justify-between gap-2 py-2 text-xs">
                  <div>
                    <p className="font-bold text-[var(--cs-ink)]">
                      Solana (SOL)
                    </p>
                    <p className="font-mono text-[11px] text-[var(--cs-ink-subtle)] tabular-nums">
                      {report.solBalance.toFixed(4)} SOL
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[var(--cs-ink)] tabular-nums">
                    {formatFiat(report.solValueUsd, currency, report.fiatRates)}
                  </span>
                </div>

                {activeHoldings.length === 0 ? (
                  <p className="py-3 text-center text-xs text-[var(--cs-ink-subtle)]">
                    No other liquid SPL tokens held right now.
                  </p>
                ) : (
                  activeHoldings.slice(0, 12).map((h) => (
                    <button
                      key={h.tokenAccount}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onInspectToken(h.mint);
                      }}
                      className="flex w-full items-center justify-between gap-2 py-2 text-left text-xs transition hover:opacity-80"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[var(--cs-ink)]">
                          {h.name}{" "}
                          <span className="font-normal text-[var(--cs-ink-subtle)]">
                            ({h.symbol})
                          </span>
                        </p>
                        <p className="font-mono text-[11px] text-[var(--cs-ink-subtle)] tabular-nums">
                          {h.uiAmount.toLocaleString("en-US", {
                            maximumFractionDigits: 4,
                          })}{" "}
                          {h.symbol}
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
                  ))
                )}
              </div>
            </div>
          )}

          {/* Quick Shortcuts */}
          <div className="grid grid-cols-2 gap-2 border-t border-[var(--cs-border)] px-4 py-3">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenCleanWallet(address);
              }}
              className="cs-btn-secondary inline-flex items-center justify-center gap-1.5 py-2 text-xs"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>Clean Wallet</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenAirdrops(address);
              }}
              className="cs-btn-primary inline-flex items-center justify-center gap-1.5 py-2 text-xs"
            >
              <Gift className="h-3.5 w-3.5" />
              <span>Airdrops</span>
            </button>
          </div>

          {/* Wallet Management Footer */}
          <div className="flex items-center justify-between border-t border-[var(--cs-border)] bg-[var(--cs-surface-soft)]/50 px-4 py-2.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setVisible(true);
              }}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--cs-ink-muted)] hover:text-[var(--cs-ink)]"
            >
              <Repeat className="h-3.5 w-3.5" />
              <span>Change wallet</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                disconnect();
              }}
              className="inline-flex items-center gap-1.5 font-medium text-rose-600 hover:underline dark:text-rose-400"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Disconnect</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
