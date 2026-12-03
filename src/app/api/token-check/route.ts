import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { buildTokenSafetyReport } from "@/lib/coingecko";
import { classifySolanaAddress } from "@/lib/solana-rpc";

const BASE58_ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(request: NextRequest) {
  const q = (
    request.nextUrl.searchParams.get("q") ??
    request.nextUrl.searchParams.get("address") ??
    ""
  ).trim();

  if (!q) {
    return NextResponse.json(
      { error: "Please enter a token name, symbol, or Solana address." },
      { status: 400 }
    );
  }

  // Smart detection: did the user paste a Solana WALLET address instead of a token mint?
  if (BASE58_ADDR.test(q)) {
    const addrKind = await classifySolanaAddress(q);
    if (addrKind === "wallet") {
      return NextResponse.json({
        kind: "wallet_detected",
        walletAddress: q,
      });
    }
  }

  try {
    const report = await buildTokenSafetyReport(q);
    return NextResponse.json({ kind: "token_report", report });
  } catch (err) {
    const raw = err instanceof Error ? err.message : "Could not check token";
    const clean = raw.startsWith("NOT_FOUND:")
      ? "We couldn't find this token on Solana. Double-check the address or try its name."
      : raw;
    return NextResponse.json({ error: clean }, { status: 400 });
  }
}
