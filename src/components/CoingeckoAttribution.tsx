import React from "react";
import { ExternalLink } from "lucide-react";

export function CoingeckoBadge({
  onchain = false,
  tier,
}: {
  onchain?: boolean;
  tier?: "pro" | "demo";
}) {
  return (
    <div className="inline-flex flex-wrap items-center gap-2 text-xs text-[var(--cs-ink-muted)]">
      <a
        href="https://www.coingecko.com/en/api"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--cs-border)] bg-[var(--cs-forest-soft)] px-3 py-1 font-medium text-[var(--cs-forest)] transition hover:border-[var(--cs-border-strong)]"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
        <span>
          Powered by CoinGecko API{tier === "pro" ? " (Analyst)" : ""}
        </span>
        <ExternalLink className="h-3 w-3 opacity-70" />
      </a>
      {onchain && (
        <a
          href="https://www.geckoterminal.com"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface)] px-3 py-1 font-medium text-[var(--cs-ink-muted)] transition hover:border-[var(--cs-border-strong)] hover:text-[var(--cs-ink)]"
        >
          <span>On-chain data by GeckoTerminal</span>
          <ExternalLink className="h-3 w-3 opacity-60" />
        </a>
      )}
    </div>
  );
}
