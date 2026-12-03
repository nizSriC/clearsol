"use client";

import React, { useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { PublicKey, VersionedTransaction } from "@solana/web3.js";
import {
  ArrowRightLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { CurrencyCode, FiatRates, SafetyVerdict } from "@/lib/types";
import { formatFiat } from "@/lib/format";

const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const SOL_MINT = "So11111111111111111111111111111111111111112";

interface QuoteCheckResult {
  inputAmountUi: number;
  outputAmountUi: number;
  inputUsd: number | null;
  outputUsd: number | null;
  gapPct: number | null;
  priceImpactPct: number;
  guardStatus: "safe" | "warn" | "blocked";
  plainVerdict: string;
  quoteResponse: unknown;
}

export function ProtectedSwapCard({
  targetMint,
  targetSymbol,
  verdict,
  currency,
  rates,
  defaultDirection = "buy",
  initialAmount = "10",
}: {
  targetMint: string;
  targetSymbol: string;
  verdict: SafetyVerdict;
  currency: CurrencyCode;
  rates: FiatRates;
  defaultDirection?: "buy" | "sell";
  initialAmount?: string;
}) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const { setVisible } = useWalletModal();

  const [direction, setDirection] = useState<"buy" | "sell">(defaultDirection);
  const [baseAsset, setBaseAsset] = useState<"USDC" | "SOL">(
    targetMint === USDC_MINT ? "SOL" : "USDC"
  );
  const [amount, setAmount] = useState<string>(initialAmount);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [quoteData, setQuoteData] = useState<QuoteCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [txSig, setTxSig] = useState<string | null>(null);

  const baseMint = baseAsset === "USDC" ? USDC_MINT : SOL_MINT;
  const baseDecimals = baseAsset === "USDC" ? 6 : 9;

  const inputMint = direction === "buy" ? baseMint : targetMint;
  const outputMint = direction === "buy" ? targetMint : baseMint;
  const inputSymbol = direction === "buy" ? baseAsset : targetSymbol;
  const outputSymbol = direction === "buy" ? targetSymbol : baseAsset;

  async function resolveMintDecimals(mintStr: string): Promise<number> {
    if (mintStr === USDC_MINT) return 6;
    if (mintStr === SOL_MINT) return 9;
    const info = await connection.getParsedAccountInfo(new PublicKey(mintStr));
    const parsed = info.value?.data;
    if (parsed && "parsed" in parsed) {
      const dec = parsed.parsed?.info?.decimals;
      if (typeof dec === "number") return dec;
    }
    return 6;
  }

  async function handleCheckRate() {
    setError(null);
    setTxSig(null);
    setQuoteData(null);

    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError("Enter a positive amount first.");
      return;
    }

    setLoadingQuote(true);
    try {
      const targetDec = await resolveMintDecimals(targetMint);
      const inDec = direction === "buy" ? baseDecimals : targetDec;
      const outDec = direction === "buy" ? targetDec : baseDecimals;

      const params = new URLSearchParams({
        inputMint,
        outputMint,
        uiAmount: String(num),
        inputDecimals: String(inDec),
        outputDecimals: String(outDec),
      });

      const res = await fetch(`/api/swap-guard?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Could not verify swap rate.");
      }
      setQuoteData(json as QuoteCheckResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to check swap rate");
    } finally {
      setLoadingQuote(false);
    }
  }

  async function handleExecuteSwap() {
    if (!publicKey) {
      setVisible(true);
      return;
    }
    if (!quoteData?.quoteResponse) return;

    setExecuting(true);
    setError(null);
    try {
      const res = await fetch("/api/swap-guard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quoteResponse: quoteData.quoteResponse,
          userPublicKey: publicKey.toBase58(),
        }),
      });
      const swapJson = await res.json();
      if (!res.ok || !swapJson.swapTransaction) {
        throw new Error(swapJson.error || "Could not prepare Solana transaction.");
      }

      const rawTx = Buffer.from(swapJson.swapTransaction, "base64");
      const tx = VersionedTransaction.deserialize(rawTx);
      const sig = await sendTransaction(tx, connection);
      setTxSig(sig);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Swap was cancelled or failed in wallet."
      );
    } finally {
      setExecuting(false);
    }
  }

  return (
    <div className="cs-panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--cs-forest)]" />
          <h4 className="text-sm font-bold text-[var(--cs-ink)]">
            Price-Shielded Convert (Jupiter × CoinGecko)
          </h4>
        </div>
        <div className="inline-flex rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface)] p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setDirection("buy");
              setQuoteData(null);
            }}
            className={`rounded-full px-3 py-1 transition ${
              direction === "buy"
                ? "bg-[var(--cs-ink)] text-[var(--cs-surface)]"
                : "text-[var(--cs-ink-muted)] hover:text-[var(--cs-ink)]"
            }`}
          >
            Get {targetSymbol}
          </button>
          <button
            type="button"
            onClick={() => {
              setDirection("sell");
              setQuoteData(null);
            }}
            className={`rounded-full px-3 py-1 transition ${
              direction === "sell"
                ? "bg-[var(--cs-ink)] text-[var(--cs-surface)]"
                : "text-[var(--cs-ink-muted)] hover:text-[var(--cs-ink)]"
            }`}
          >
            Cash out {targetSymbol}
          </button>
        </div>
      </div>

      <p className="mt-1.5 text-xs text-[var(--cs-ink-muted)]">
        Compares Jupiter&apos;s live route against CoinGecko&apos;s independent
        market price and caps slippage at 1%.
      </p>

      {verdict === "danger" && direction === "buy" && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            ClearSol flagged this token as <strong>High Risk</strong>. Buying is
            discouraged because cashing back out may fail.
          </span>
        </div>
      )}

      <div className="mt-4 grid gap-2.5 sm:grid-cols-[1fr_auto_auto]">
        <div className="cs-input-wrap flex items-center bg-[var(--cs-surface)] px-3.5 py-2.5">
          <input
            type="number"
            min="0"
            step="any"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setQuoteData(null);
            }}
            placeholder="10"
            className="w-full bg-transparent text-sm font-semibold text-[var(--cs-ink)] tabular-nums outline-none"
          />
          <span className="ml-2 text-xs font-semibold text-[var(--cs-ink-subtle)]">
            {inputSymbol}
          </span>
        </div>

        {targetMint !== USDC_MINT && targetMint !== SOL_MINT && (
          <button
            type="button"
            onClick={() => {
              setBaseAsset((prev) => (prev === "USDC" ? "SOL" : "USDC"));
              setQuoteData(null);
            }}
            className="cs-btn-secondary inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
            <span>Use {baseAsset === "USDC" ? "SOL" : "USDC"}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleCheckRate}
          disabled={loadingQuote}
          className="cs-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs disabled:opacity-60"
        >
          {loadingQuote ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Checking…</span>
            </>
          ) : (
            <span>Verify Fair Rate</span>
          )}
        </button>
      </div>

      {error && (
        <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      {quoteData && (
        <div className="cs-card mt-4 space-y-3 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="text-xs text-[var(--cs-ink-subtle)]">
                Estimated receive
              </span>
              <p className="text-lg font-bold text-[var(--cs-ink)] tabular-nums">
                {quoteData.outputAmountUi.toLocaleString("en-US", {
                  maximumFractionDigits: 6,
                })}{" "}
                {outputSymbol}
              </p>
            </div>
            {quoteData.outputUsd !== null && (
              <div className="text-right">
                <span className="text-xs text-[var(--cs-ink-subtle)]">
                  CoinGecko value ({currency.toUpperCase()})
                </span>
                <p className="text-sm font-semibold text-[var(--cs-ink)] tabular-nums">
                  {formatFiat(quoteData.outputUsd, currency, rates)}
                </p>
              </div>
            )}
          </div>

          <div
            className={`rounded-xl border px-3 py-2 text-xs font-medium ${
              quoteData.guardStatus === "safe"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                : quoteData.guardStatus === "warn"
                ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-300"
            }`}
          >
            {quoteData.plainVerdict}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-[var(--cs-ink-subtle)]">
              Solana network fee: ~$0.001 • Max slippage: 1.0%
            </span>

            {quoteData.guardStatus !== "blocked" && (
              <button
                type="button"
                onClick={handleExecuteSwap}
                disabled={executing}
                className="cs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs disabled:opacity-60"
              >
                {executing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Waiting for wallet…</span>
                  </>
                ) : publicKey ? (
                  <span>Approve in Wallet</span>
                ) : (
                  <span>Connect Wallet to Swap</span>
                )}
              </button>
            )}
          </div>

          {txSig && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-4 w-4" />
                Swap sent on Solana!
              </span>
              <a
                href={`https://solscan.io/tx/${txSig}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold underline"
              >
                Receipt <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
