import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const ALLOWED_METHODS = new Set([
  "getLatestBlockhash",
  "getBalance",
  "getAccountInfo",
  "getMultipleAccounts",
  "getMinimumBalanceForRentExemption",
  "getSignatureStatuses",
  "sendTransaction",
  "simulateTransaction",
  "getBlockHeight",
  "getSlot",
]);

const RPC_UPSTREAMS = [
  process.env.SOLANA_RPC_URL,
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL,
  "https://api.mainnet-beta.solana.com",
  "https://solana.drpc.org",
  "https://solana-rpc.publicnode.com",
].filter((u): u is string => Boolean(u && u.startsWith("http")));

export async function POST(request: NextRequest) {
  try {
    const payload = (await request.json()) as {
      method?: string;
      params?: unknown[];
      id?: unknown;
      jsonrpc?: string;
    };

    if (!payload?.method || !ALLOWED_METHODS.has(payload.method)) {
      return NextResponse.json(
        { error: "Method not permitted on client proxy" },
        { status: 403 }
      );
    }

    const uniqueUpstreams = Array.from(new Set(RPC_UPSTREAMS));
    for (const upstream of uniqueUpstreams) {
      try {
        const res = await fetch(upstream, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          cache: "no-store",
        });

        if (res.ok) {
          const data = await res.json();
          if (!data.error) {
            return NextResponse.json(data);
          }
        }
      } catch {
        // try next upstream
      }
    }

    return NextResponse.json(
      { error: "All upstream Solana RPC nodes failed" },
      { status: 502 }
    );
  } catch {
    return NextResponse.json({ error: "Invalid JSON-RPC body" }, { status: 400 });
  }
}
