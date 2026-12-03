import type { CurrencyCode, FiatRates } from "./types";

const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; locale: string; code: string }
> = {
  usd: { symbol: "$", locale: "en-US", code: "USD" },
  brl: { symbol: "R$", locale: "pt-BR", code: "BRL" },
  eur: { symbol: "€", locale: "de-DE", code: "EUR" },
};

export function formatFiat(
  usdValue: number | null | undefined,
  currency: CurrencyCode,
  rates: FiatRates,
  compact = false
): string {
  if (usdValue === null || usdValue === undefined || !Number.isFinite(usdValue)) {
    return "—";
  }

  const mult = rates[currency] ?? 1;
  const converted = usdValue * mult;
  const meta = CURRENCY_META[currency];

  if (compact && Math.abs(converted) >= 1_000) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: meta.code,
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(converted);
  }

  if (Math.abs(converted) > 0 && Math.abs(converted) < 0.01) {
    return `${meta.symbol}${converted.toPrecision(3)}`;
  }

  if (Math.abs(converted) > 0 && Math.abs(converted) < 1) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: meta.code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    }).format(converted);
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: meta.code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(converted);
}

export function shortenAddress(addr: string, chars = 4): string {
  if (!addr || addr.length <= chars * 2 + 2) return addr;
  return `${addr.slice(0, chars)}…${addr.slice(-chars)}`;
}
