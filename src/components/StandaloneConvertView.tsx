"use client";

import React, { useState } from "react";
import { ShieldCheck } from "lucide-react";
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
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="cs-card p-6 sm:p-7">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--cs-ink)]">
          Protected Convert
        </h1>
        <p className="mt-1.5 text-sm text-[var(--cs-ink-muted)]">
          Pick a verified asset or paste any Solana mint. ClearSol compares
          Jupiter&apos;s live swap route against CoinGecko&apos;s independent
          market price and blocks unfair trades.
        </p>

        <div className="mt-5">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--cs-ink-subtle)]">
            Select Asset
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
    </div>
  );
}
