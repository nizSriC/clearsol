"use client";

import React, { useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  HelpCircle,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Wallet,
  XCircle,
} from "lucide-react";
import { DEMO_AIRDROP_WALLETS } from "@/lib/curated-assets";
import type { AirdropCheckReport, CurrencyCode } from "@/lib/types";
import { formatFiat, shortenAddress } from "@/lib/format";
import { CoingeckoBadge } from "./CoingeckoAttribution";

type AirdropSubTab = "eligible" | "ineligible" | "bait" | "faq";

const AIRDROP_FAQS = [
  {
    q: "How does ClearSol know if my wallet is Eligible or Not Eligible?",
    a: "On Solana, legitimate token drops use cryptographic lists called Merkle Distributors (such as Jupiter's official proof servers and Streamflow's Solana contracts). ClearSol checks your public address directly against those official registries and verifies on the Solana blockchain whether an allocation is still unclaimed or was already collected.",
  },
  {
    q: "Why is seeing 'Not Eligible' actually important for my safety?",
    a: "Fake airdrop links are the #1 way beginners get their wallets drained. Scammers send spam NFTs, X replies, and Google ads saying 'Claim your $500 JUP reward!'. When ClearSol shows your wallet is officially Not Eligible for a campaign, you know with 100% certainty that any message offering you that drop is a scam trap.",
  },
  {
    q: "Why are some 'Eligible' drops moved into the Blocked Bait section?",
    a: "Anyone on Solana can create a worthless token for a few dollars and register thousands of random wallets for an 'airdrop' to lure people onto malicious websites. ClearSol cross-checks every discovered airdrop token with CoinGecko's live DEX pool data: if a token has $0–tiny real cash reserves or is worth <$0.05, we quarantine it and hide external links.",
  },
  {
    q: "Does checking airdrop eligibility cost money or risk my funds?",
    a: "Checking is 100% free and read-only. You don't sign any transaction just to check eligibility — ClearSol only reads public Solana data using your wallet address. Never enter your 12/24-word recovery phrase on any website.",
  },
  {
    q: "What is the difference between 'Ready to Claim', 'Vesting', and 'Already Claimed'?",
    a: "'Ready to Claim' means unlocked tokens with real CoinGecko market value are waiting for you right now on the official protocol portal (claiming usually costs ~$0.001–$0.005 in network fees). 'Vesting' means tokens unlock gradually over time. 'Already Claimed' means the onchain ClaimStatus receipt shows this wallet already collected them.",
  },
];

export function AirdropsCheckView({
  currency,
  initialWalletAddress,
  onInspectToken,
  onOpenWalletXRay,
}: {
  currency: CurrencyCode;
  initialWalletAddress?: string | null;
  onInspectToken: (mintAddress: string) => void;
  onOpenWalletXRay: (walletAddress: string) => void;
}) {
  const { publicKey } = useWallet();
  const { setVisible } = useWalletModal();

  const [addressInput, setAddressInput] = useState(initialWalletAddress ?? "");
  const [subTab, setSubTab] = useState<AirdropSubTab>("eligible");
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<AirdropCheckReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  async function runAirdropCheck(targetAddress: string) {
    const trimmed = targetAddress.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/airdrops-check?address=${encodeURIComponent(trimmed)}`
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Could not check airdrops.");
      }
      const data = json as AirdropCheckReport;
      setReport(data);
      if (data.eligibleItems.length > 0) {
        setSubTab("eligible");
      } else if (data.baitItems.length > 0) {
        setSubTab("bait");
      } else {
        setSubTab("ineligible");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Airdrop check failed");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialWalletAddress) {
      setAddressInput(initialWalletAddress);
      runAirdropCheck(initialWalletAddress);
      return;
    }
    if (publicKey) {
      const addr = publicKey.toBase58();
      setAddressInput(addr);
      runAirdropCheck(addr);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialWalletAddress, publicKey]);

  return (
    <div className="space-y-6">
      <div className="cs-card p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--cs-ink)]">
              Eligible vs. Ineligible Airdrops
            </h1>
            <p className="mt-1 text-sm text-[var(--cs-ink-muted)]">
              Verify real unclaimed token drops across Jupiter & Streamflow
              backed by CoinGecko liquidity, filter out $0 bait drops, and stay
              safe from fake claim ads.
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
            runAirdropCheck(addressInput);
          }}
          className="mt-4 flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="cs-input-wrap flex flex-1 items-center px-4 py-3">
            <Search className="mr-3 h-4 w-4 shrink-0 text-[var(--cs-ink-subtle)]" />
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              placeholder="Paste any Solana wallet address to check eligible & ineligible airdrops…"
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
                <span>Checking…</span>
              </>
            ) : (
              <span>Check Airdrops</span>
            )}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-[var(--cs-ink-subtle)]">
            Test scenarios:
          </span>
          {DEMO_AIRDROP_WALLETS.map((demo) => (
            <button
              key={demo.address}
              type="button"
              onClick={() => {
                setAddressInput(demo.address);
                runAirdropCheck(demo.address);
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
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-emerald-500/30 bg-[var(--cs-forest-soft)] p-5">
            <span className="text-xs font-semibold text-[var(--cs-forest)]">
              Verified Claimable Value
            </span>
            <p className="mt-1.5 text-2xl font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
              {formatFiat(
                report.claimableVerifiedUsd,
                currency,
                report.fiatRates
              )}
            </p>
            <p className="mt-1 text-xs text-[var(--cs-ink-muted)]">
              {report.eligibleVerifiedCount} verified liquid allocation(s)
            </p>
          </div>

          <div className="cs-card p-5">
            <span className="text-xs text-[var(--cs-ink-subtle)]">
              Campaign Summary
            </span>
            <p className="mt-1.5 text-2xl font-extrabold text-[var(--cs-ink)] tabular-nums">
              {report.eligibleItems.length} Eligible{" "}
              <span className="text-sm font-semibold text-[var(--cs-ink-subtle)]">
                / {report.ineligibleCount} Not Eligible
              </span>
            </p>
            <p className="mt-1 text-xs text-[var(--cs-ink-subtle)]">
              {shortenAddress(report.walletAddress, 5)}
            </p>
          </div>

          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5">
            <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
              Bait / $0-Liquidity Blocked
            </span>
            <p className="mt-1.5 text-2xl font-extrabold text-amber-800 tabular-nums dark:text-amber-300">
              {report.baitOrIlliquidCount}
            </p>
            <p className="mt-1 text-xs text-amber-900/80 dark:text-amber-200/80">
              Quarantined via CoinGecko check
            </p>
          </div>
        </div>
      )}

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {report && (
            <>
              <button
                type="button"
                onClick={() => setSubTab("eligible")}
                className={`px-3.5 py-1.5 text-xs ${
                  subTab === "eligible" ? "cs-pill-active" : "cs-pill"
                }`}
              >
                Eligible ({report.eligibleItems.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab("ineligible")}
                className={`px-3.5 py-1.5 text-xs ${
                  subTab === "ineligible" ? "cs-pill-active" : "cs-pill"
                }`}
              >
                Not Eligible ({report.ineligibleCampaigns.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab("bait")}
                className={`px-3.5 py-1.5 text-xs ${
                  subTab === "bait" ? "cs-pill-active" : "cs-pill"
                }`}
              >
                Blocked Bait ({report.baitItems.length})
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setSubTab("faq")}
            className={`px-3.5 py-1.5 text-xs ${
              subTab === "faq" || !report ? "cs-pill-active" : "cs-pill"
            }`}
          >
            Plain-English FAQ ({AIRDROP_FAQS.length})
          </button>
        </div>

        {report && (
          <button
            type="button"
            onClick={() => onOpenWalletXRay(report.walletAddress)}
            className="text-xs font-semibold text-[var(--cs-forest)] hover:underline"
          >
            X-Ray Wallet Balances →
          </button>
        )}
      </div>

      {report && subTab === "eligible" && (
        <div className="cs-card p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--cs-forest)]" />
            <h3 className="text-base font-bold text-[var(--cs-ink)]">
              Eligible & Verified Allocations ({report.eligibleItems.length})
            </h3>
          </div>

          {report.eligibleItems.length === 0 ? (
            <p className="mt-3 text-xs leading-relaxed text-[var(--cs-ink-muted)]">
              No verified liquid airdrops found for this wallet. Open{" "}
              <strong>Not Eligible</strong> to see the official campaigns
              checked.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--cs-border)]">
              {report.eligibleItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--cs-ink)]">
                        {item.campaignName}
                      </span>
                      {item.status === "claimable_verified" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--cs-forest-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--cs-forest)]">
                          <CheckCircle2 className="h-3 w-3" />
                          Ready to Claim
                        </span>
                      ) : item.status === "vesting_locked" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                          <Clock className="h-3 w-3" />
                          Vesting
                        </span>
                      ) : (
                        <span className="rounded-full bg-[var(--cs-surface-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--cs-ink-subtle)]">
                          Claimed / Ended
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs text-[var(--cs-ink-muted)]">
                      Allocation:{" "}
                      <strong className="text-[var(--cs-ink)] tabular-nums">
                        {item.totalAmountUi.toLocaleString("en-US", {
                          maximumFractionDigits: 4,
                        })}{" "}
                        {item.symbol}
                      </strong>{" "}
                      • {item.plainVerdict}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="text-right">
                      <p className="text-sm font-bold text-[var(--cs-ink)] tabular-nums">
                        {formatFiat(
                          item.status === "claimable_verified"
                            ? item.claimableUsd
                            : item.totalAllocationUsd,
                          currency,
                          report.fiatRates
                        )}
                      </p>
                      <span className="text-[11px] text-[var(--cs-ink-subtle)]">
                        {item.status === "claimable_verified"
                          ? "Unclaimed"
                          : "Historical"}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectToken(item.mint)}
                      className="cs-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                    >
                      <span>Safety</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>

                    {item.safePortalUrl && (
                      <a
                        href={item.safePortalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cs-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
                      >
                        <span>Official Portal</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {report && subTab === "ineligible" && (
        <div className="cs-card p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-[var(--cs-ink-subtle)]" />
              <h3 className="text-base font-bold text-[var(--cs-ink)]">
                Ineligible Official Campaigns ({report.ineligibleCampaigns.length})
              </h3>
            </div>
            <span className="text-xs text-[var(--cs-ink-subtle)]">
              Anti-phishing shield
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--cs-ink-muted)]">
            Confirmed <strong>not eligible</strong> for the drops below—ignore
            any DM, ad, or NFT offering these tokens.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {report.ineligibleCampaigns.map((camp) => (
              <div key={camp.id} className="cs-panel p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[var(--cs-ink)]">
                    {camp.protocol} ({camp.symbol})
                  </span>
                  <span className="rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--cs-ink-muted)]">
                    Not Eligible
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--cs-ink-muted)]">
                  {camp.plainSafetyNote}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {report && subTab === "bait" && (
        <div className="cs-card p-6">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <h3 className="text-base font-bold text-[var(--cs-ink)]">
                Blocked Bait & Micro-Dust Drops ({report.baitItems.length})
              </h3>
              <p className="mt-0.5 text-xs text-[var(--cs-ink-muted)]">
                CoinGecko shows $0–thin pool cash or sub-$0.05 dust value.
                External links are stripped for safety.
              </p>
            </div>
          </div>

          {report.baitItems.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--cs-ink-subtle)]">
              No suspicious or $0-liquidity bait drops detected.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--cs-border)]">
              {report.baitItems.map((bait) => (
                <div
                  key={bait.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-bold text-[var(--cs-ink)]">
                        {bait.campaignName} ({bait.symbol})
                      </p>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3" />
                        Quarantined
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--cs-ink-muted)]">
                      {bait.plainVerdict}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectToken(bait.mint)}
                    className="cs-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                  >
                    <span>Inspect</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(subTab === "faq" || !report) && (
        <section className="cs-card p-6 sm:p-7">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-[var(--cs-forest)]" />
            <h3 className="text-lg font-bold text-[var(--cs-ink)]">
              Plain-English FAQ: Airdrops & Staying Safe
            </h3>
          </div>
          <p className="mt-1 text-xs text-[var(--cs-ink-muted)]">
            Clear answers about Solana token drops without technical jargon.
          </p>

          <div className="mt-4 divide-y divide-[var(--cs-border)]">
            {AIRDROP_FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left"
                  >
                    <span className="text-sm font-semibold text-[var(--cs-ink)]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[var(--cs-ink-subtle)] transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2 text-xs leading-relaxed text-[var(--cs-ink-muted)] sm:text-sm">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {report && <CoingeckoBadge onchain tier={report.apiTierUsed} />}
    </div>
  );
}
