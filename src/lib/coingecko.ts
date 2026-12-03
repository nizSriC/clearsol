import {
  FAMILIAR_SOLANA_ASSETS,
  KNOWN_BLUECHIP_MINTS,
} from "./curated-assets";
import type {
  CuratedAssetCard,
  DiscoverResponse,
  FiatRates,
  HolderSummary,
  PlainCheckItem,
  PoolSummary,
  SafetyVerdict,
  TokenSafetyReport,
  TrendingContrastItem,
  WalletTokenHolding,
  WalletXRayReport,
} from "./types";
import type { ParsedTokenAccountRaw } from "./solana-rpc";

const PRO_BASE_URL = "https://pro-api.coingecko.com/api/v3";
const DEMO_BASE_URL = "https://api.coingecko.com/api/v3";
const GT_PUBLIC_BASE_URL = "https://api.geckoterminal.com/api/v2";

interface CacheEntry<T> {
  expiresAt: number;
  value: T;
  tier: "pro" | "demo";
}

const memoryCache = new Map<string, CacheEntry<unknown>>();

function getConfiguredKey(): string | null {
  const raw = process.env.COINGECKO_API_KEY?.trim();
  if (
    !raw ||
    raw === "COLE_SUA_CHAVE_AQUI" ||
    raw === "your_coingecko_api_key_here"
  ) {
    return null;
  }
  return raw;
}

export async function cgFetch<T>(
  path: string,
  ttlMs = 45_000
): Promise<{ data: T; tier: "pro" | "demo" }> {
  const cached = memoryCache.get(path) as CacheEntry<T> | undefined;
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    return { data: cached.value, tier: cached.tier };
  }

  const apiKey = getConfiguredKey();
  const tierPref = (process.env.COINGECKO_API_TIER ?? "auto").toLowerCase();

  // 1. Try Pro / Analyst endpoint when key is present and tier isn't forced to demo
  if (apiKey && tierPref !== "demo") {
    try {
      const proRes = await fetch(`${PRO_BASE_URL}${path}`, {
        headers: {
          Accept: "application/json",
          "x-cg-pro-api-key": apiKey,
        },
        cache: "no-store",
      });

      if (proRes.ok) {
        const json = (await proRes.json()) as T;
        memoryCache.set(path, {
          expiresAt: now + ttlMs,
          value: json,
          tier: "pro",
        });
        return { data: json, tier: "pro" };
      }

      if (proRes.status === 404) {
        throw new Error(`NOT_FOUND:${path}`);
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("NOT_FOUND:")) {
        throw err;
      }
    }
  }

  // 2. Try CoinGecko Demo API if key is present or if non-onchain endpoint
  if (apiKey || !path.startsWith("/onchain/")) {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (apiKey) {
      headers["x-cg-demo-api-key"] = apiKey;
    }

    const demoRes = await fetch(`${DEMO_BASE_URL}${path}`, {
      headers,
      cache: "no-store",
    });

    if (demoRes.ok) {
      const json = (await demoRes.json()) as T;
      memoryCache.set(path, {
        expiresAt: now + ttlMs,
        value: json,
        tier: "demo",
      });
      return { data: json, tier: "demo" };
    }

    if (demoRes.status === 404) {
      throw new Error(`NOT_FOUND:${path}`);
    }

    if (!path.startsWith("/onchain/")) {
      const text = await demoRes.text().catch(() => "");
      throw new Error(
        `CoinGecko API HTTP ${demoRes.status} on ${path}: ${text.slice(0, 180)}`
      );
    }
  }

  // 3. Keyless fallback for /onchain/* via CoinGecko's public GeckoTerminal v2 endpoint
  const gtPath = path.replace(/^\/onchain/, "");
  const gtRes = await fetch(`${GT_PUBLIC_BASE_URL}${gtPath}`, {
    headers: {
      Accept: "application/json;version=20230302",
    },
    cache: "no-store",
  });

  if (gtRes.status === 404) {
    throw new Error(`NOT_FOUND:${path}`);
  }

  if (!gtRes.ok) {
    const text = await gtRes.text().catch(() => "");
    throw new Error(
      `Onchain API HTTP ${gtRes.status} on ${gtPath}: ${text.slice(0, 180)}`
    );
  }

  const json = (await gtRes.json()) as T;
  memoryCache.set(path, {
    expiresAt: now + ttlMs,
    value: json,
    tier: "demo",
  });
  return { data: json, tier: "demo" };
}

function toNum(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export async function getFiatRates(): Promise<{
  rates: FiatRates;
  tier: "pro" | "demo";
}> {
  try {
    const { data, tier } = await cgFetch<{
      solana?: { usd?: number; brl?: number; eur?: number };
      "usd-coin"?: { usd?: number; brl?: number; eur?: number };
    }>(
      "/simple/price?ids=solana,usd-coin&vs_currencies=usd,brl,eur",
      60_000
    );

    const usdcBrl = data["usd-coin"]?.brl ?? 5.8;
    const usdcEur = data["usd-coin"]?.eur ?? 0.93;
    const solUsd = data.solana?.usd ?? 180;

    return {
      rates: {
        usd: 1,
        brl: usdcBrl,
        eur: usdcEur,
        solUsd,
      },
      tier,
    };
  } catch {
    return {
      rates: { usd: 1, brl: 5.8, eur: 0.93, solUsd: 180 },
      tier: "demo",
    };
  }
}

const BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const FRIENDLY_ALIASES: Record<string, string> = {
  usdc: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  dollar: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  usd: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  usdt: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
  usdy: "A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6",
  sol: "So11111111111111111111111111111111111111112",
  solana: "So11111111111111111111111111111111111111112",
  btc: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij",
  bitcoin: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij",
  cbbtc: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij",
  gold: "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P",
  xaut: "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P",
  paxg: "5GgRAEmv8ZxF2PR5hY72Qs5x1bnQ6UK2RbTPoqJ3wSwW",
  apple: "XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp",
  aapl: "XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp",
  aaplx: "XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp",
  nvidia: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
  nvda: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
  nvdax: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
  sp500: "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W",
  spy: "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W",
  spyx: "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W",
  tesla: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB",
  tsla: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB",
  tslax: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB",
  bonk: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  jup: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  jupiter: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
};

export async function resolveSolanaTokenInput(rawInput: string): Promise<string> {
  const cleaned = rawInput.trim();
  if (!cleaned) {
    throw new Error("Please enter a token name, ticker, or Solana address.");
  }

  // Extract base58 address if user pasted a Solscan/Dexscreener/Birdeye URL
  const urlMatch = cleaned.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/);
  if (BASE58_REGEX.test(cleaned)) {
    return cleaned;
  }
  if (cleaned.includes("/") && urlMatch) {
    return urlMatch[0];
  }

  const lower = cleaned.toLowerCase().replace(/^\$/, "");
  if (FRIENDLY_ALIASES[lower]) {
    return FRIENDLY_ALIASES[lower];
  }

  // Search Solana pools via CoinGecko Onchain Search
  const encoded = encodeURIComponent(cleaned);
  const { data } = await cgFetch<{
    data?: Array<{
      relationships?: {
        base_token?: { data?: { id?: string } };
      };
    }>;
  }>(`/onchain/search/pools?query=${encoded}&network=solana`, 60_000);

  const firstBaseId = data?.data?.[0]?.relationships?.base_token?.data?.id;
  if (firstBaseId) {
    // Format is typically "solana_<mintAddress>"
    const mint = firstBaseId.replace(/^solana_/, "");
    if (BASE58_REGEX.test(mint)) {
      return mint;
    }
  }

  throw new Error(
    `Could not find a Solana token matching "${cleaned}". Try pasting its Solana token address.`
  );
}

interface OnchainTokenResponse {
  data?: {
    attributes?: {
      address?: string;
      name?: string;
      symbol?: string;
      image_url?: string | null;
      coingecko_coin_id?: string | null;
      price_usd?: string | null;
      fdv_usd?: string | null;
      market_cap_usd?: string | null;
      total_reserve_in_usd?: string | null;
      volume_usd?: { h24?: string | null };
    };
  };
  included?: Array<{
    id?: string;
    type?: string;
    attributes?: {
      address?: string;
      name?: string;
      reserve_in_usd?: string | null;
      volume_usd?: { h24?: string | null };
      price_change_percentage?: { h24?: string | null };
      pool_created_at?: string | null;
      transactions?: {
        h24?: { buys?: number; sells?: number };
      };
    };
    relationships?: {
      dex?: { data?: { id?: string } };
    };
  }>;
}

interface OnchainTokenInfoResponse {
  data?: {
    attributes?: {
      name?: string;
      symbol?: string;
      image_url?: string | null;
      coingecko_coin_id?: string | null;
      websites?: string[];
      description?: string | null;
      gt_score?: number | null;
      mint_authority?: string | boolean | null;
      freeze_authority?: string | boolean | null;
      holders?: {
        count?: number | null;
        distribution_percentage?: {
          top_10?: string | number | null;
        };
      };
    };
  };
}

interface TopHoldersResponse {
  data?: {
    attributes?: {
      holders?: Array<{
        address?: string;
        percentage?: string | number | null;
        label?: string | null;
      }>;
    };
  };
}

function parseAuthorityRevoked(val: unknown): boolean | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "boolean") return !val;
  const s = String(val).trim().toLowerCase();
  if (s === "no" || s === "false" || s === "none" || s === "null" || s === "revoked") {
    return true;
  }
  if (s === "yes" || s === "true" || BASE58_REGEX.test(String(val).trim())) {
    return false;
  }
  return null;
}

export async function buildTokenSafetyReport(
  rawInput: string
): Promise<TokenSafetyReport> {
  const address = await resolveSolanaTokenInput(rawInput);

  const [fiatWrap, tokenWrap, infoWrap, holdersWrap] = await Promise.all([
    getFiatRates(),
    cgFetch<OnchainTokenResponse>(
      `/onchain/networks/solana/tokens/${address}?include=top_pools`,
      40_000
    ),
    cgFetch<OnchainTokenInfoResponse>(
      `/onchain/networks/solana/tokens/${address}/info`,
      90_000
    ).catch(() => null),
    cgFetch<TopHoldersResponse>(
      `/onchain/networks/solana/tokens/${address}/top_holders?holders=10`,
      90_000
    ).catch(() => null),
  ]);

  const tokenAttr = tokenWrap.data?.data?.attributes;
  const infoAttr = infoWrap?.data?.data?.attributes;

  if (!tokenAttr && !infoAttr) {
    throw new Error("Token not indexed on Solana yet.");
  }

  const isBluechip = KNOWN_BLUECHIP_MINTS.has(address);
  const name = tokenAttr?.name ?? infoAttr?.name ?? "Unknown Token";
  const symbol = tokenAttr?.symbol ?? infoAttr?.symbol ?? "TOKEN";
  const imageUrl =
    tokenAttr?.image_url && tokenAttr.image_url !== "missing.png"
      ? tokenAttr.image_url
      : infoAttr?.image_url && infoAttr.image_url !== "missing.png"
      ? infoAttr.image_url
      : null;

  const coingeckoId =
    tokenAttr?.coingecko_coin_id ?? infoAttr?.coingecko_coin_id ?? null;
  const priceUsd = toNum(tokenAttr?.price_usd);
  const fdvUsd = toNum(tokenAttr?.fdv_usd);
  const marketCapUsd = toNum(tokenAttr?.market_cap_usd);
  const volume24hUsd = toNum(tokenAttr?.volume_usd?.h24) ?? 0;

  const rawPools = (tokenWrap.data?.included ?? []).filter(
    (item) => item.type === "pool"
  );

  const topPools: PoolSummary[] = rawPools.slice(0, 4).map((p) => {
    const a = p.attributes;
    return {
      address: a?.address ?? "",
      name: a?.name ?? `${symbol} Pool`,
      dex: p.relationships?.dex?.data?.id ?? "solana-dex",
      reserveUsd: toNum(a?.reserve_in_usd) ?? 0,
      volume24hUsd: toNum(a?.volume_usd?.h24) ?? 0,
      priceChange24h: toNum(a?.price_change_percentage?.h24),
      createdAt: a?.pool_created_at ?? null,
      buys24h: a?.transactions?.h24?.buys ?? 0,
      sells24h: a?.transactions?.h24?.sells ?? 0,
    };
  });

  const bestPool = topPools[0];
  const totalReserveUsd =
    toNum(tokenAttr?.total_reserve_in_usd) ??
    topPools.reduce((acc, p) => acc + p.reserveUsd, 0);

  const priceChange24h = bestPool?.priceChange24h ?? null;
  const gtScore = toNum(infoAttr?.gt_score);
  const mintAuthorityRevoked = parseAuthorityRevoked(infoAttr?.mint_authority);
  const freezeAuthorityRevoked = parseAuthorityRevoked(
    infoAttr?.freeze_authority
  );

  // Holders concentration
  const rawHoldersList = holdersWrap?.data?.data?.attributes?.holders ?? [];
  const topHolders = rawHoldersList.slice(0, 5).map((h) => ({
    address: h.address ?? "",
    percentage: toNum(h.percentage) ?? 0,
    label: h.label ?? null,
  }));

  let top10Pct = toNum(infoAttr?.holders?.distribution_percentage?.top_10);
  if (top10Pct === null && rawHoldersList.length > 0) {
    top10Pct = rawHoldersList
      .slice(0, 10)
      .reduce((sum, h) => sum + (toNum(h.percentage) ?? 0), 0);
  }
  const holdersCount = toNum(infoAttr?.holders?.count);

  // Build plain-English checks (NO crypto jargon!)
  const checks: PlainCheckItem[] = [];
  let score = 55;

  // 1. Liquidity / Cash-Out Ease
  if (totalReserveUsd >= 250_000) {
    score += 22;
    checks.push({
      id: "liquidity",
      label: "Easy to cash out",
      status: "good",
      plainSummary:
        "Deep market cash reserves — you can buy or sell normal amounts anytime without crashing the price.",
      rawMetric: `$${Math.round(totalReserveUsd).toLocaleString("en-US")} pool reserves`,
    });
  } else if (totalReserveUsd >= 15_000) {
    score += 5;
    checks.push({
      id: "liquidity",
      label: "Moderate cash-out depth",
      status: "warn",
      plainSummary:
        "Small purchases cash out fine, but selling thousands of dollars at once will lose value.",
      rawMetric: `$${Math.round(totalReserveUsd).toLocaleString("en-US")} pool reserves`,
    });
  } else {
    score -= 32;
    checks.push({
      id: "liquidity",
      label: "Hard to sell back",
      status: "bad",
      plainSummary:
        "Very little real money backs this market. Even a small sale could lose most of its value.",
      rawMetric: `$${Math.round(totalReserveUsd).toLocaleString("en-US")} pool reserves`,
    });
  }

  // 2. Mint Authority (Note: regulated stablecoins/RWAs intentionally keep mint authority with Circle/Backed!)
  const isRegulatedIssuer =
    address === "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" ||
    address === "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB" ||
    address === "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij" ||
    address === "A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6" ||
    FAMILIAR_SOLANA_ASSETS.some((a) => a.mintAddress === address);

  if (mintAuthorityRevoked === true) {
    score += 12;
    checks.push({
      id: "mint",
      label: "Supply printing is locked",
      status: "good",
      plainSummary:
        "Nobody can secretly print extra tokens out of thin air to dilute your money.",
      rawMetric: "Mint authority: Revoked",
    });
  } else if (mintAuthorityRevoked === false && isRegulatedIssuer) {
    score += 10;
    checks.push({
      id: "mint",
      label: "Managed by verified institution",
      status: "good",
      plainSummary:
        "New tokens are minted only when real-world backing (cash, BTC, or shares) enters custody.",
      rawMetric: "Regulated custodial issuer",
    });
  } else if (mintAuthorityRevoked === false) {
    score -= 22;
    checks.push({
      id: "mint",
      label: "Creator can print infinite copies",
      status: "bad",
      plainSummary:
        "Danger: the creator still holds the key to create unlimited new tokens and dump the price to zero.",
      rawMetric: "Mint authority: Active",
    });
  }

  // 3. Freeze Authority
  if (freezeAuthorityRevoked === true) {
    score += 10;
    checks.push({
      id: "freeze",
      label: "Nobody can freeze your wallet",
      status: "good",
      plainSummary:
        "Once in your wallet, the token creator cannot lock or block you from selling.",
      rawMetric: "Freeze authority: Disabled",
    });
  } else if (freezeAuthorityRevoked === false && isRegulatedIssuer) {
    checks.push({
      id: "freeze",
      label: "Standard compliance controls",
      status: "neutral",
      plainSummary:
        "Like regulated digital dollars or tokenized stocks, the issuer retains legal compliance controls.",
      rawMetric: "Issuer compliance authority",
    });
  } else if (freezeAuthorityRevoked === false) {
    score -= 25;
    checks.push({
      id: "freeze",
      label: "Creator can freeze your money",
      status: "bad",
      plainSummary:
        "High scam risk: the creator can block your wallet so you can buy in, but never sell out.",
      rawMetric: "Freeze authority: Active",
    });
  }

  // 4. Pool Age
  if (bestPool?.createdAt) {
    const ageDays =
      (Date.now() - new Date(bestPool.createdAt).getTime()) /
      (1000 * 60 * 60 * 24);
    if (ageDays >= 30) {
      score += 8;
      checks.push({
        id: "age",
        label: "Proven market track record",
        status: "good",
        plainSummary: `Trading actively for ${Math.floor(
          ageDays
        )} days — survived the risky first week where most copycats vanish.`,
        rawMetric: `Pool age: ${Math.floor(ageDays)} days`,
      });
    } else if (ageDays >= 3) {
      checks.push({
        id: "age",
        label: "Recently launched market",
        status: "warn",
        plainSummary: `Only ${Math.floor(
          ageDays
        )} days old — prices can swing wildly while early buyers exit.`,
        rawMetric: `Pool age: ${Math.floor(ageDays)} days`,
      });
    } else {
      score -= 15;
      checks.push({
        id: "age",
        label: "Brand-new (< 72 hours old)",
        status: "bad",
        plainSummary:
          "Created very recently. Most brand-new tokens on Solana lose 90%+ within days.",
        rawMetric: `Pool age: ${Math.max(1, Math.floor(ageDays * 24))} hours`,
      });
    }
  }

  // 5. Holder Concentration
  if (top10Pct !== null && !isRegulatedIssuer) {
    if (top10Pct <= 30) {
      score += 6;
      checks.push({
        id: "holders",
        label: "Spread across many owners",
        status: "good",
        plainSummary: `Top 10 wallets hold ${top10Pct.toFixed(
          1
        )}% — no single insider group owns almost everything.`,
        rawMetric: `Top 10 holders: ${top10Pct.toFixed(1)}%`,
      });
    } else if (top10Pct <= 60) {
      score -= 6;
      checks.push({
        id: "holders",
        label: "Noticeable whale concentration",
        status: "warn",
        plainSummary: `Top 10 wallets control ${top10Pct.toFixed(
          1
        )}% of the supply (often includes DEX pools and exchanges).`,
        rawMetric: `Top 10 holders: ${top10Pct.toFixed(1)}%`,
      });
    } else {
      score -= 18;
      checks.push({
        id: "holders",
        label: "Heavily controlled by a few wallets",
        status: "bad",
        plainSummary: `Top 10 wallets hold ${top10Pct.toFixed(
          1
        )}% — if a few big holders sell, the price can collapse.`,
        rawMetric: `Top 10 holders: ${top10Pct.toFixed(1)}%`,
      });
    }
  }

  // 6. 24h Buy vs Sell Pressure
  if (bestPool && bestPool.buys24h + bestPool.sells24h > 20) {
    const totalTx = bestPool.buys24h + bestPool.sells24h;
    const sellRatio = bestPool.sells24h / totalTx;
    if (sellRatio > 0.65) {
      score -= 10;
      checks.push({
        id: "pressure",
        label: "Heavy selling right now",
        status: "warn",
        plainSummary: `${Math.round(
          sellRatio * 100
        )}% of recent trades in the past 24 hours were people selling out.`,
        rawMetric: `${bestPool.buys24h.toLocaleString()} buys vs ${bestPool.sells24h.toLocaleString()} sells (24h)`,
      });
    } else {
      checks.push({
        id: "pressure",
        label: "Balanced two-way trading",
        status: "good",
        plainSummary:
          "Healthy mix of buyers and sellers over the last 24 hours.",
        rawMetric: `${bestPool.buys24h.toLocaleString()} buys vs ${bestPool.sells24h.toLocaleString()} sells (24h)`,
      });
    }
  }

  if (coingeckoId) {
    score += 10;
  }
  if (isBluechip) {
    score = Math.max(score, 92);
  }

  const trustScore = Math.max(5, Math.min(99, Math.round(score)));
  let verdict: SafetyVerdict = "caution";
  if (
    trustScore >= 75 &&
    totalReserveUsd >= 25_000 &&
    (mintAuthorityRevoked !== false || isRegulatedIssuer) &&
    (freezeAuthorityRevoked !== false || isRegulatedIssuer)
  ) {
    verdict = "trusted";
  } else if (
    trustScore < 45 ||
    totalReserveUsd < 5_000 ||
    (!isRegulatedIssuer && freezeAuthorityRevoked === false)
  ) {
    verdict = "danger";
  }

  const headline =
    verdict === "trusted"
      ? `${name} (${symbol}) looks verified, liquid, and straightforward to exit.`
      : verdict === "caution"
      ? `${name} (${symbol}) is tradable, but carries volatility or concentration risks.`
      : `High Risk: ${name} (${symbol}) shows red flags that can trap beginners.`;

  const plainExplanation =
    verdict === "trusted"
      ? `Listed on CoinGecko with $${Math.round(
          totalReserveUsd
        ).toLocaleString("en-US")} in active Solana pool reserves. You can convert in and out cleanly without hidden contract traps.`
      : verdict === "caution"
      ? `Has real trading activity on Solana, but double-check the warning items below before putting in money you cannot afford to see swing.`
      : `Either the pool lacks real cash to let you sell back, or the creator still controls dangerous contract permissions. Best avoided for everyday savings.`;

  // Estimate realistic $100 round-trip cash-out based on pool depth
  let cashOut100UsdEstimate: number | null = null;
  if (totalReserveUsd > 0) {
    const halfSideDepth = Math.max(totalReserveUsd / 2, 1);
    const impactFactor = 1 / (1 + 100 / halfSideDepth);
    cashOut100UsdEstimate = Number(
      Math.min(99.6, Math.max(0, 100 * impactFactor * 0.994)).toFixed(2)
    );
  }

  return {
    address,
    name,
    symbol,
    imageUrl,
    coingeckoId,
    priceUsd,
    fdvUsd,
    marketCapUsd,
    volume24hUsd,
    totalReserveUsd,
    priceChange24h,
    gtScore,
    mintAuthorityRevoked,
    freezeAuthorityRevoked,
    verdict,
    trustScore,
    headline,
    plainExplanation,
    cashOut100UsdEstimate,
    checks,
    topPools,
    holders: {
      top10Pct,
      holdersCount,
      topHolders,
    },
    websites: (infoAttr?.websites ?? []).filter(Boolean).slice(0, 3),
    description: infoAttr?.description
      ? infoAttr.description.slice(0, 320)
      : null,
    fiatRates: fiatWrap.rates,
    fetchedAt: new Date().toISOString(),
    apiTierUsed:
      tokenWrap.tier === "pro" || infoWrap?.tier === "pro" ? "pro" : "demo",
  };
}

export async function buildDiscoverData(): Promise<DiscoverResponse> {
  const mintCsv = FAMILIAR_SOLANA_ASSETS.map((a) => a.mintAddress).join(",");

  const [fiatWrap, simpleChangeWrap, multiWrap, rwaWrap, trendingWrap] = await Promise.all([
    getFiatRates(),
    cgFetch<Record<string, { usd?: number; usd_24h_change?: number }>>(
      "/simple/price?ids=solana,usd-coin,ondo-us-dollar-yield,coinbase-wrapped-btc,tether-gold&vs_currencies=usd&include_24hr_change=true",
      60_000
    ).catch(() => null),
    cgFetch<{
      data?: Array<{
        attributes?: {
          address?: string;
          price_usd?: string | null;
          total_reserve_in_usd?: string | null;
        };
      }>;
      included?: Array<{
        id?: string;
        type?: string;
        attributes?: {
          price_change_percentage?: { h24?: string | null };
        };
        relationships?: {
          base_token?: { data?: { id?: string } };
        };
      }>;
    }>(
      `/onchain/networks/solana/tokens/multi/${mintCsv}?include=top_pools`,
      60_000
    ).catch(() => null),
    cgFetch<
      Array<{
        id?: string;
        name?: string;
        symbol?: string;
        asset_type?: string;
        current_price?: number | null;
        market_cap?: number | null;
        price_change_percentage_24h?: number | null;
        tokenized_market_data?: {
          current_price?: number | null;
          market_cap?: number | null;
          price_change_percentage_24h?: number | null;
        };
      }>
    >("/rwas/markets?per_page=12&page=1", 120_000).catch(() => null),
    cgFetch<{
      data?: Array<{
        attributes?: {
          address?: string;
          name?: string;
          base_token_price_usd?: string | null;
          reserve_in_usd?: string | null;
          volume_usd?: { h24?: string | null };
          price_change_percentage?: { h24?: string | null };
          pool_created_at?: string | null;
        };
        relationships?: {
          base_token?: { data?: { id?: string } };
        };
      }>;
      included?: Array<{
        id?: string;
        type?: string;
        attributes?: {
          address?: string;
          name?: string;
          symbol?: string;
          image_url?: string | null;
        };
      }>;
    }>(
      "/onchain/networks/solana/trending_pools?include=base_token&page=1",
      60_000
    ).catch(() => null),
  ]);

  const byMint = new Map<
    string,
    { priceUsd: number | null; liquidityUsd: number | null; change24h: number | null }
  >();

  const poolChangeByMint = new Map<string, number | null>();
  for (const inc of multiWrap?.data?.included ?? []) {
    if (inc.type === "pool") {
      const baseId = inc.relationships?.base_token?.data?.id ?? "";
      const mint = baseId.replace(/^solana_/, "");
      if (mint && !poolChangeByMint.has(mint)) {
        poolChangeByMint.set(
          mint,
          toNum(inc.attributes?.price_change_percentage?.h24)
        );
      }
    }
  }

  for (const item of multiWrap?.data?.data ?? []) {
    const addr = item.attributes?.address;
    if (!addr) continue;
    byMint.set(addr, {
      priceUsd: toNum(item.attributes?.price_usd),
      liquidityUsd: toNum(item.attributes?.total_reserve_in_usd),
      change24h: poolChangeByMint.get(addr) ?? null,
    });
  }

  const rwaList = (rwaWrap?.data ?? []).slice(0, 8).map((r) => ({
    id: r.id ?? "",
    name: r.name ?? "",
    symbol: (r.symbol ?? "").toUpperCase(),
    assetType: r.asset_type ?? "rwa",
    currentPrice: toNum(
      r.tokenized_market_data?.current_price ?? r.current_price
    ),
    marketCap: toNum(r.tokenized_market_data?.market_cap ?? r.market_cap),
    priceChange24h: toNum(
      r.tokenized_market_data?.price_change_percentage_24h ??
        r.price_change_percentage_24h
    ),
  }));

  const rwaPriceMap = new Map<string, number>();
  const rwaChangeMap = new Map<string, number>();
  for (const r of rwaList) {
    if (r.id && r.currentPrice !== null) {
      rwaPriceMap.set(r.id, r.currentPrice);
    }
    if (r.id && r.priceChange24h !== null) {
      rwaChangeMap.set(r.id, r.priceChange24h);
    }
  }

  const familiarAssets: CuratedAssetCard[] = FAMILIAR_SOLANA_ASSETS.map((def) => {
    const live = byMint.get(def.mintAddress);
    const refPrice = def.rwaId ? rwaPriceMap.get(def.rwaId) ?? null : null;
    const simpleEntry = def.coingeckoId
      ? simpleChangeWrap?.data?.[def.coingeckoId]
      : undefined;
    const change24h =
      live?.change24h ??
      toNum(simpleEntry?.usd_24h_change) ??
      (def.rwaId ? rwaChangeMap.get(def.rwaId) ?? null : null);
    const liq = live?.liquidityUsd ?? null;
    return {
      ...def,
      priceUsd:
        live?.priceUsd ??
        toNum(simpleEntry?.usd) ??
        (def.id === "sol" ? fiatWrap.rates.solUsd : def.id === "usdc" ? 1 : refPrice),
      referencePriceUsd: refPrice,
      priceChange24h: change24h,
      liquidityUsd: liq,
      verdict: liq === null || liq >= 25_000 ? "trusted" : "caution",
    };
  });

  // Trending contrast samples ("See how ClearSol spots risky hype")
  const includedTokens = new Map<
    string,
    { name: string; symbol: string; imageUrl: string | null }
  >();
  for (const inc of trendingWrap?.data?.included ?? []) {
    if (inc.type === "token" && inc.id) {
      includedTokens.set(inc.id, {
        name: inc.attributes?.name ?? "Unknown",
        symbol: inc.attributes?.symbol ?? "TOKEN",
        imageUrl:
          inc.attributes?.image_url && inc.attributes.image_url !== "missing.png"
            ? inc.attributes.image_url
            : null,
      });
    }
  }

  const wildWestSamples: TrendingContrastItem[] = [];
  for (const p of (trendingWrap?.data?.data ?? []).slice(0, 5)) {
    const baseId = p.relationships?.base_token?.data?.id ?? "";
    const tokenAddress = baseId.replace(/^solana_/, "");
    if (!tokenAddress || KNOWN_BLUECHIP_MINTS.has(tokenAddress)) continue;

    const meta = includedTokens.get(baseId);
    const reserveUsd = toNum(p.attributes?.reserve_in_usd) ?? 0;
    const priceChange24h = toNum(p.attributes?.price_change_percentage?.h24);
    const createdAt = p.attributes?.pool_created_at ?? null;

    let quickRiskNote = "High short-term speculation — inspect before buying";
    if (reserveUsd < 25_000) {
      quickRiskNote = `Thin cash reserves ($${Math.round(reserveUsd).toLocaleString("en-US")})`;
    } else if (createdAt) {
      const hours = (Date.now() - new Date(createdAt).getTime()) / 3_600_000;
      if (hours < 72) {
        quickRiskNote = `Launched ${Math.max(1, Math.round(hours))}h ago — extreme volatility`;
      }
    }

    wildWestSamples.push({
      poolAddress: p.attributes?.address ?? "",
      tokenAddress,
      name: meta?.name ?? p.attributes?.name ?? "Trending Token",
      symbol: meta?.symbol ?? "SOL-TOKEN",
      imageUrl: meta?.imageUrl ?? null,
      priceUsd: toNum(p.attributes?.base_token_price_usd),
      priceChange24h,
      reserveUsd,
      volume24hUsd: toNum(p.attributes?.volume_usd?.h24) ?? 0,
      createdAt,
      quickRiskNote,
    });
    if (wildWestSamples.length >= 4) break;
  }

  const apiTierUsed =
    multiWrap?.tier === "pro" || rwaWrap?.tier === "pro" ? "pro" : "demo";

  return {
    fiatRates: fiatWrap.rates,
    familiarAssets,
    rwaHighlights: rwaList.slice(0, 6),
    wildWestSamples,
    apiTierUsed,
  };
}

export async function buildWalletXRayReport(
  walletAddress: string,
  solBalance: number,
  tokenAccounts: ParsedTokenAccountRaw[]
): Promise<WalletXRayReport> {
  const fiatWrap = await getFiatRates();
  const solUsd = fiatWrap.rates.solUsd;
  const solValueUsd = solBalance * solUsd;

  const nonZeroAccounts = tokenAccounts.filter((t) => t.rawAmount !== "0");
  const zeroAccounts = tokenAccounts.filter((t) => t.rawAmount === "0");

  // Batch fetch up to 60 unique mints in chunks of 30 from CoinGecko multi-token endpoint
  const uniqueMints = Array.from(new Set(nonZeroAccounts.map((t) => t.mint))).slice(
    0,
    60
  );

  interface MintMarketMeta {
    name: string;
    symbol: string;
    imageUrl: string | null;
    priceUsd: number | null;
    reserveUsd: number;
    volume24hUsd: number;
    change24h: number | null;
  }

  const marketByMint = new Map<string, MintMarketMeta>();
  let apiTierUsed: "pro" | "demo" = fiatWrap.tier;

  for (let i = 0; i < uniqueMints.length; i += 30) {
    const chunk = uniqueMints.slice(i, i + 30);
    if (chunk.length === 0) continue;

    try {
      const res = await cgFetch<{
        data?: Array<{
          attributes?: {
            address?: string;
            name?: string;
            symbol?: string;
            image_url?: string | null;
            price_usd?: string | null;
            total_reserve_in_usd?: string | null;
            volume_usd?: { h24?: string | null };
          };
        }>;
        included?: Array<{
          type?: string;
          attributes?: {
            price_change_percentage?: { h24?: string | null };
          };
          relationships?: {
            base_token?: { data?: { id?: string } };
          };
        }>;
      }>(
        `/onchain/networks/solana/tokens/multi/${chunk.join(",")}?include=top_pools`,
        30_000
      );

      if (res.tier === "pro") apiTierUsed = "pro";

      const changeMap = new Map<string, number | null>();
      for (const inc of res.data?.included ?? []) {
        if (inc.type === "pool") {
          const m = (inc.relationships?.base_token?.data?.id ?? "").replace(
            /^solana_/,
            ""
          );
          if (m && !changeMap.has(m)) {
            changeMap.set(
              m,
              toNum(inc.attributes?.price_change_percentage?.h24)
            );
          }
        }
      }

      for (const item of res.data?.data ?? []) {
        const a = item.attributes;
        if (!a?.address) continue;
        marketByMint.set(a.address, {
          name: a.name ?? "Unknown Token",
          symbol: a.symbol ?? a.address.slice(0, 5),
          imageUrl:
            a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
          priceUsd: toNum(a.price_usd),
          reserveUsd: toNum(a.total_reserve_in_usd) ?? 0,
          volume24hUsd: toNum(a.volume_usd?.h24) ?? 0,
          change24h: changeMap.get(a.address) ?? null,
        });
      }
    } catch {
      // Continue gracefully if a batch has unindexed tokens
    }
  }

  const holdings: WalletTokenHolding[] = nonZeroAccounts.map((acc) => {
    const meta = marketByMint.get(acc.mint);
    const rentSol = acc.lamports / 1_000_000_000;
    const rentUsd = rentSol * solUsd;
    const priceUsd = meta?.priceUsd ?? null;
    const paperValueUsd = priceUsd !== null ? acc.uiAmount * priceUsd : 0;
    const poolLiquidityUsd = meta?.reserveUsd ?? 0;
    const isBluechip = KNOWN_BLUECHIP_MINTS.has(acc.mint);

    // Compute realistic realizable exit value using pool reserve depth
    let realizableValueUsd = 0;
    let bucket: WalletTokenHolding["bucket"] = "high_risk";
    let plainNote = "";

    if (isBluechip) {
      realizableValueUsd = paperValueUsd * 0.998;
      bucket = paperValueUsd >= 0.05 ? "liquid_safe" : "empty_or_spam";
      plainNote =
        paperValueUsd >= 0.05
          ? "Trusted & deeply liquid — converts to cash anytime."
          : "Tiny leftover fraction ('dust') locking a small SOL account deposit.";
    } else if (priceUsd === null || poolLiquidityUsd < 500) {
      realizableValueUsd = 0;
      bucket = "empty_or_spam";
      plainNote =
        paperValueUsd > 1
          ? "Paper illusion: shows a price, but almost $0 real pool cash exists to sell into."
          : "Unindexed or dead token locking ~0.002 SOL of wallet deposit.";
    } else {
      const halfDepth = Math.max(poolLiquidityUsd / 2, 1);
      const impact = 1 / (1 + paperValueUsd / halfDepth);
      realizableValueUsd = Math.min(
        paperValueUsd,
        paperValueUsd * impact * 0.99,
        halfDepth * 0.85
      );

      if (paperValueUsd < 0.08) {
        bucket = "empty_or_spam";
        plainNote =
          "Worthless dust worth less than the SOL deposit locked inside its account.";
      } else if (poolLiquidityUsd >= 25_000 && realizableValueUsd >= paperValueUsd * 0.9) {
        bucket = "liquid_safe";
        plainNote = "Active Solana pool with enough cash depth to exit cleanly.";
      } else {
        bucket = "high_risk";
        plainNote =
          realizableValueUsd < paperValueUsd * 0.8
            ? `Thin pool ($${Math.round(
                poolLiquidityUsd
              ).toLocaleString("en-US")}) — selling all at once would lose ~${Math.round(
                (1 - realizableValueUsd / Math.max(paperValueUsd, 0.01)) * 100
              )}%.`
            : `Small pool ($${Math.round(
                poolLiquidityUsd
              ).toLocaleString("en-US")}) — watch price swings carefully.`;
      }
    }

    return {
      tokenAccount: acc.pubkey,
      programId: acc.programId,
      mint: acc.mint,
      symbol: meta?.symbol ?? `${acc.mint.slice(0, 4)}…`,
      name: meta?.name ?? `Unverified Token (${acc.mint.slice(0, 6)})`,
      imageUrl: meta?.imageUrl ?? null,
      decimals: acc.decimals,
      rawAmount: acc.rawAmount,
      uiAmount: acc.uiAmount,
      rentLamports: acc.lamports,
      rentSol,
      rentUsd,
      priceUsd,
      paperValueUsd,
      realizableValueUsd,
      poolLiquidityUsd,
      volume24hUsd: meta?.volume24hUsd ?? 0,
      priceChange24h: meta?.change24h ?? null,
      bucket,
      plainNote,
      canCloseDirectly: false,
      canBurnAndClose: realizableValueUsd < 0.1 && acc.state === "initialized",
    };
  });

  holdings.sort((a, b) => b.paperValueUsd - a.paperValueUsd);

  const emptyAccounts: WalletTokenHolding[] = zeroAccounts.map((acc) => {
    const rentSol = acc.lamports / 1_000_000_000;
    return {
      tokenAccount: acc.pubkey,
      programId: acc.programId,
      mint: acc.mint,
      symbol: `${acc.mint.slice(0, 4)}…${acc.mint.slice(-4)}`,
      name: "Empty Token Account",
      imageUrl: null,
      decimals: acc.decimals,
      rawAmount: "0",
      uiAmount: 0,
      rentLamports: acc.lamports,
      rentSol,
      rentUsd: rentSol * solUsd,
      priceUsd: null,
      paperValueUsd: 0,
      realizableValueUsd: 0,
      poolLiquidityUsd: 0,
      volume24hUsd: 0,
      priceChange24h: null,
      bucket: "empty_or_spam",
      plainNote:
        "0 balance leftover account holding ~0.002 SOL deposit you can reclaim for free.",
      canCloseDirectly: acc.state === "initialized",
      canBurnAndClose: false,
    };
  });

  const tokensPaperUsd = holdings.reduce((s, h) => s + h.paperValueUsd, 0);
  const tokensRealizableUsd = holdings.reduce(
    (s, h) => s + h.realizableValueUsd,
    0
  );

  const paperTotalUsd = solValueUsd + tokensPaperUsd;
  const realizableTotalUsd = solValueUsd + tokensRealizableUsd;
  const illusionGapUsd = Math.max(0, paperTotalUsd - realizableTotalUsd);

  const closableEmpty = emptyAccounts.filter((e) => e.canCloseDirectly);
  const reclaimableEmptySol = closableEmpty.reduce((s, e) => s + e.rentSol, 0);

  const dustItems = holdings.filter(
    (h) => h.bucket === "empty_or_spam" && h.canBurnAndClose
  );
  const dustReclaimableSol = dustItems.reduce((s, d) => s + d.rentSol, 0);

  return {
    walletAddress,
    solBalance,
    solValueUsd,
    paperTotalUsd,
    realizableTotalUsd,
    illusionGapUsd,
    reclaimableEmptyCount: closableEmpty.length,
    reclaimableEmptySol,
    reclaimableEmptyUsd: reclaimableEmptySol * solUsd,
    dustCount: dustItems.length,
    dustReclaimableSol,
    dustReclaimableUsd: dustReclaimableSol * solUsd,
    holdings,
    emptyAccounts,
    fiatRates: fiatWrap.rates,
    apiTierUsed,
    scannedAt: new Date().toISOString(),
  };
}
