import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { buildTokenSafetyReport } from "@/lib/coingecko";

const ACTION_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Action-Version, X-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": "2.2.1",
  "X-Blockchain-Ids": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: ACTION_HEADERS });
}

export async function GET(request: NextRequest) {
  const token =
    request.nextUrl.searchParams.get("token") ??
    "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

  try {
    const report = await buildTokenSafetyReport(token);
    const badge =
      report.verdict === "trusted"
        ? "TRUSTED"
        : report.verdict === "caution"
        ? "CAUTION"
        : "HIGH RISK";

    const origin = request.nextUrl.origin;

    return NextResponse.json(
      {
        type: "action",
        icon:
          report.imageUrl ??
          `${origin}/favicon.ico`,
        title: `ClearSol Check: ${report.name} (${report.symbol}) — ${badge} (${report.trustScore}/100)`,
        description: `${report.headline}\n\n${report.checks
          .slice(0, 3)
          .map((c) => `• ${c.label}: ${c.plainSummary}`)
          .join("\n")}\n\nData powered by CoinGecko API.`,
        label:
          report.verdict === "danger"
            ? "High Risk — Disabled"
            : `Open in ClearSol`,
        disabled: report.verdict === "danger",
        links: {
          actions: [
            {
              type: "external-link",
              label: `Inspect ${report.symbol} in ClearSol`,
              href: `${origin}/?token=${encodeURIComponent(report.address)}`,
            },
          ],
        },
      },
      { headers: ACTION_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "Unable to load token action",
      },
      { status: 400, headers: ACTION_HEADERS }
    );
  }
}
