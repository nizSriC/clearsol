"use client";

import React, { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { PublicKey, Transaction } from "@solana/web3.js";
import {
  createBurnCheckedInstruction,
  createCloseAccountInstruction,
} from "@solana/spl-token";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  ExternalLink,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  Wallet,
} from "lucide-react";
import { DEMO_WALLET_EXAMPLES } from "@/lib/curated-assets";
import type {
  CurrencyCode,
  WalletTokenHolding,
  WalletXRayReport,
} from "@/lib/types";
import { formatFiat, shortenAddress } from "@/lib/format";
import { CoingeckoBadge } from "./CoingeckoAttribution";

type WalletSubTab = "safe" | "risky" | "cleanup" | "pnl";

interface WalletPnlData {
  totalRealizedPnlUsd: number;
  totalUnrealizedPnlUsd: number;
  totalTokensTracked: number;
  winRatePct: number | null;
  bestTrade: {
    symbol: string;
    name: string;
    totalPnlUsd: number;
  } | null;
  worstTrade: {
    symbol: string;
    name: string;
    totalPnlUsd: number;
  } | null;
  tokenStats: Array<{
    address: string;
    name: string;
    symbol: string;
    realizedPnlUsd: number;
    unrealizedPnlUsd: number;
    totalPnlUsd: number;
    buys: number;
    sells: number;
  }>;
}

export function WalletCleanView({
  currency,
  initialWalletAddress,
  onInspectToken,
  onOpenAirdrops,
}: {
  currency: CurrencyCode;
  initialWalletAddress?: string | null;
  onInspectToken: (mintAddress: string) => void;
  onOpenAirdrops?: (walletAddress: string) => void;
}) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const { setVisible } = useWalletModal();

  const [addressInput, setAddressInput] = useState(initialWalletAddress ?? "");
  const [subTab, setSubTab] = useState<WalletSubTab>("safe");
  const [loading, setLoading] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [includeDust, setIncludeDust] = useState(false);
  const [report, setReport] = useState<WalletXRayReport | null>(null);
  const [pnlData, setPnlData] = useState<WalletPnlData | null>(null);
  const [loadingPnl, setLoadingPnl] = useState(false);
  const [pnlError, setPnlError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cleanupSig, setCleanupSig] = useState<string | null>(null);

  async function scanWallet(targetAddress: string) {
    const trimmed = targetAddress.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setCleanupSig(null);
    setPnlData(null);
    setPnlError(null);
    try {
      const res = await fetch(
        `/api/wallet-xray?address=${encodeURIComponent(trimmed)}`
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Could not scan wallet.");
      }
      setReport(json as WalletXRayReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wallet scan failed");
    } finally {
      setLoading(false);
    }
  }

  async function loadPnl(targetAddress: string) {
    setLoadingPnl(true);
    setPnlError(null);
    try {
      const res = await fetch(
        `/api/wallet-pnl?address=${encodeURIComponent(targetAddress)}`
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Wallet PnL unavailable.");
      }
      setPnlData(json as WalletPnlData);
    } catch (err) {
      setPnlError(
        err instanceof Error ? err.message : "Could not load Wallet PnL."
      );
    } finally {
      setLoadingPnl(false);
    }
  }

  useEffect(() => {
    if (initialWalletAddress) {
      setAddressInput(initialWalletAddress);
      scanWallet(initialWalletAddress);
      return;
    }
    if (publicKey) {
      const addr = publicKey.toBase58();
      setAddressInput(addr);
      scanWallet(addr);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialWalletAddress, publicKey]);

  const isOwnerConnected =
    Boolean(publicKey) &&
    Boolean(report) &&
    publicKey?.toBase58() === report?.walletAddress;

  async function handleReclaimSol() {
    if (!report) return;
    if (!publicKey) {
      setVisible(true);
      return;
    }
    if (!isOwnerConnected) {
      setError("Connect the wallet that owns these accounts to reclaim SOL.");
      return;
    }

    const targets: WalletTokenHolding[] = [
      ...report.emptyAccounts.filter((e) => e.canCloseDirectly),
      ...(includeDust
        ? report.holdings.filter(
            (h) => h.bucket === "empty_or_spam" && h.canBurnAndClose
          )
        : []),
    ].slice(0, 10);

    if (targets.length === 0) {
      setError("Select at least one empty or dust account to close.");
      return;
    }

    setCleaning(true);
    setError(null);
    try {
      const tx = new Transaction();
      for (const item of targets) {
        const accountPubkey = new PublicKey(item.tokenAccount);
        const progId = new PublicKey(item.programId);

        if (item.rawAmount !== "0") {
          const mintPubkey = new PublicKey(item.mint);
          tx.add(
            createBurnCheckedInstruction(
              accountPubkey,
              mintPubkey,
              publicKey,
              BigInt(item.rawAmount),
              item.decimals,
              [],
              progId
            )
          );
        }

        tx.add(
          createCloseAccountInstruction(
            accountPubkey,
            publicKey,
            publicKey,
            [],
            progId
          )
        );
      }

      const { blockhash } = await connection.getLatestBlockhash("confirmed");
      tx.recentBlockhash = blockhash;
      tx.feePayer = publicKey;

      const sig = await sendTransaction(tx, connection);
      setCleanupSig(sig);
      setTimeout(() => {
        scanWallet(publicKey.toBase58());
      }, 3000);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Cleanup transaction was cancelled or failed."
      );
    } finally {
      setCleaning(false);
    }
  }

  const safeHoldings =
    report?.holdings.filter((h) => h.bucket === "liquid_safe") ?? [];
  const riskyHoldings =
    report?.holdings.filter((h) => h.bucket === "high_risk") ?? [];
  const spamHoldings =
    report?.holdings.filter((h) => h.bucket === "empty_or_spam") ?? [];

  const totalReclaimSol = report
    ? report.reclaimableEmptySol +
      (includeDust ? report.dustReclaimableSol : 0)
    : 0;
  const totalReclaimUsd = report
    ? report.reclaimableEmptyUsd +
      (includeDust ? report.dustReclaimableUsd : 0)
    : 0;
  const totalReclaimCount = report
    ? report.reclaimableEmptyCount + (includeDust ? report.dustCount : 0)
    : 0;

  return (
    <div className="space-y-6">
      <div className="cs-card p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--cs-ink)]">
              Clean Wallet & Real Cash-Out Value
            </h1>
            <p className="mt-1 text-sm text-[var(--cs-ink-muted)]">
              Separate real cash-out value from illiquid paper hype, and reclaim
              SOL deposits locked in empty token slots.
            </p>
          </div>
          {!publicKey && (
            <button
              type="button"
              onClick={() => setVisible(true)}
              className="cs-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>Connect Wallet</span>
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            scanWallet(addressInput);
          }}
          className="mt-4 flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="cs-input-wrap flex flex-1 items-center px-4 py-3">
            <Search className="mr-3 h-4 w-4 shrink-0 text-[var(--cs-ink-subtle)]" />
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              placeholder="Paste any Solana wallet address to inspect…"
              className="w-full bg-transparent text-sm text-[var(--cs-ink)] outline-none placeholder:text-[var(--cs-ink-subtle)]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="cs-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 text-sm disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Scanning…</span>
              </>
            ) : (
              <span>X-Ray Wallet</span>
            )}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-[var(--cs-ink-subtle)]">
            Try live mainnet:
          </span>
          {DEMO_WALLET_EXAMPLES.map((demo) => (
            <button
              key={demo.address}
              type="button"
              onClick={() => {
                setAddressInput(demo.address);
                scanWallet(demo.address);
              }}
              className="cs-pill px-3 py-1 text-xs"
            >
              {demo.label}
            </button>
          ))}
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
      </div>

      {report && (
        <div className="space-y-5">
          {/* 3 Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="cs-card p-5">
              <span className="text-xs text-[var(--cs-ink-subtle)]">
                What Wallet Apps Claim
              </span>
              <p className="mt-1.5 text-2xl font-extrabold text-[var(--cs-ink)] tabular-nums">
                {formatFiat(report.paperTotalUsd, currency, report.fiatRates)}
              </p>
              <p className="mt-1 text-xs text-[var(--cs-ink-subtle)]">
                {report.solBalance.toFixed(4)} SOL + {report.holdings.length}{" "}
                tokens
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-500/30 bg-[var(--cs-forest-soft)] p-5">
              <span className="text-xs font-semibold text-[var(--cs-forest)]">
                Real Cash-Out Value Today
              </span>
              <p className="mt-1.5 text-2xl font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                {formatFiat(
                  report.realizableTotalUsd,
                  currency,
                  report.fiatRates
                )}
              </p>
              <p className="mt-1 text-xs text-[var(--cs-ink-muted)]">
                {report.illusionGapUsd > 0.5
                  ? `Filters out ${formatFiat(
                      report.illusionGapUsd,
                      currency,
                      report.fiatRates
                    )} of illiquid hype`
                  : "Backed by active Solana pools"}
              </p>
            </div>

            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5">
              <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                Locked SOL You Can Reclaim
              </span>
              <p className="mt-1.5 text-2xl font-extrabold text-amber-800 tabular-nums dark:text-amber-300">
                {(report.reclaimableEmptySol + report.dustReclaimableSol).toFixed(
                  4
                )}{" "}
                SOL
              </p>
              <p className="mt-1 text-xs text-amber-900/80 dark:text-amber-200/80">
                Worth{" "}
                {formatFiat(
                  report.reclaimableEmptyUsd + report.dustReclaimableUsd,
                  currency,
                  report.fiatRates
                )}{" "}
                in {report.reclaimableEmptyCount + report.dustCount} unused slots
              </p>
            </div>
          </div>

          {/* Sub-Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSubTab("safe")}
                className={`px-3.5 py-1.5 text-xs ${
                  subTab === "safe" ? "cs-pill-active" : "cs-pill"
                }`}
              >
                Safe & Liquid ({safeHoldings.length + 1})
              </button>
              <button
                type="button"
                onClick={() => setSubTab("risky")}
                className={`px-3.5 py-1.5 text-xs ${
                  subTab === "risky" ? "cs-pill-active" : "cs-pill"
                }`}
              >
                Volatile / Thin Pool ({riskyHoldings.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab("cleanup")}
                className={`px-3.5 py-1.5 text-xs ${
                  subTab === "cleanup" ? "cs-pill-active" : "cs-pill"
                }`}
              >
                Reclaim SOL Cleanup (
                {report.reclaimableEmptyCount + report.dustCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubTab("pnl");
                  if (!pnlData && !loadingPnl) {
                    loadPnl(report.walletAddress);
                  }
                }}
                className={`px-3.5 py-1.5 text-xs ${
                  subTab === "pnl" ? "cs-pill-active" : "cs-pill"
                }`}
              >
                Trading Reality (PnL)
              </button>
            </div>

            {onOpenAirdrops && (
              <button
                type="button"
                onClick={() => onOpenAirdrops(report.walletAddress)}
                className="text-xs font-semibold text-[var(--cs-forest)] hover:underline"
              >
                Check Airdrops for This Wallet →
              </button>
            )}
          </div>

          {subTab === "safe" && (
            <div className="cs-card p-6">
              <div className="flex items-center gap-2">
                <Coins className="h-4 w-4 text-[var(--cs-forest)]" />
                <h3 className="text-base font-bold text-[var(--cs-ink)]">
                  Safe & Easy to Cash Out
                </h3>
              </div>

              <div className="mt-4 divide-y divide-[var(--cs-border)]">
                <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-bold text-[var(--cs-ink)]">
                      Solana (SOL){" "}
                      <span className="ml-1 rounded-full bg-[var(--cs-forest-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--cs-forest)]">
                        Native
                      </span>
                    </p>
                    <p className="text-xs text-[var(--cs-ink-subtle)]">
                      {report.solBalance.toFixed(5)} SOL • Instant liquidity
                    </p>
                  </div>
                  <p className="text-sm font-bold text-[var(--cs-ink)] tabular-nums">
                    {formatFiat(report.solValueUsd, currency, report.fiatRates)}
                  </p>
                </div>

                {safeHoldings.map((item) => (
                  <div
                    key={item.tokenAccount}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--cs-ink)]">
                        {item.name} ({item.symbol})
                      </p>
                      <p className="text-xs text-[var(--cs-ink-subtle)]">
                        {item.uiAmount.toLocaleString("en-US", {
                          maximumFractionDigits: 4,
                        })}{" "}
                        {item.symbol} • {item.plainNote}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <p className="text-sm font-bold text-[var(--cs-ink)] tabular-nums">
                        {formatFiat(
                          item.realizableValueUsd,
                          currency,
                          report.fiatRates
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => onInspectToken(item.mint)}
                        className="cs-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                      >
                        <span>Inspect</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {subTab === "risky" && (
            <div className="cs-card p-6">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <h3 className="text-base font-bold text-[var(--cs-ink)]">
                  Volatile or Thin-Pool Tokens ({riskyHoldings.length})
                </h3>
              </div>

              {riskyHoldings.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--cs-ink-subtle)]">
                  No tokens in this wallet suffer from thin-pool paper
                  illusions.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[var(--cs-border)]">
                  {riskyHoldings.map((item) => (
                    <div
                      key={item.tokenAccount}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[var(--cs-ink)]">
                          {item.name} ({item.symbol})
                        </p>
                        <p className="text-xs text-amber-700 dark:text-amber-300">
                          {item.plainNote}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="text-xs text-[var(--cs-ink-subtle)] line-through tabular-nums">
                            {formatFiat(
                              item.paperValueUsd,
                              currency,
                              report.fiatRates
                            )}
                          </p>
                          <p className="text-sm font-bold text-amber-700 tabular-nums dark:text-amber-400">
                            {formatFiat(
                              item.realizableValueUsd,
                              currency,
                              report.fiatRates
                            )}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onInspectToken(item.mint)}
                          className="cs-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                        >
                          <span>Inspect</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {subTab === "cleanup" && (
            <div className="cs-card p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-xl">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--cs-forest-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--cs-forest)]">
                    <Sparkles className="h-3 w-3" />
                    Solana Account Cleanup
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-[var(--cs-ink)]">
                    {totalReclaimCount > 0
                      ? `Recover ${totalReclaimSol.toFixed(4)} SOL (${formatFiat(
                          totalReclaimUsd,
                          currency,
                          report.fiatRates
                        )}) locked in ${totalReclaimCount} leftover token slots`
                      : report.dustCount > 0
                      ? `${report.dustCount} worthless dust token${
                          report.dustCount === 1 ? "" : "s"
                        } locking ${report.dustReclaimableSol.toFixed(
                          4
                        )} SOL (${formatFiat(
                          report.dustReclaimableUsd,
                          currency,
                          report.fiatRates
                        )})`
                      : "Wallet is completely clean — 0 empty or spam slots"}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--cs-ink-muted)]">
                    Closing empty token slots refunds the ~0.002 SOL network
                    storage deposit straight back to your balance.
                  </p>

                  {report.dustCount > 0 && (
                    <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--cs-ink)]">
                      <input
                        type="checkbox"
                        checked={includeDust}
                        onChange={(e) => setIncludeDust(e.target.checked)}
                        className="h-4 w-4 rounded"
                      />
                      <span>
                        Also burn {report.dustCount} worthless dust tokens
                        (&lt;$0.10) to recover +{report.dustReclaimableSol.toFixed(4)}{" "}
                        SOL
                      </span>
                    </label>
                  )}
                </div>

                {(report.reclaimableEmptyCount > 0 || report.dustCount > 0) && (
                  <div className="flex flex-col items-end gap-1.5">
                    <button
                      type="button"
                      onClick={handleReclaimSol}
                      disabled={cleaning || totalReclaimCount === 0}
                      className="cs-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs disabled:opacity-50"
                    >
                      {cleaning ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Confirm in Wallet…</span>
                        </>
                      ) : isOwnerConnected ? (
                        <>
                          <Trash2 className="h-4 w-4" />
                          <span>Reclaim {totalReclaimSol.toFixed(4)} SOL</span>
                        </>
                      ) : (
                        <>
                          <Wallet className="h-4 w-4" />
                          <span>Connect Owner Wallet</span>
                        </>
                      )}
                    </button>
                    {!isOwnerConnected && (
                      <span className="text-[11px] text-[var(--cs-ink-subtle)]">
                        Read-only preview ({shortenAddress(report.walletAddress, 5)})
                      </span>
                    )}
                  </div>
                )}
              </div>

              {cleanupSig && (
                <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="h-4 w-4" />
                    Accounts closed — SOL refunded!
                  </span>
                  <a
                    href={`https://solscan.io/tx/${cleanupSig}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold underline"
                  >
                    Receipt <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}

              {(spamHoldings.length > 0 || report.emptyAccounts.length > 0) && (
                <div className="mt-5 divide-y divide-[var(--cs-border)] border-t border-[var(--cs-border)] pt-3 text-xs">
                  {report.emptyAccounts.slice(0, 8).map((e) => (
                    <div
                      key={e.tokenAccount}
                      className="flex items-center justify-between py-2 text-[var(--cs-ink-muted)]"
                    >
                      <span>Empty Slot ({e.symbol})</span>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        +{e.rentSol.toFixed(4)} SOL
                      </span>
                    </div>
                  ))}
                  {spamHoldings.slice(0, 8).map((d) => (
                    <div
                      key={d.tokenAccount}
                      className="flex items-center justify-between py-2 text-[var(--cs-ink-muted)]"
                    >
                      <span>
                        Dust: {d.name} ({d.symbol})
                      </span>
                      <span className="font-mono text-amber-700 dark:text-amber-400">
                        +{d.rentSol.toFixed(4)} SOL if burned
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {subTab === "pnl" && (
            <div className="cs-card space-y-5 p-6">
              <div>
                <h3 className="text-base font-bold text-[var(--cs-ink)]">
                  Trading Reality Report (CoinGecko Wallet PnL)
                </h3>
                <p className="mt-0.5 text-xs text-[var(--cs-ink-muted)]">
                  Honest summary of realized profits, open gains/losses, and win
                  rate across Solana trades.
                </p>
              </div>

              {loadingPnl ? (
                <div className="flex items-center gap-2 py-6 text-xs text-[var(--cs-ink-subtle)]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Fetching Solana Wallet PnL from CoinGecko…</span>
                </div>
              ) : pnlError ? (
                <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
                  {pnlError}
                </p>
              ) : pnlData ? (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="cs-panel p-4">
                      <span className="text-xs text-[var(--cs-ink-subtle)]">
                        Realized Profit / Loss
                      </span>
                      <p
                        className={`mt-1 text-xl font-bold tabular-nums ${
                          pnlData.totalRealizedPnlUsd >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {pnlData.totalRealizedPnlUsd >= 0 ? "+" : ""}
                        {formatFiat(
                          pnlData.totalRealizedPnlUsd,
                          currency,
                          report.fiatRates
                        )}
                      </p>
                    </div>
                    <div className="cs-panel p-4">
                      <span className="text-xs text-[var(--cs-ink-subtle)]">
                        Unrealized (Open Positions)
                      </span>
                      <p
                        className={`mt-1 text-xl font-bold tabular-nums ${
                          pnlData.totalUnrealizedPnlUsd >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {pnlData.totalUnrealizedPnlUsd >= 0 ? "+" : ""}
                        {formatFiat(
                          pnlData.totalUnrealizedPnlUsd,
                          currency,
                          report.fiatRates
                        )}
                      </p>
                    </div>
                    <div className="cs-panel p-4">
                      <span className="text-xs text-[var(--cs-ink-subtle)]">
                        Win Rate
                      </span>
                      <p className="mt-1 text-xl font-bold text-[var(--cs-ink)] tabular-nums">
                        {pnlData.winRatePct !== null
                          ? `${pnlData.winRatePct.toFixed(0)}%`
                          : "—"}
                      </p>
                      <span className="text-[11px] text-[var(--cs-ink-subtle)]">
                        Across {pnlData.totalTokensTracked} tracked tokens
                      </span>
                    </div>
                  </div>

                  {pnlData.tokenStats.length > 0 && (
                    <div className="divide-y divide-[var(--cs-border)] border-t border-[var(--cs-border)] pt-2">
                      {pnlData.tokenStats.map((t) => (
                        <div
                          key={t.address || t.symbol}
                          className="flex items-center justify-between gap-3 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[var(--cs-ink)]">
                              {t.name} ({t.symbol})
                            </p>
                            <p className="text-[11px] text-[var(--cs-ink-subtle)]">
                              {t.buys} buys • {t.sells} sells
                            </p>
                          </div>
                          <span
                            className={`font-mono font-bold tabular-nums ${
                              t.totalPnlUsd >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {t.totalPnlUsd >= 0 ? "+" : ""}
                            {formatFiat(
                              t.totalPnlUsd,
                              currency,
                              report.fiatRates
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )}

          <CoingeckoBadge onchain tier={report.apiTierUsed} />
        </div>
      )}
    </div>
  );
}
