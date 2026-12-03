"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  Building2,
  Clock,
  Flame,
  Gift,
  Loader2,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { QUICK_CHECK_EXAMPLES } from "@/lib/curated-assets";
import type {
  CurrencyCode,
  DiscoverResponse,
  FiatRates,
  TokenSafetyReport,
} from "@/lib/types";
import { formatFiat, shortenAddress } from "@/lib/format";
import { CoingeckoBadge } from "./CoingeckoAttribution";
import { TokenPassportView } from "./TokenPassportView";
import { ExploreAssetsView } from "./ExploreAssetsView";
import { StandaloneConvertView } from "./StandaloneConvertView";
import { WalletCleanView } from "./WalletCleanView";
import { AirdropsCheckView } from "./AirdropsCheckView";
import { WalletProfileWidget } from "./WalletProfileWidget";
import { WalletMenuButton } from "./WalletMenuButton";
import { RealWorldCompareView } from "./RealWorldCompareView";

type MainTab = "compare" | "check" | "explore" | "convert" | "wallet" | "airdrops";

const FALLBACK_RATES: FiatRates = {
  usd: 1,
  brl: 5.8,
  eur: 0.93,
  solUsd: 180,
};

const TAB_META: Record<MainTab, { title: string; subtitle: string }> = {
  compare: {
    title: "Stocks & Compare",
    subtitle: "Own real-world stocks & gold on Solana — compare history & live DEX spreads",
  },
  check: {
    title: "Safety Check",
    subtitle: "Inspect any Solana token contract, pool depth, or wallet address",
  },
  explore: {
    title: "Explore Assets",
    subtitle: "Regulated dollars, tokenized US stocks, gold & live speculation radar",
  },
  convert: {
    title: "Protected Convert",
    subtitle: "Jupiter swaps verified against CoinGecko independent market prices",
  },
  wallet: {
    title: "Clean Wallet",
    subtitle: "Real cash-out value vs. paper hype & 1-click SOL deposit recovery",
  },
  airdrops: {
    title: "Airdrops & FAQ",
    subtitle: "Eligible vs. ineligible Merkle drops, bait quarantine & plain-English FAQ",
  },
};

export function ClearSolApp() {
  const searchParams = useSearchParams();
  const initialTokenParam = searchParams.get("token");

  const [tab, setTab] = useState<MainTab>(
    initialTokenParam ? "check" : "compare"
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>("usd");
  const [darkMode, setDarkMode] = useState(true);

  const [discover, setDiscover] = useState<DiscoverResponse | null>(null);
  const [loadingDiscover, setLoadingDiscover] = useState(true);

  const [query, setQuery] = useState(initialTokenParam ?? "");
  const [checkingToken, setCheckingToken] = useState(false);
  const [tokenReport, setTokenReport] = useState<TokenSafetyReport | null>(null);
  const [recentChecks, setRecentChecks] = useState<
    Array<{ address: string; symbol: string; name: string; score: number; verdict: string }>
  >([]);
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
    const isDark = saved ? saved === "dark" : true;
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
    setMobileMenuOpen(false);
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
      setRecentChecks((prev) => {
        const filtered = prev.filter((p) => p.address !== reportData.address);
        return [
          {
            address: reportData.address,
            symbol: reportData.symbol,
            name: reportData.name,
            score: reportData.trustScore,
            verdict: reportData.verdict,
          },
          ...filtered,
        ].slice(0, 5);
      });
    } catch (err) {
      setCheckError(err instanceof Error ? err.message : "Token check failed");
    } finally {
      setCheckingToken(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function loadDiscover() {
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
    }

    loadDiscover();
    const interval = setInterval(loadDiscover, 60_000);

    if (initialTokenParam) {
      runTokenCheck(initialTokenParam);
    }
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const PROTECT_NAV: Array<{ id: MainTab; label: string; icon: React.ReactNode }> = [
    { id: "check", label: "Safety Check", icon: <ShieldCheck className="h-4 w-4" /> },
    { id: "wallet", label: "Clean Wallet", icon: <Wallet className="h-4 w-4" /> },
    { id: "airdrops", label: "Airdrops & FAQ", icon: <Gift className="h-4 w-4" /> },
  ];

  const MARKET_NAV: Array<{ id: MainTab; label: string; icon: React.ReactNode }> = [
    { id: "compare", label: "Stocks & Compare", icon: <TrendingUp className="h-4 w-4" /> },
    { id: "explore", label: "Explore Assets", icon: <Building2 className="h-4 w-4" /> },
    { id: "convert", label: "Protected Convert", icon: <ArrowRightLeft className="h-4 w-4" /> },
  ];

  const sidebarWatchlist = (discover?.familiarAssets ?? []).filter((a) =>
    ["sol", "cbbtc", "spyx", "xaut"].includes(a.id)
  );

  function selectTab(next: MainTab) {
    setTab(next);
    setMobileMenuOpen(false);
  }

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-6">
        {/* Brand + Network Status */}
        <div className="px-4 pt-5">
          <button
            type="button"
            onClick={() => {
              setTab("check");
              setTokenReport(null);
              setDetectedWallet(null);
              setQuery("");
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--cs-primary)] text-[var(--cs-primary-ink)]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-base font-extrabold leading-none tracking-tight text-[var(--cs-ink)]">
                ClearSol
              </span>
              <span className="mt-0.5 block text-[11px] font-medium text-[var(--cs-ink-subtle)]">
                Solana Safety Layer
              </span>
            </div>
          </button>

          <div className="mt-4 flex items-center justify-between rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-soft)] px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--cs-ink-muted)]">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Mainnet
            </span>
            <span className="font-mono font-bold text-[var(--cs-ink)] tabular-nums">
              SOL {formatFiat(activeRates.solUsd, currency, activeRates)}
            </span>
          </div>
        </div>

        {/* Grouped Navigation */}
        <nav className="space-y-5 px-3">
          <div>
            <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
              Protection
            </p>
            <div className="space-y-1">
              {PROTECT_NAV.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      active
                        ? "bg-[var(--cs-forest-soft)] text-[var(--cs-forest)]"
                        : "text-[var(--cs-ink-muted)] hover:bg-[var(--cs-surface-soft)] hover:text-[var(--cs-ink)]"
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
              Markets & Action
            </p>
            <div className="space-y-1">
              {MARKET_NAV.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      active
                        ? "bg-[var(--cs-forest-soft)] text-[var(--cs-forest)]"
                        : "text-[var(--cs-ink-muted)] hover:bg-[var(--cs-surface-soft)] hover:text-[var(--cs-ink)]"
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Sidebar Watchlist */}
          {sidebarWatchlist.length > 0 && (
            <div className="border-t border-[var(--cs-border)] pt-4">
              <p className="mb-2 px-2.5 text-[10px] font-bold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
                Live Benchmarks
              </p>
              <div className="space-y-1">
                {sidebarWatchlist.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setQuery(a.mintAddress);
                      runTokenCheck(a.mintAddress);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition hover:bg-[var(--cs-surface-soft)]"
                  >
                    <span className="font-semibold text-[var(--cs-ink)]">
                      {a.symbol}
                    </span>
                    <span className="font-mono text-[var(--cs-ink-muted)] tabular-nums">
                      {formatFiat(a.priceUsd, currency, activeRates)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </nav>
      </div>

      {/* Sidebar Attribution Footer */}
      <div className="border-t border-[var(--cs-border)] p-4">
        <CoingeckoBadge tier={discover?.apiTierUsed} />
        <p className="mt-2 text-[11px] leading-snug text-[var(--cs-ink-subtle)]">
          On-chain data by{" "}
          <a
            href="https://www.geckoterminal.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-[var(--cs-ink)]"
          >
            GeckoTerminal
          </a>
          . Not financial advice.
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--cs-canvas)] text-[var(--cs-ink)] transition-colors duration-150">
      {/* Persistent Desktop Left Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-[var(--cs-border)] bg-[var(--cs-surface)] lg:block">
        {SidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-64 flex-col border-r border-[var(--cs-border)] bg-[var(--cs-surface)]">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-3 rounded-full p-1.5 text-[var(--cs-ink-muted)] hover:bg-[var(--cs-surface-soft)]"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Full-Width Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Workspace Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--cs-border)] bg-[var(--cs-surface)]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-soft)] text-[var(--cs-ink)] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-[var(--cs-ink)] sm:text-lg">
                {TAB_META[tab].title}
              </h1>
              <p className="hidden truncate text-xs text-[var(--cs-ink-subtle)] sm:block">
                {TAB_META[tab].subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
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

            <div className="hidden items-center rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface-soft)] p-0.5 text-xs font-semibold sm:inline-flex">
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

            <WalletMenuButton
              currency={currency}
              onInspectToken={(mint) => {
                setQuery(mint);
                runTokenCheck(mint);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onOpenCleanWallet={(walletAddr) => {
                setRoutedWalletAddress(walletAddr);
                setTab("wallet");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onOpenAirdrops={(walletAddr) => {
                setRoutedWalletAddress(walletAddr);
                setTab("airdrops");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          </div>
        </header>

        {/* Full-Width Workspace Body */}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {/* TAB 0: STOCKS & COMPARE (Flagship Real-World vs Crypto Hub) */}
          {tab === "compare" && (
            <RealWorldCompareView
              discover={discover}
              currency={currency}
              rates={activeRates}
              onConvertToken={(mint, symbol) => {
                setConvertTarget({ mint, symbol });
                setTab("convert");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onInspectToken={(mint) => {
                setQuery(mint);
                runTokenCheck(mint);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}

          {/* TAB 1: SAFETY CHECK (Rich 2-Column Workspace — No Empty Void!) */}
          {tab === "check" && (
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
              {/* Primary Column */}
              <div className="min-w-0 space-y-6">
                {/* Search Bar Card */}
                <section className="cs-card p-5 sm:p-6">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runTokenCheck(query);
                    }}
                    className="flex flex-col gap-3 sm:flex-row"
                  >
                    <div className="cs-input-wrap flex flex-1 items-center px-4 py-3">
                      <Search className="mr-3 h-4 w-4 shrink-0 text-[var(--cs-ink-subtle)]" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search by name ('Apple', 'Bitcoin', 'Bonk'), token mint, or Solana wallet…"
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

                  <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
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
                        className="cs-pill px-3 py-1 text-xs"
                      >
                        {ex.label}
                      </button>
                    ))}
                  </div>

                  {/* Smart Wallet Detected Banner */}
                  {detectedWallet && (
                    <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-emerald-500/30 bg-[var(--cs-forest-soft)] p-4 sm:flex-row sm:items-center">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--cs-forest)]">
                          Solana Wallet Detected
                        </span>
                        <h3 className="mt-0.5 text-sm font-bold text-[var(--cs-ink)]">
                          {shortenAddress(detectedWallet, 6)} is a wallet
                          address, not a token
                        </h3>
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

                {/* Active Token Safety Passport OR Live Market Safety Table */}
                {tokenReport ? (
                  <TokenPassportView report={tokenReport} currency={currency} />
                ) : (
                  <section className="cs-card overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cs-border)] px-5 py-4">
                      <div>
                        <h2 className="text-sm font-bold text-[var(--cs-ink)]">
                          Live Solana Verified Benchmarks
                        </h2>
                        <p className="text-xs text-[var(--cs-ink-subtle)]">
                          Click any asset below to inspect contract locks, real
                          $100 exit test & top holders
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab("explore")}
                        className="text-xs font-semibold text-[var(--cs-forest)] hover:underline"
                      >
                        Open Full Catalog →
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--cs-border)] bg-[var(--cs-surface-soft)] text-[11px] font-semibold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
                            <th className="px-5 py-3">Asset</th>
                            <th className="px-4 py-3">Category</th>
                            <th className="px-4 py-3 text-right">Price</th>
                            <th className="px-4 py-3 text-right">24h</th>
                            <th className="px-4 py-3 text-right">Pool Cash</th>
                            <th className="px-5 py-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--cs-border)]">
                          {loadingDiscover ? (
                            <tr>
                              <td
                                colSpan={6}
                                className="px-5 py-8 text-center text-[var(--cs-ink-subtle)]"
                              >
                                Loading live CoinGecko Solana markets…
                              </td>
                            </tr>
                          ) : (
                            (discover?.familiarAssets ?? []).map((asset) => (
                              <tr
                                key={asset.id}
                                className="transition hover:bg-[var(--cs-surface-soft)]/60"
                              >
                                <td className="px-5 py-3.5">
                                  <p className="font-bold text-[var(--cs-ink)]">
                                    {asset.familiarName}
                                  </p>
                                  <p className="text-[11px] text-[var(--cs-ink-subtle)]">
                                    {asset.issuer}
                                  </p>
                                </td>
                                <td className="px-4 py-3.5">
                                  <span className="rounded-full bg-[var(--cs-forest-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--cs-forest)]">
                                    {asset.categoryLabel}
                                  </span>
                                </td>
                                <td className="px-4 py-3.5 text-right font-mono font-semibold text-[var(--cs-ink)] tabular-nums">
                                  {formatFiat(
                                    asset.priceUsd,
                                    currency,
                                    activeRates
                                  )}
                                </td>
                                <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                                  {asset.priceChange24h !== null ? (
                                    <span
                                      className={
                                        asset.priceChange24h >= 0
                                          ? "text-emerald-600 dark:text-emerald-400"
                                          : "text-rose-600 dark:text-rose-400"
                                      }
                                    >
                                      {asset.priceChange24h >= 0 ? "+" : ""}
                                      {asset.priceChange24h.toFixed(2)}%
                                    </span>
                                  ) : (
                                    <span className="text-[var(--cs-ink-subtle)]">
                                      —
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3.5 text-right font-mono text-[var(--cs-ink-muted)] tabular-nums">
                                  {asset.liquidityUsd
                                    ? formatFiat(
                                        asset.liquidityUsd,
                                        currency,
                                        activeRates,
                                        true
                                      )
                                    : "Deep"}
                                </td>
                                <td className="px-5 py-3.5 text-right">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setQuery(asset.mintAddress);
                                      runTokenCheck(asset.mintAddress);
                                    }}
                                    className="cs-btn-secondary inline-flex items-center gap-1 px-3 py-1 text-[11px]"
                                  >
                                    <span>Inspect</span>
                                    <ArrowUpRight className="h-3 w-3" />
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
              </div>

              {/* Right Live Context Rail */}
              <aside className="space-y-5">
                {/* Wallet Profile (Holdings, Real Cash-Out Value & Quick Actions) */}
                <WalletProfileWidget
                  currency={currency}
                  previewAddress={detectedWallet ?? routedWalletAddress}
                  onInspectToken={(mint) => {
                    setQuery(mint);
                    runTokenCheck(mint);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  onOpenCleanWallet={(walletAddr) => {
                    setRoutedWalletAddress(walletAddr);
                    setTab("wallet");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  onOpenAirdrops={(walletAddr) => {
                    setRoutedWalletAddress(walletAddr);
                    setTab("airdrops");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                />

                {/* Live Speculation Alerts */}
                <div className="cs-card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Flame className="h-4 w-4 text-amber-500" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--cs-ink)]">
                        Live High-Risk Pools
                      </h3>
                    </div>
                    <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                      LIVE
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--cs-ink-subtle)]">
                    Trending Solana launches right now — click to inspect risks:
                  </p>

                  <div className="mt-3 divide-y divide-[var(--cs-border)]">
                    {(discover?.wildWestSamples ?? []).map((item) => (
                      <button
                        key={item.tokenAddress}
                        type="button"
                        onClick={() => {
                          setQuery(item.tokenAddress);
                          runTokenCheck(item.tokenAddress);
                        }}
                        className="flex w-full items-center justify-between gap-2 py-2.5 text-left transition hover:opacity-80"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[var(--cs-ink)]">
                            {item.name}{" "}
                            <span className="font-normal text-[var(--cs-ink-subtle)]">
                              ({item.symbol})
                            </span>
                          </p>
                          <p className="truncate text-[11px] text-amber-700 dark:text-amber-300">
                            Pool:{" "}
                            {formatFiat(
                              item.reserveUsd,
                              currency,
                              activeRates,
                              true
                            )}
                          </p>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--cs-ink-subtle)]" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Recent Session Checks */}
                {recentChecks.length > 0 && (
                  <div className="cs-card p-5">
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-[var(--cs-ink-subtle)]" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--cs-ink)]">
                        Recent Checks
                      </h3>
                    </div>
                    <div className="mt-3 divide-y divide-[var(--cs-border)]">
                      {recentChecks.map((rc) => (
                        <button
                          key={rc.address}
                          type="button"
                          onClick={() => {
                            setQuery(rc.address);
                            runTokenCheck(rc.address);
                          }}
                          className="flex w-full items-center justify-between py-2 text-left text-xs hover:opacity-80"
                        >
                          <span className="truncate font-semibold text-[var(--cs-ink)]">
                            {rc.name} ({rc.symbol})
                          </span>
                          <span
                            className={`font-mono font-bold ${
                              rc.verdict === "trusted"
                                ? "text-emerald-600 dark:text-emerald-400"
                                : rc.verdict === "caution"
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {rc.score}/100
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quick Wallet Tools Card */}
                <div className="cs-card p-5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--cs-ink)]">
                    Wallet Protection Tools
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--cs-ink-muted)]">
                    Check if your wallet has real unclaimed airdrops or locked
                    SOL rent deposits waiting to be recovered.
                  </p>
                  <div className="mt-3.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => setTab("airdrops")}
                      className="cs-btn-secondary flex w-full items-center justify-between px-3.5 py-2 text-xs"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Gift className="h-3.5 w-3.5 text-[var(--cs-forest)]" />
                        Airdrops & Phishing Shield
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("wallet")}
                      className="cs-btn-secondary flex w-full items-center justify-between px-3.5 py-2 text-xs"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Wallet className="h-3.5 w-3.5 text-[var(--cs-forest)]" />
                        X-Ray Wallet & Reclaim SOL
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </aside>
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
      </div>
    </div>
  );
}
