import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { cgFetch, getFiatRates, resolveSolanaTokenInput } from "@/lib/coingecko";
import { FAMILIAR_SOLANA_ASSETS } from "@/lib/curated-assets";

interface OhlcvResponse {
  data?: {
    attributes?: {
      ohlcv_list?: Array<[number, number, number, number, number, number]>;
    };
  };
  meta?: {
    base?: {
      name?: string;
      symbol?: string;
      address?: string;
    };
  };
}

interface MarketChartResponse {
  prices?: Array<[number, number]>;
}

const ASSET_COLORS = ["#9fe870", "#38bdf8", "#f59e0b", "#f472b6"];

async function fetchSeriesForAsset(
  rawIdOrMint: string,
  days: number
): Promise<{
  id: string;
  name: string;
  symbol: string;
  mint: string;
  points: Array<{ ts: number; price: number }>;
  tier: "pro" | "demo";
} | null> {
  const familiar = FAMILIAR_SOLANA_ASSETS.find(
    (a) =>
      a.id === rawIdOrMint.toLowerCase() ||
      a.mintAddress === rawIdOrMint ||
      a.symbol.toLowerCase() === rawIdOrMint.toLowerCase()
  );

  let mint = familiar?.mintAddress ?? rawIdOrMint;
  if (!familiar && rawIdOrMint.length < 32) {
    try {
      mint = await resolveSolanaTokenInput(rawIdOrMint);
    } catch {
      return null;
    }
  }

  // 1. Try CoinGecko Onchain Token OHLCV (works for tokenized stocks, RWAs, and any of 51M+ Solana tokens)
  try {
    const res = await cgFetch<OhlcvResponse>(
      `/onchain/networks/solana/tokens/${mint}/ohlcv/day?aggregate=1&limit=${days}&include_empty_intervals=true`,
      120_000
    );
    const list = res.data?.data?.attributes?.ohlcv_list ?? [];
    if (list.length >= 2) {
      // OHLCV returns newest first -> reverse to chronological order
      const points = [...list]
        .reverse()
        .map(([ts, , , , close]) => ({
          ts: ts * 1000,
          price: Number(close),
        }))
        .filter((p) => Number.isFinite(p.price) && p.price > 0);

      if (points.length >= 2) {
        return {
          id: familiar?.id ?? mint,
          name: familiar?.familiarName ?? res.data?.meta?.base?.name ?? mint.slice(0, 6),
          symbol: familiar?.symbol ?? res.data?.meta?.base?.symbol ?? "TOKEN",
          mint,
          points,
          tier: res.tier,
        };
      }
    }
  } catch {
    // Fall back to /coins/{id}/market_chart if familiar coin has coingeckoId
  }

  // 2. Fallback to CoinGecko Market Chart for major coins
  if (familiar?.coingeckoId) {
    try {
      const res = await cgFetch<MarketChartResponse>(
        `/coins/${familiar.coingeckoId}/market_chart?vs_currency=usd&days=${days}&interval=daily`,
        120_000
      );
      const prices = res.data?.prices ?? [];
      if (prices.length >= 2) {
        return {
          id: familiar.id,
          name: familiar.familiarName,
          symbol: familiar.symbol,
          mint: familiar.mintAddress,
          points: prices
            .map(([ts, price]) => ({ ts, price: Number(price) }))
            .filter((p) => Number.isFinite(p.price) && p.price > 0),
          tier: res.tier,
        };
      }
    } catch {
      return null;
    }
  }

  return null;
}

export async function GET(request: NextRequest) {
  const assetsParam =
    request.nextUrl.searchParams.get("assets") ?? "spyx,xaut,cbbtc,sol";
  const daysRaw = Number(request.nextUrl.searchParams.get("days") ?? "90");
  const days = [30, 90, 180].includes(daysRaw) ? daysRaw : 90;

  const requested = assetsParam
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  if (requested.length === 0) {
    return NextResponse.json(
      { error: "Select at least one asset to compare." },
      { status: 400 }
    );
  }

  try {
    const [fiatWrap, rawSeries] = await Promise.all([
      getFiatRates(),
      Promise.all(requested.map((a) => fetchSeriesForAsset(a, days))),
    ]);

    const valid = rawSeries.filter(
      (s): s is NonNullable<typeof s> => Boolean(s && s.points.length >= 2)
    );

    if (valid.length === 0) {
      return NextResponse.json(
        { error: "Historical price data is not available for the selected tokens yet." },
        { status: 404 }
      );
    }

    let apiTierUsed: "pro" | "demo" = fiatWrap.tier;
    const series = valid.map((item, idx) => {
      if (item.tier === "pro") apiTierUsed = "pro";
      const startPrice = item.points[0].price;
      const endPrice = item.points[item.points.length - 1].price;
      const returnPct = ((endPrice - startPrice) / startPrice) * 100;

      // Compute Max Drawdown (worst peak-to-trough drop along the ride)
      let peak = startPrice;
      let maxDrawdownPct = 0;
      const normalized = item.points.map((pt) => {
        if (pt.price > peak) peak = pt.price;
        const dd = ((pt.price - peak) / peak) * 100;
        if (dd < maxDrawdownPct) maxDrawdownPct = dd;
        return {
          ts: pt.ts,
          date: new Date(pt.ts).toISOString().slice(0, 10),
          multiplier: pt.price / startPrice,
          priceUsd: pt.price,
        };
      });

      const comfortLabel =
        Math.abs(maxDrawdownPct) <= 8
          ? "Calm ride"
          : Math.abs(maxDrawdownPct) <= 22
          ? "Moderate swings"
          : "Rollercoaster volatility";

      return {
        id: item.id,
        name: item.name,
        symbol: item.symbol,
        mint: item.mint,
        color: ASSET_COLORS[idx % ASSET_COLORS.length],
        startPriceUsd: startPrice,
        endPriceUsd: endPrice,
        returnPct,
        maxDrawdownPct,
        comfortLabel,
        points: normalized,
      };
    });

    return NextResponse.json({
      days,
      series,
      fiatRates: fiatWrap.rates,
      apiTierUsed,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load historical comparison",
      },
      { status: 500 }
    );
  }
}
