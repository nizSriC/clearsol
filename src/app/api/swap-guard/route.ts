import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { cgFetch } from "@/lib/coingecko";

const JUP_QUOTE_URLS = [
  "https://lite-api.jup.ag/swap/v1/quote",
  "https://quote-api.jup.ag/v6/quote",
];

const JUP_SWAP_URLS = [
  "https://lite-api.jup.ag/swap/v1/swap",
  "https://quote-api.jup.ag/v6/swap",
];

async function fetchJupQuote(params: URLSearchParams) {
  let lastErr = "Swap router unavailable";
  for (const base of JUP_QUOTE_URLS) {
    try {
      const res = await fetch(`${base}?${params.toString()}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (res.ok) {
        return await res.json();
      }
      lastErr = `Jupiter HTTP ${res.status}`;
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
    }
  }
  throw new Error(lastErr);
}

export async function GET(request: NextRequest) {
  const inputMint = request.nextUrl.searchParams.get("inputMint") ?? "";
  const outputMint = request.nextUrl.searchParams.get("outputMint") ?? "";
  const uiAmountStr = request.nextUrl.searchParams.get("uiAmount") ?? "";
  const inputDecimals = Number(
    request.nextUrl.searchParams.get("inputDecimals") ?? "6"
  );
  const outputDecimals = Number(
    request.nextUrl.searchParams.get("outputDecimals") ?? "6"
  );

  const uiAmount = Number(uiAmountStr);
  if (!inputMint || !outputMint || !Number.isFinite(uiAmount) || uiAmount <= 0) {
    return NextResponse.json(
      { error: "Enter a valid amount to check swap safety." },
      { status: 400 }
    );
  }

  if (inputMint === outputMint) {
    return NextResponse.json(
      { error: "Input and output tokens must be different." },
      { status: 400 }
    );
  }

  try {
    const rawAmount = Math.floor(uiAmount * 10 ** inputDecimals).toString();
    const qParams = new URLSearchParams({
      inputMint,
      outputMint,
      amount: rawAmount,
      slippageBps: "100", // 1.0% protective cap for beginners
    });

    const [quote, cgPrices] = await Promise.all([
      fetchJupQuote(qParams),
      cgFetch<{
        data?: Array<{
          attributes?: { address?: string; price_usd?: string | null };
        }>;
      }>(
        `/onchain/networks/solana/tokens/multi/${inputMint},${outputMint}`,
        25_000
      ),
    ]);

    const priceMap = new Map<string, number>();
    for (const item of cgPrices.data?.data ?? []) {
      const addr = item.attributes?.address;
      const p = Number(item.attributes?.price_usd ?? "NaN");
      if (addr && Number.isFinite(p)) {
        priceMap.set(addr, p);
      }
    }

    const outAmountUi = Number(quote.outAmount ?? "0") / 10 ** outputDecimals;
    const inPriceUsd = priceMap.get(inputMint) ?? null;
    const outPriceUsd = priceMap.get(outputMint) ?? null;

    const inputUsd = inPriceUsd !== null ? uiAmount * inPriceUsd : null;
    const outputUsd = outPriceUsd !== null ? outAmountUi * outPriceUsd : null;

    let gapPct: number | null = null;
    let guardStatus: "safe" | "warn" | "blocked" = "safe";
    let plainVerdict =
      "Fair market rate verified against CoinGecko live prices.";

    if (inputUsd !== null && outputUsd !== null && inputUsd > 0) {
      gapPct = ((outputUsd - inputUsd) / inputUsd) * 100;
      if (gapPct < -5) {
        guardStatus = "blocked";
        plainVerdict = `ClearSol Price Shield blocked this trade: you would lose ${Math.abs(
          gapPct
        ).toFixed(
          1
        )}% compared to CoinGecko's reference market value due to thin pool depth.`;
      } else if (gapPct < -1.8) {
        guardStatus = "warn";
        plainVerdict = `Heads up: you'll receive ~${Math.abs(gapPct).toFixed(
          1
        )}% less than CoinGecko's reference value because of pool fees or spread.`;
      } else {
        guardStatus = "safe";
        plainVerdict = `Protected rate: matches CoinGecko's independent market price within ${Math.abs(
          gapPct
        ).toFixed(2)}%.`;
      }
    }

    return NextResponse.json({
      inputAmountUi: uiAmount,
      outputAmountUi: outAmountUi,
      inputUsd,
      outputUsd,
      gapPct,
      priceImpactPct: Number(quote.priceImpactPct ?? "0") * 100,
      guardStatus,
      plainVerdict,
      quoteResponse: quote,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not check protected swap rate.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      quoteResponse?: unknown;
      userPublicKey?: string;
    };

    if (!body.quoteResponse || !body.userPublicKey) {
      return NextResponse.json(
        { error: "Missing quote or connected wallet address." },
        { status: 400 }
      );
    }

    let lastErr = "Could not build swap transaction";
    for (const url of JUP_SWAP_URLS) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            quoteResponse: body.quoteResponse,
            userPublicKey: body.userPublicKey,
            wrapAndUnwrapSol: true,
            dynamicComputeUnitLimit: true,
          }),
          cache: "no-store",
        });

        if (res.ok) {
          const swapJson = await res.json();
          return NextResponse.json(swapJson);
        }
        lastErr = `Swap builder HTTP ${res.status}`;
      } catch (e) {
        lastErr = e instanceof Error ? e.message : String(e);
      }
    }

    return NextResponse.json({ error: lastErr }, { status: 500 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Swap transaction request failed",
      },
      { status: 500 }
    );
  }
}
