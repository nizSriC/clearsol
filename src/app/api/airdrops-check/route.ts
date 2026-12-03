import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { buildAirdropCheckReport } from "@/lib/airdrops";

const BASE58_WALLET = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(request: NextRequest) {
  const address = (request.nextUrl.searchParams.get("address") ?? "").trim();

  if (!BASE58_WALLET.test(address)) {
    return NextResponse.json(
      { error: "Please enter a valid Solana wallet address." },
      { status: 400 }
    );
  }

  try {
    const report = await buildAirdropCheckReport(address);
    return NextResponse.json(report);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Could not check airdrop eligibility right now.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
