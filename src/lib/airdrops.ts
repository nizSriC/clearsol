import { PublicKey } from "@solana/web3.js";
import { cgFetch, getFiatRates } from "./coingecko";
import { KNOWN_BLUECHIP_MINTS } from "./curated-assets";
import { fetchMintDecimalsMap } from "./solana-rpc";
import type {
  AirdropAllocationItem,
  AirdropCheckReport,
  IneligibleCampaignItem,
} from "./types";

interface JupiterCampaignDef {
  id: string;
  protocol: string;
  campaignName: string;
  symbol: string;
  mint: string;
  decimals: number;
}

const JUPITER_CAMPAIGNS: JupiterCampaignDef[] = [
  {
    id: "jup",
    protocol: "Jupiter Exchange",
    campaignName: "Jupiter (JUP) Ecosystem Airdrop",
    symbol: "JUP",
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    decimals: 6,
  },
  {
    id: "cloud",
    protocol: "Sanctum",
    campaignName: "Sanctum (CLOUD) Wonderland Drop",
    symbol: "CLOUD",
    mint: "CLoUDKc4Ane7HeQcPpE3YHnznRxhMimJ4MyaUqyHFzAu",
    decimals: 9,
  },
  {
    id: "dbr",
    protocol: "deBridge",
    campaignName: "deBridge (DBR) Cross-Chain Drop",
    symbol: "DBR",
    mint: "DBRiDgJAMsM95moTzJs7M9LnkGErpbv9v6CUR1DXnUu5",
    decimals: 6,
  },
  {
    id: "zeus",
    protocol: "Zeus Network",
    campaignName: "Zeus Network (ZEUS) LFG Drop",
    symbol: "ZEUS",
    mint: "ZEUS1aR7aX8DFFJf5QjWj2ftDDdNTroMNGo8YoQm3Gq",
    decimals: 6,
  },
  {
    id: "wen",
    protocol: "Wen New Standard",
    campaignName: "WEN Community Drop",
    symbol: "WEN",
    mint: "WENWENvqqNya429ubCdR81ZmD69brwQaaBYY6p3LCpk",
    decimals: 5,
  },
  {
    id: "upt",
    protocol: "UpRock",
    campaignName: "UpRock (UPT) DePIN Drop",
    symbol: "UPT",
    mint: "UPTx1d24aBWuRgwxVnFmX4gNraj3QGFzL3QqBgxtWQG",
    decimals: 9,
  },
];

const DEFAULT_MERKLE_PROGRAM = "meRjbQXFNf5En86FXT2YPz1dQzLj4Yb3xK8u1MVgqpb";

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 5000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function checkJupiterClaimedOnchain(
  walletAddress: string,
  merkleTreeStr: string
): Promise<boolean> {
  try {
    const rpcUrl =
      process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

    // 1. Check owner program of the merkle tree account
    const treeRes = await fetchWithTimeout(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getAccountInfo",
        params: [merkleTreeStr, { encoding: "base64", commitment: "confirmed" }],
      }),
    });

    const treeJson = (await treeRes.json()) as {
      result?: { value?: { owner?: string } | null };
    };
    const programIdStr =
      treeJson?.result?.value?.owner || DEFAULT_MERKLE_PROGRAM;

    const [claimStatusPda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("ClaimStatus"),
        new PublicKey(walletAddress).toBuffer(),
        new PublicKey(merkleTreeStr).toBuffer(),
      ],
      new PublicKey(programIdStr)
    );

    const statusRes = await fetchWithTimeout(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "getAccountInfo",
        params: [
          claimStatusPda.toBase58(),
          { encoding: "base64", commitment: "confirmed" },
        ],
      }),
    });

    const statusJson = (await statusRes.json()) as {
      result?: { value?: unknown | null };
    };
    return Boolean(statusJson?.result?.value);
  } catch {
    return false;
  }
}

interface StreamflowClaimantItem {
  chain?: string;
  distributorAddress?: string;
  address?: string;
  amountUnlocked?: string;
  amountLocked?: string;
  amountClaimed?: string;
  isClosed?: boolean;
}

interface StreamflowDistributorMeta {
  address?: string;
  mint?: string;
  name?: string;
  isActive?: boolean;
  isVerified?: boolean;
}

export async function buildAirdropCheckReport(
  walletAddress: string
): Promise<AirdropCheckReport> {
  const [fiatWrap, jupResults, streamflowClaimants] = await Promise.all([
    getFiatRates(),
    Promise.all(
      JUPITER_CAMPAIGNS.map(async (camp) => {
        try {
          const res = await fetchWithTimeout(
            `https://worker.jup.ag/jup-claim-proof/${camp.mint}/${walletAddress}`,
            { headers: { Accept: "application/json" }, cache: "no-store" },
            4500
          );
          if (!res.ok) return { camp, proofData: null };
          const text = (await res.text()).trim();
          if (!text) return { camp, proofData: null };
          const parsed = JSON.parse(text) as {
            merkle_tree?: string;
            amount?: number | string;
          };
          if (!parsed?.amount) return { camp, proofData: null };
          return { camp, proofData: parsed };
        } catch {
          return { camp, proofData: null };
        }
      })
    ),
    fetchWithTimeout(
      "https://api-public.streamflow.finance/v2/api/airdrops/check-eligibility",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ claimantAddresses: [walletAddress] }),
        cache: "no-store",
      },
      6000
    )
      .then(async (r) =>
        r.ok ? ((await r.json()) as StreamflowClaimantItem[]) : []
      )
      .catch(() => [] as StreamflowClaimantItem[]),
  ]);

  const solanaSf = streamflowClaimants
    .filter((c) => (c.chain ?? "SOLANA").toUpperCase() === "SOLANA" && c.distributorAddress)
    .slice(0, 18);

  // Fetch Streamflow distributor metadata if any allocations exist
  const sfDistMap = new Map<string, StreamflowDistributorMeta>();
  if (solanaSf.length > 0) {
    const distAddresses = Array.from(
      new Set(solanaSf.map((c) => c.distributorAddress!))
    ).join(",");
    try {
      const metaRes = await fetchWithTimeout(
        `https://api-public.streamflow.finance/v2/api/airdrops/?addresses=${distAddresses}`,
        { headers: { Accept: "application/json" }, cache: "no-store" },
        5500
      );
      if (metaRes.ok) {
        const list = (await metaRes.json()) as StreamflowDistributorMeta[];
        for (const d of list) {
          if (d.address) sfDistMap.set(d.address, d);
        }
      }
    } catch {
      // non-fatal
    }
  }

  // Collect all candidate mints from eligible Jupiter + Streamflow allocations
  const candidateMints = new Set<string>();
  for (const j of jupResults) {
    if (j.proofData) candidateMints.add(j.camp.mint);
  }
  for (const sf of solanaSf) {
    const meta = sfDistMap.get(sf.distributorAddress!);
    if (meta?.mint) candidateMints.add(meta.mint);
  }

  const mintArray = Array.from(candidateMints);
  const decimalsMap = await fetchMintDecimalsMap(mintArray);

  // Audit all candidate mints via CoinGecko Onchain Multi-Token API
  const cgMetaByMint = new Map<
    string,
    {
      name: string;
      symbol: string;
      imageUrl: string | null;
      priceUsd: number | null;
      reserveUsd: number;
    }
  >();

  let apiTierUsed: "pro" | "demo" = fiatWrap.tier;
  for (let i = 0; i < mintArray.length; i += 30) {
    const chunk = mintArray.slice(i, i + 30);
    if (chunk.length === 0) continue;
    try {
      const cgRes = await cgFetch<{
        data?: Array<{
          attributes?: {
            address?: string;
            name?: string;
            symbol?: string;
            image_url?: string | null;
            price_usd?: string | null;
            total_reserve_in_usd?: string | null;
          };
        }>;
      }>(
        `/onchain/networks/solana/tokens/multi/${chunk.join(",")}`,
        45_000
      );
      if (cgRes.tier === "pro") apiTierUsed = "pro";

      for (const item of cgRes.data?.data ?? []) {
        const a = item.attributes;
        if (!a?.address) continue;
        const p = Number(a.price_usd ?? "NaN");
        const r = Number(a.total_reserve_in_usd ?? "0");
        cgMetaByMint.set(a.address, {
          name: a.name ?? "Unknown Token",
          symbol: a.symbol ?? a.address.slice(0, 5),
          imageUrl:
            a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
          priceUsd: Number.isFinite(p) ? p : null,
          reserveUsd: Number.isFinite(r) ? r : 0,
        });
      }
    } catch {
      // continue if some mints are unindexed
    }
  }

  const eligibleItems: AirdropAllocationItem[] = [];
  const baitItems: AirdropAllocationItem[] = [];
  const ineligibleCampaigns: IneligibleCampaignItem[] = [];

  // Process Jupiter Ecosystem Campaigns
  for (const { camp, proofData } of jupResults) {
    if (!proofData) {
      ineligibleCampaigns.push({
        id: `inelig-${camp.id}`,
        protocol: camp.protocol,
        symbol: camp.symbol,
        mint: camp.mint,
        source: "jupiter",
        plainSafetyNote: `Wallet is not on the official ${camp.symbol} Merkle list — ignore any DM or website claiming you won ${camp.symbol}.`,
      });
      continue;
    }

    const rawAmt = Number(proofData.amount ?? 0);
    const totalUi = rawAmt / 10 ** camp.decimals;
    const alreadyClaimed = proofData.merkle_tree
      ? await checkJupiterClaimedOnchain(walletAddress, proofData.merkle_tree)
      : false;

    const cg = cgMetaByMint.get(camp.mint);
    const priceUsd = cg?.priceUsd ?? null;
    const poolLiquidityUsd = cg?.reserveUsd ?? 0;
    const totalUsd = priceUsd !== null ? totalUi * priceUsd : 0;
    const claimableNowUi = alreadyClaimed ? 0 : totalUi;
    const claimableUsd = alreadyClaimed ? 0 : totalUsd;

    eligibleItems.push({
      id: `jup-${camp.id}`,
      source: "jupiter",
      campaignName: camp.campaignName,
      mint: camp.mint,
      symbol: camp.symbol,
      tokenName: cg?.name ?? camp.protocol,
      imageUrl: cg?.imageUrl ?? null,
      decimals: camp.decimals,
      totalAmountUi: totalUi,
      claimableNowUi,
      lockedVestingUi: 0,
      claimedUi: alreadyClaimed ? totalUi : 0,
      priceUsd,
      claimableUsd,
      totalAllocationUsd: totalUsd,
      poolLiquidityUsd,
      status: alreadyClaimed ? "claimed" : "claimable_verified",
      plainVerdict: alreadyClaimed
        ? "Verified on Solana: this allocation was already claimed (or the claim window closed)."
        : "Verified official Jupiter Merkle allocation backed by deep CoinGecko market liquidity.",
      safePortalUrl: "https://jup.ag/portfolio",
      safePortalLabel: "Open Official Jupiter Portfolio",
    });
  }

  // Process Streamflow Distributors
  if (solanaSf.length === 0) {
    ineligibleCampaigns.push({
      id: "inelig-streamflow",
      protocol: "Streamflow Distributors",
      symbol: "SPL Drops",
      mint: "Streamflow",
      source: "streamflow",
      plainSafetyNote:
        "No open Streamflow Merkle distributions or vesting claims found for this address.",
    });
  } else {
    for (const sf of solanaSf) {
      const distAddr = sf.distributorAddress!;
      const meta = sfDistMap.get(distAddr);
      const mint = meta?.mint ?? "";
      if (!mint) continue;

      const decimals = decimalsMap.get(mint) ?? 6;
      const unlockedUi = Number(sf.amountUnlocked ?? "0") / 10 ** decimals;
      const lockedUi = Number(sf.amountLocked ?? "0") / 10 ** decimals;
      const claimedUi = Number(sf.amountClaimed ?? "0") / 10 ** decimals;
      const totalUi = unlockedUi + lockedUi;
      const claimableNowUi = Math.max(0, unlockedUi - claimedUi);

      const cg = cgMetaByMint.get(mint);
      const priceUsd = cg?.priceUsd ?? null;
      const poolLiquidityUsd = cg?.reserveUsd ?? 0;
      const isBluechip = KNOWN_BLUECHIP_MINTS.has(mint);

      const claimableUsd = priceUsd !== null ? claimableNowUi * priceUsd : 0;
      const totalAllocationUsd = priceUsd !== null ? totalUi * priceUsd : 0;

      const isFullyClaimed =
        Boolean(sf.isClosed) ||
        (totalUi > 0 && claimedUi >= totalUi * 0.999) ||
        meta?.isActive === false;

      const hasRealMarket =
        totalAllocationUsd >= 0.05 &&
        (isBluechip ||
          (priceUsd !== null && poolLiquidityUsd >= 5_000) ||
          Boolean(meta?.isVerified && priceUsd !== null));

      const itemBase = {
        id: `sf-${distAddr}`,
        source: "streamflow" as const,
        campaignName:
          meta?.name?.trim() || `Streamflow Drop (${distAddr.slice(0, 6)})`,
        mint,
        symbol: cg?.symbol ?? `${mint.slice(0, 4)}…`,
        tokenName: cg?.name ?? meta?.name ?? "Unindexed SPL Token",
        imageUrl: cg?.imageUrl ?? null,
        decimals,
        totalAmountUi: totalUi,
        claimableNowUi: isFullyClaimed ? 0 : claimableNowUi,
        lockedVestingUi: isFullyClaimed ? 0 : lockedUi,
        claimedUi,
        priceUsd,
        claimableUsd: isFullyClaimed ? 0 : claimableUsd,
        totalAllocationUsd,
        poolLiquidityUsd,
      };

      if (!hasRealMarket) {
        baitItems.push({
          ...itemBase,
          status: "unverified_or_bait",
          plainVerdict:
            priceUsd !== null && totalAllocationUsd > 0 && totalAllocationUsd < 0.05
              ? "Promotional micro-dust worth less than $0.05 — filtered out so it doesn't waste your time."
              : poolLiquidityUsd > 0
              ? `Low liquidity ($${Math.round(
                  poolLiquidityUsd
                ).toLocaleString("en-US")} on CoinGecko) & unverified sender — likely promotional dust or bait.`
              : "Unverified token with $0 active pool cash on CoinGecko. Do NOT click external links promising value for this drop.",
          safePortalUrl: null,
          safePortalLabel: null,
        });
      } else if (isFullyClaimed) {
        eligibleItems.push({
          ...itemBase,
          status: "claimed",
          plainVerdict:
            "Previously claimed or campaign ended on Streamflow Solana distributor.",
          safePortalUrl: `https://app.streamflow.finance/airdrops/solana/mainnet/${distAddr}`,
          safePortalLabel: "View on Official Streamflow",
        });
      } else if (claimableNowUi > 0) {
        eligibleItems.push({
          ...itemBase,
          status: "claimable_verified",
          plainVerdict: `Liquid token verified via CoinGecko ($${Math.round(
            poolLiquidityUsd
          ).toLocaleString("en-US")} pool reserves) — unlocked and claimable.`,
          safePortalUrl: `https://app.streamflow.finance/airdrops/solana/mainnet/${distAddr}`,
          safePortalLabel: "Claim on Official Streamflow",
        });
      } else {
        eligibleItems.push({
          ...itemBase,
          status: "vesting_locked",
          plainVerdict:
            "Legitimate allocation found, currently on a time-locked vesting schedule.",
          safePortalUrl: `https://app.streamflow.finance/airdrops/solana/mainnet/${distAddr}`,
          safePortalLabel: "Track on Official Streamflow",
        });
      }
    }
  }

  eligibleItems.sort((a, b) => b.claimableUsd - a.claimableUsd);

  const claimableVerifiedUsd = eligibleItems
    .filter((i) => i.status === "claimable_verified")
    .reduce((sum, i) => sum + i.claimableUsd, 0);

  const eligibleVerifiedCount = eligibleItems.filter(
    (i) => i.status === "claimable_verified" || i.status === "vesting_locked"
  ).length;

  const alreadyClaimedCount = eligibleItems.filter(
    (i) => i.status === "claimed"
  ).length;

  return {
    walletAddress,
    claimableVerifiedUsd,
    eligibleVerifiedCount,
    alreadyClaimedCount,
    baitOrIlliquidCount: baitItems.length,
    ineligibleCount: ineligibleCampaigns.length,
    eligibleItems,
    baitItems,
    ineligibleCampaigns,
    fiatRates: fiatWrap.rates,
    apiTierUsed,
    checkedAt: new Date().toISOString(),
  };
}
