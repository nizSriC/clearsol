export type CurrencyCode = "usd" | "brl" | "eur";

export interface FiatRates {
  usd: number;
  brl: number;
  eur: number;
  solUsd: number;
}

export type SafetyVerdict = "trusted" | "caution" | "danger";

export interface PlainCheckItem {
  id: string;
  label: string;
  status: "good" | "warn" | "bad" | "neutral";
  plainSummary: string;
  rawMetric: string;
}

export interface PoolSummary {
  address: string;
  name: string;
  dex: string;
  reserveUsd: number;
  volume24hUsd: number;
  priceChange24h: number | null;
  createdAt: string | null;
  buys24h: number;
  sells24h: number;
}

export interface HolderSummary {
  top10Pct: number | null;
  holdersCount: number | null;
  topHolders: Array<{
    address: string;
    percentage: number;
    label: string | null;
  }>;
}

export interface TokenSafetyReport {
  address: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  coingeckoId: string | null;
  priceUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  volume24hUsd: number;
  totalReserveUsd: number;
  priceChange24h: number | null;
  gtScore: number | null;
  mintAuthorityRevoked: boolean | null;
  freezeAuthorityRevoked: boolean | null;
  verdict: SafetyVerdict;
  trustScore: number;
  headline: string;
  plainExplanation: string;
  cashOut100UsdEstimate: number | null;
  checks: PlainCheckItem[];
  topPools: PoolSummary[];
  holders: HolderSummary;
  websites: string[];
  description: string | null;
  fiatRates: FiatRates;
  fetchedAt: string;
  apiTierUsed: "pro" | "demo";
}

export interface CuratedAssetCard {
  id: string;
  category: "cash" | "crypto" | "commodity" | "stock";
  categoryLabel: string;
  familiarName: string;
  plainTagline: string;
  mintAddress: string;
  symbol: string;
  coingeckoId?: string;
  rwaId?: string;
  issuer: string;
  howItWorks: string;
  watchOut: string;
  priceUsd: number | null;
  referencePriceUsd: number | null;
  priceChange24h: number | null;
  liquidityUsd: number | null;
  verdict: SafetyVerdict;
}

export interface TrendingContrastItem {
  poolAddress: string;
  tokenAddress: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  priceUsd: number | null;
  priceChange24h: number | null;
  reserveUsd: number;
  volume24hUsd: number;
  createdAt: string | null;
  quickRiskNote: string;
}

export interface DiscoverResponse {
  fiatRates: FiatRates;
  familiarAssets: CuratedAssetCard[];
  rwaHighlights: Array<{
    id: string;
    name: string;
    symbol: string;
    assetType: string;
    currentPrice: number | null;
    marketCap: number | null;
    priceChange24h: number | null;
  }>;
  wildWestSamples: TrendingContrastItem[];
  apiTierUsed: "pro" | "demo";
}

export interface WalletTokenHolding {
  tokenAccount: string;
  programId: string;
  mint: string;
  symbol: string;
  name: string;
  imageUrl: string | null;
  decimals: number;
  rawAmount: string;
  uiAmount: number;
  rentLamports: number;
  rentSol: number;
  rentUsd: number;
  priceUsd: number | null;
  paperValueUsd: number;
  realizableValueUsd: number;
  poolLiquidityUsd: number;
  volume24hUsd: number;
  priceChange24h: number | null;
  bucket: "liquid_safe" | "high_risk" | "empty_or_spam";
  plainNote: string;
  canCloseDirectly: boolean;
  canBurnAndClose: boolean;
}

export interface WalletXRayReport {
  walletAddress: string;
  solBalance: number;
  solValueUsd: number;
  paperTotalUsd: number;
  realizableTotalUsd: number;
  illusionGapUsd: number;
  reclaimableEmptyCount: number;
  reclaimableEmptySol: number;
  reclaimableEmptyUsd: number;
  dustCount: number;
  dustReclaimableSol: number;
  dustReclaimableUsd: number;
  holdings: WalletTokenHolding[];
  emptyAccounts: WalletTokenHolding[];
  fiatRates: FiatRates;
  apiTierUsed: "pro" | "demo";
  scannedAt: string;
}

export interface AirdropAllocationItem {
  id: string;
  source: "jupiter" | "streamflow";
  campaignName: string;
  mint: string;
  symbol: string;
  tokenName: string;
  imageUrl: string | null;
  decimals: number;
  totalAmountUi: number;
  claimableNowUi: number;
  lockedVestingUi: number;
  claimedUi: number;
  priceUsd: number | null;
  claimableUsd: number;
  totalAllocationUsd: number;
  poolLiquidityUsd: number;
  status:
    | "claimable_verified"
    | "claimed"
    | "vesting_locked"
    | "unverified_or_bait";
  plainVerdict: string;
  safePortalUrl: string | null;
  safePortalLabel: string | null;
}

export interface IneligibleCampaignItem {
  id: string;
  protocol: string;
  symbol: string;
  mint: string;
  source: "jupiter" | "streamflow";
  plainSafetyNote: string;
}

export interface AirdropCheckReport {
  walletAddress: string;
  claimableVerifiedUsd: number;
  eligibleVerifiedCount: number;
  alreadyClaimedCount: number;
  baitOrIlliquidCount: number;
  ineligibleCount: number;
  eligibleItems: AirdropAllocationItem[];
  baitItems: AirdropAllocationItem[];
  ineligibleCampaigns: IneligibleCampaignItem[];
  fiatRates: FiatRates;
  apiTierUsed: "pro" | "demo";
  checkedAt: string;
}

