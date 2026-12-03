"use client";

import React, { useState } from "react";
import { CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { FAMILIAR_SOLANA_ASSETS } from "@/lib/curated-assets";
import type { CurrencyCode, FiatRates } from "@/lib/types";
import { ProtectedSwapCard } from "./ProtectedSwapCard";
import { CoingeckoBadge } from "./CoingeckoAttribution";

const CONVERT_PRESETS = FAMILIAR_SOLANA_ASSETS.filter(
  (a) => a.symbol !== "USDC"
);

export function StandaloneConvertView({
  currency,
  rates,
  initialMint,
  initialSymbol,
  apiTier,
  onInspectToken,
}: {
  currency: CurrencyCode;
  rates: FiatRates;
  initialMint?: string | null;
  initialSymbol?: string | null;
  apiTier?: "pro" | "demo";
  onInspectToken: (mint: string) => void;
}) {
  const defaultPreset =
    CONVERT_PRESETS.find((p) => p.mintAddress === initialMint) ??
    CONVERT_PRESETS[2];

  const [selectedMint, setSelectedMint] = useState<string>(
    initialMint || defaultPreset.mintAddress
  );
  const [selectedSymbol, setSelectedSymbol] = useState<string>(
    initialSymbol || defaultPreset.symbol
  );
  const [customMint, setCustomMint] = useState("");

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="cs-card p-6 sm:p-7">
        <h2 className="text-xl font-bold tracking-tight text-[var(--cs-ink)]">
          Jupiter Router × CoinGecko Price Shield
        </h2>
        <p className="mt-1 text-sm text-[var(--cs-ink-muted)]">
          Pick a verified asset or paste any Solana mint. ClearSol verifies
          Jupiter&apos;s live quote against CoinGecko&apos;s independent market
          price before you sign.
        </p>

        <div className="mt-5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
            Target Asset
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            {CONVERT_PRESETS.map((preset) => {
              const active = selectedMint === preset.mintAddress;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setSelectedMint(preset.mintAddress);
                    setSelectedSymbol(preset.symbol);
                  }}
                  className={`px-3.5 py-1.5 text-xs ${
                    active ? "cs-pill-active" : "cs-pill"
                  }`}
                >
                  {preset.familiarName}
                </button>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const m = customMint.trim();
            if (m.length >= 32) {
              setSelectedMint(m);
              setSelectedSymbol(`${m.slice(0, 4)}…`);
            }
          }}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <div className="cs-input-wrap flex flex-1 items-center px-3.5 py-2">
            <input
              type="text"
              value={customMint}
              onChange={(e) => setCustomMint(e.target.value)}
              placeholder="Or paste any custom Solana token mint address…"
              className="w-full bg-transparent text-xs text-[var(--cs-ink)] outline-none placeholder:text-[var(--cs-ink-subtle)]"
            />
          </div>
          <button
            type="submit"
            className="cs-btn-secondary px-4 py-2 text-xs"
          >
            Load Mint
          </button>
        </form>

        <div className="mt-6">
          <ProtectedSwapCard
            key={selectedMint}
            targetMint={selectedMint}
            targetSymbol={selectedSymbol}
            verdict="trusted"
            currency={currency}
            rates={rates}
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cs-border)] pt-4">
          <CoingeckoBadge onchain tier={apiTier} />
          <button
            type="button"
            onClick={() => onInspectToken(selectedMint)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cs-forest)] hover:underline"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Safety Report for {selectedSymbol} →</span>
          </button>
        </div>
      </div>

      {/* Right Rail: Price Shield Rules */}
      <aside className="space-y-4">
        <div className="cs-card space-y-4 p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--cs-ink)]">
            How Price Shield Protects You
          </h3>
          <div className="space-y-3 text-xs leading-relaxed text-[var(--cs-ink-muted)]">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <p>
                <strong className="text-[var(--cs-ink)]">
                  Independent Fair-Value Check:
                </strong>{" "}
                Every Jupiter quote is cross-checked in USD against CoinGecko
                before your wallet opens.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <p>
                <strong className="text-[var(--cs-ink)]">
                  1.0% Slippage Cap:
                </strong>{" "}
                Protects newcomers from MEV sandwich attacks on volatile swaps.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <p>
                <strong className="text-[var(--cs-ink)]">
                  Auto-Block Above 5% Gap:
                </strong>{" "}
                If thin liquidity or off-hours spread would cost you more than
                5%, ClearSol locks the swap button automatically.
              </p>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
