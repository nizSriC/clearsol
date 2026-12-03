import { NextResponse } from "next/server";
import { buildDiscoverData } from "@/lib/coingecko";

export async function GET() {
  try {
    const data = await buildDiscoverData();
    return NextResponse.json(data);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load market overview";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
