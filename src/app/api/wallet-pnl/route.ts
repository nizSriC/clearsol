import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { cgFetch, getFiatRates } from "@/lib/coingecko";

const BASE58_WALLET = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

interface CgWalletPnlResponse {
  data?: {
    attributes?: {
      wallet_address?: string;
      total_realized_pnl_usd?: string | number | null;
      total_unrealized_pnl_usd?: string | number | null;
      total_tokens?: number | null;
      token_stats?: Array<{
        network?: string;
        address?: string;
        name?: string;
        symbol?: string;
        realized_pnl_usd?: string | number | null;
        unrealized_pnl_usd?: string | number | null;
        total_buy_count?: number | null;
        total_sell_count?: number | null;
        total_buy_usd?: string | number | null;
        total_sell_usd?: string | number | null;
      }>;
    };
  };
}

function num(v: unknown): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export async function GET(request: NextRequest) {
  const address = (request.nextUrl.searchParams.get("address") ?? "").trim();
  if (!BASE58_WALLET.test(address)) {
    return NextResponse.json(
      { error: "Please provide a valid Solana wallet address." },
      { status: 400 }
    );
  }

  try {
    const [fiatWrap, pnlWrap] = await Promise.all([
      getFiatRates(),
      cgFetch<CgWalletPnlResponse>(
        `/onchain/wallets/${address}/pnl?networks=solana`,
        60_000
      ),
    ]);

    const attr = pnlWrap.data?.data?.attributes;
    const rawStats = attr?.token_stats ?? [];

    const tokenStats = rawStats.map((t) => {
      const realized = num(t.realized_pnl_usd);
      const unrealized = num(t.unrealized_pnl_usd);
      return {
        address: t.address ?? "",
        name: t.name ?? "Unknown Token",
        symbol: t.symbol ?? "TOKEN",
        realizedPnlUsd: realized,
        unrealizedPnlUsd: unrealized,
        totalPnlUsd: realized + unrealized,
        buys: t.total_buy_count ?? 0,
        sells: t.total_sell_count ?? 0,
        totalBuyUsd: num(t.total_buy_usd),
        totalSellUsd: num(t.total_sell_usd),
      };
    });

    const winners = tokenStats.filter((t) => t.totalPnlUsd > 0);
    const winRatePct =
      tokenStats.length > 0 ? (winners.length / tokenStats.length) * 100 : null;

    const sortedByPnl = [...tokenStats].sort(
      (a, b) => b.totalPnlUsd - a.totalPnlUsd
    );
    const bestTrade = sortedByPnl[0] ?? null;
    const worstTrade =
      sortedByPnl.length > 1 ? sortedByPnl[sortedByPnl.length - 1] : null;

    return NextResponse.json({
      walletAddress: address,
      totalRealizedPnlUsd: num(attr?.total_realized_pnl_usd),
      totalUnrealizedPnlUsd: num(attr?.total_unrealized_pnl_usd),
      totalTokensTracked: attr?.total_tokens ?? tokenStats.length,
      winRatePct,
      bestTrade,
      worstTrade,
      tokenStats: sortedByPnl.slice(0, 10),
      fiatRates: fiatWrap.rates,
      apiTierUsed: pnlWrap.tier,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Wallet PnL history is unavailable for this address.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
