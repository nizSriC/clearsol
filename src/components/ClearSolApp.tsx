"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  ArrowRightLeft,
  Building2,
  CheckCircle2,
  Gift,
  Loader2,
  Lock,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  Wallet,
} from "lucide-react";
import { QUICK_CHECK_EXAMPLES } from "@/lib/curated-assets";
import type {
  CurrencyCode,
  DiscoverResponse,
  FiatRates,
  TokenSafetyReport,
} from "@/lib/types";
import { shortenAddress } from "@/lib/format";
import { CoingeckoBadge } from "./CoingeckoAttribution";
import { TokenPassportView } from "./TokenPassportView";
import { ExploreAssetsView } from "./ExploreAssetsView";
import { StandaloneConvertView } from "./StandaloneConvertView";
import { WalletCleanView } from "./WalletCleanView";
import { AirdropsCheckView } from "./AirdropsCheckView";

const WalletMultiButtonDynamic = dynamic(
  async () =>
    (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

type MainTab = "check" | "explore" | "convert" | "wallet" | "airdrops";

const FALLBACK_RATES: FiatRates = {
  usd: 1,
  brl: 5.8,
  eur: 0.93,
  solUsd: 180,
};

export function ClearSolApp() {
  const searchParams = useSearchParams();
  const initialTokenParam = searchParams.get("token");

  const [tab, setTab] = useState<MainTab>("check");
  const [currency, setCurrency] = useState<CurrencyCode>("usd");
  const [darkMode, setDarkMode] = useState(false);

  const [discover, setDiscover] = useState<DiscoverResponse | null>(null);
  const [loadingDiscover, setLoadingDiscover] = useState(true);

  const [query, setQuery] = useState(initialTokenParam ?? "");
  const [checkingToken, setCheckingToken] = useState(false);
  const [tokenReport, setTokenReport] = useState<TokenSafetyReport | null>(null);
  const [detectedWallet, setDetectedWallet] = useState<string | null>(null);
  const [routedWalletAddress, setRoutedWalletAddress] = useState<string | null>(
    null
  );
  const [convertTarget, setConvertTarget] = useState<{
    mint: string;
    symbol: string;
  } | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);

  const activeRates =
    tokenReport?.fiatRates ?? discover?.fiatRates ?? FALLBACK_RATES;

  useEffect(() => {
    const saved = window.localStorage.getItem("clearsol-theme");
    const isDark = saved === "dark";
    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  function toggleDarkMode() {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      window.localStorage.setItem("clearsol-theme", next ? "dark" : "light");
      return next;
    });
  }

  async function runTokenCheck(input: string) {
    const trimmed = input.trim();
    if (!trimmed) return;
    setTab("check");
    setCheckingToken(true);
    setCheckError(null);
    setDetectedWallet(null);
    try {
      const res = await fetch(
        `/api/token-check?q=${encodeURIComponent(trimmed)}`
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Unable to inspect token.");
      }

      if (json.kind === "wallet_detected" && json.walletAddress) {
        setTokenReport(null);
        setDetectedWallet(json.walletAddress as string);
        return;
      }

      const reportData = (json.report ?? json) as TokenSafetyReport;
      setTokenReport(reportData);
    } catch (err) {
      setCheckError(err instanceof Error ? err.message : "Token check failed");
    } finally {
      setCheckingToken(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/discover");
        if (res.ok) {
          const json = (await res.json()) as DiscoverResponse;
          if (!cancelled) setDiscover(json);
        }
      } catch {
        // non-fatal
      } finally {
        if (!cancelled) setLoadingDiscover(false);
      }
    })();

    if (initialTokenParam) {
      runTokenCheck(initialTokenParam);
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const NAV_TABS: Array<{
    id: MainTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "check",
      label: "Safety Check",
      icon: <ShieldCheck className="h-4 w-4" />,
    },
    {
      id: "explore",
      label: "Explore Assets",
      icon: <Building2 className="h-4 w-4" />,
    },
    {
      id: "convert",
      label: "Convert",
      icon: <ArrowRightLeft className="h-4 w-4" />,
    },
    {
      id: "wallet",
      label: "Clean Wallet",
      icon: <Wallet className="h-4 w-4" />,
    },
    {
      id: "airdrops",
      label: "Airdrops & FAQ",
      icon: <Gift className="h-4 w-4" />,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--cs-canvas)] text-[var(--cs-ink)] transition-colors duration-150">
      {/* Unified Sticky Fintech Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--cs-border)] bg-[var(--cs-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 pt-3.5 pb-3 sm:px-8">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setTab("check");
              setTokenReport(null);
              setDetectedWallet(null);
              setQuery("");
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--cs-primary)] text-[var(--cs-primary-ink)]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-extrabold tracking-tight text-[var(--cs-ink)]">
                ClearSol
              </span>
              <span className="hidden text-xs font-medium text-[var(--cs-ink-subtle)] sm:inline">
                Solana in plain English
              </span>
            </div>
          </button>

          {/* Right Controls: Theme + Currency + Wallet */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label={
                darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface-soft)] text-[var(--cs-ink-muted)] transition hover:border-[var(--cs-border-strong)] hover:text-[var(--cs-ink)]"
            >
              {darkMode ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <div className="inline-flex items-center rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface-soft)] p-0.5 text-xs font-semibold">
              {(["usd", "brl", "eur"] as CurrencyCode[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`rounded-full px-2.5 py-1 uppercase transition ${
                    currency === c
                      ? "bg-[var(--cs-ink)] text-[var(--cs-surface)]"
                      : "text-[var(--cs-ink-muted)] hover:text-[var(--cs-ink)]"
                  }`}
                >
                  {c === "usd" ? "$ USD" : c === "brl" ? "R$ BRL" : "€ EUR"}
                </button>
              ))}
            </div>

            <div className="clearsol-wallet-btn">
              <WalletMultiButtonDynamic />
            </div>
          </div>
        </div>

        {/* Clean Underline Tab Navigation */}
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <nav className="flex flex-wrap items-center gap-1 sm:gap-2">
            {NAV_TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`relative inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? "text-[var(--cs-ink)]"
                      : "text-[var(--cs-ink-subtle)] hover:text-[var(--cs-ink)]"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute right-2 bottom-0 left-2 h-0.5 rounded-full bg-[var(--cs-ink)]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Container (Uniform max-w-5xl across all 5 tabs) */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
        {/* TAB 1: SAFETY CHECK */}
        {tab === "check" && (
          <div className="space-y-6">
            <section className="cs-card p-6 sm:p-8">
              <h1 className="text-2xl font-bold tracking-tight text-[var(--cs-ink)] sm:text-3xl">
                Check any Solana token or wallet before you touch it
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--cs-ink-muted)]">
                Type a familiar asset name, paste a Solana token address, or
                paste a wallet address. ClearSol translates CoinGecko&apos;s
                onchain security and liquidity data into plain English.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runTokenCheck(query);
                }}
                className="mt-5 flex flex-col gap-3 sm:flex-row"
              >
                <div className="cs-input-wrap flex flex-1 items-center px-4 py-3">
                  <Search className="mr-3 h-4 w-4 shrink-0 text-[var(--cs-ink-subtle)]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Try 'Apple', 'Bitcoin', 'Bonk', a token address, or a wallet…"
                    className="w-full bg-transparent text-sm font-medium text-[var(--cs-ink)] outline-none placeholder:text-[var(--cs-ink-subtle)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={checkingToken}
                  className="cs-btn-primary inline-flex items-center justify-center gap-2 px-6 py-3 text-sm disabled:opacity-60"
                >
                  {checkingToken ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Checking…</span>
                    </>
                  ) : (
                    <>
                      <span>Check Safety</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-[var(--cs-ink-subtle)]">
                  Quick check:
                </span>
                {QUICK_CHECK_EXAMPLES.map((ex) => (
                  <button
                    key={ex.address}
                    type="button"
                    onClick={() => {
                      setQuery(ex.address);
                      runTokenCheck(ex.address);
                    }}
                    className="cs-pill inline-flex items-center gap-1.5 px-3 py-1 text-xs"
                  >
                    <span>{ex.label}</span>
                  </button>
                ))}
              </div>

              {/* Smart Wallet Detected Banner */}
              {detectedWallet && (
                <div className="mt-5 flex flex-col justify-between gap-4 rounded-xl border border-emerald-500/30 bg-[var(--cs-forest-soft)] p-5 sm:flex-row sm:items-center">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--cs-forest)]">
                      Solana Wallet Detected
                    </span>
                    <h3 className="mt-1 text-base font-bold text-[var(--cs-ink)]">
                      {shortenAddress(detectedWallet, 6)} is a wallet address,
                      not a token
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--cs-ink-muted)]">
                      Jump straight to its airdrop eligibility or real cash-out
                      balance:
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRoutedWalletAddress(detectedWallet);
                        setTab("airdrops");
                      }}
                      className="cs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                    >
                      <Gift className="h-3.5 w-3.5" />
                      <span>Check Airdrops</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRoutedWalletAddress(detectedWallet);
                        setTab("wallet");
                      }}
                      className="cs-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      <span>Clean Wallet</span>
                    </button>
                  </div>
                </div>
              )}

              {checkError && (
                <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {checkError}
                </p>
              )}
            </section>

            {/* Token Safety Passport OR Calm 3-Card Guide */}
            {tokenReport ? (
              <TokenPassportView report={tokenReport} currency={currency} />
            ) : (
              !detectedWallet && (
                <section className="grid gap-4 sm:grid-cols-3">
                  <div className="cs-card p-5">
                    <Lock className="h-5 w-5 text-[var(--cs-forest)]" />
                    <h3 className="mt-3 text-sm font-bold text-[var(--cs-ink)]">
                      Contract Trap Check
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--cs-ink-muted)]">
                      Verifies whether the creator can print infinite copies or
                      freeze your wallet from selling.
                    </p>
                  </div>
                  <div className="cs-card p-5">
                    <CheckCircle2 className="h-5 w-5 text-[var(--cs-forest)]" />
                    <h3 className="mt-3 text-sm font-bold text-[var(--cs-ink)]">
                      Real $100 Exit Test
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--cs-ink-muted)]">
                      Measures live DEX pool cash on CoinGecko so you know what
                      turns back into cash before buying.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab("explore")}
                    className="cs-card group p-5 text-left transition hover:border-[var(--cs-border-strong)]"
                  >
                    <Building2 className="h-5 w-5 text-[var(--cs-forest)]" />
                    <h3 className="mt-3 text-sm font-bold text-[var(--cs-ink)]">
                      Browse Familiar Assets →
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--cs-ink-muted)]">
                      Explore Digital Dollars, Tokenized Stocks, Gold & Bitcoin
                      on Solana with live reference prices.
                    </p>
                  </button>
                </section>
              )
            )}
          </div>
        )}

        {/* TAB 2: EXPLORE ASSETS */}
        {tab === "explore" && (
          <ExploreAssetsView
            discover={discover}
            loading={loadingDiscover}
            currency={currency}
            rates={activeRates}
            onInspectToken={(mint) => {
              setQuery(mint);
              runTokenCheck(mint);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onConvertToken={(mint, symbol) => {
              setConvertTarget({ mint, symbol });
              setTab("convert");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {/* TAB 3: PROTECTED CONVERT */}
        {tab === "convert" && (
          <StandaloneConvertView
            currency={currency}
            rates={activeRates}
            initialMint={convertTarget?.mint}
            initialSymbol={convertTarget?.symbol}
            apiTier={discover?.apiTierUsed}
            onInspectToken={(mint) => {
              setQuery(mint);
              runTokenCheck(mint);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {/* TAB 4: CLEAN WALLET */}
        {tab === "wallet" && (
          <WalletCleanView
            currency={currency}
            initialWalletAddress={routedWalletAddress}
            onInspectToken={(mint) => {
              setQuery(mint);
              runTokenCheck(mint);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenAirdrops={(walletAddr) => {
              setRoutedWalletAddress(walletAddr);
              setTab("airdrops");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {/* TAB 5: AIRDROPS & FAQ */}
        {tab === "airdrops" && (
          <AirdropsCheckView
            currency={currency}
            initialWalletAddress={routedWalletAddress}
            onInspectToken={(mint) => {
              setQuery(mint);
              runTokenCheck(mint);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenWalletXRay={(walletAddr) => {
              setRoutedWalletAddress(walletAddr);
              setTab("wallet");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}
      </main>

      {/* Clean Footer with Mandatory CoinGecko Attribution */}
      <footer className="mt-10 border-t border-[var(--cs-border)] bg-[var(--cs-surface)]">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-4 px-5 py-5 text-xs text-[var(--cs-ink-muted)] sm:flex-row sm:items-center sm:px-8">
          <div>
            <p className="font-semibold text-[var(--cs-ink)]">
              ClearSol — Solana in Plain English
            </p>
            <p className="mt-0.5 text-[var(--cs-ink-subtle)]">
              Built for the CoinGecko API × Superteam Long Tail Hackathon.
              Informational safety checks, not financial advice.
            </p>
          </div>
          <CoingeckoBadge onchain tier={discover?.apiTierUsed} />
        </div>
      </footer>
    </div>
  );
}
