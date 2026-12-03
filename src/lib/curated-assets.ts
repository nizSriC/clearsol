export interface CuratedAssetDefinition {
  id: string;
  category: "cash" | "crypto" | "commodity" | "stock";
  categoryLabel: string;
  familiarName: string;
  plainTagline: string;
  howItWorks: string;
  watchOut: string;
  mintAddress: string;
  symbol: string;
  coingeckoId?: string;
  rwaId?: string;
  issuer: string;
}

export const FAMILIAR_SOLANA_ASSETS: CuratedAssetDefinition[] = [
  {
    id: "usdc",
    category: "cash",
    categoryLabel: "Digital Dollar",
    familiarName: "US Dollar (USDC)",
    plainTagline: "1-to-1 digital US dollar backed by regulated cash & short-term US Treasuries.",
    howItWorks: "Each USDC is redeemable 1:1 for a real US dollar held in regulated cash and Treasury reserves by Circle, moving on Solana in under a second.",
    watchOut: "Designed to stay at $1.00 — great for holding cash or cashing out profits, not for price growth.",
    mintAddress: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    symbol: "USDC",
    coingeckoId: "usd-coin",
    issuer: "Circle",
  },
  {
    id: "usdy",
    category: "cash",
    categoryLabel: "Savings Yield",
    familiarName: "US Treasury Dollar (USDY)",
    plainTagline: "Tokenized short-term US Treasury bills designed to earn yield onchain.",
    howItWorks: "Backed by short-term US Treasury bills and bank demand deposits managed by Ondo. Instead of sending extra tokens, the token's price slowly rises over time as interest accrues.",
    watchOut: "Not a bank account or FDIC-insured; check pool liquidity before converting large amounts.",
    mintAddress: "A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6",
    symbol: "USDY",
    coingeckoId: "ondo-us-dollar-yield",
    issuer: "Ondo Finance",
  },
  {
    id: "sol",
    category: "crypto",
    categoryLabel: "Network Currency",
    familiarName: "Solana (SOL)",
    plainTagline: "The native currency of the Solana network, used for instant transfers and apps.",
    howItWorks: "SOL powers every transaction on Solana (fees are typically ~$0.001). Keeping a few dollars of SOL in your wallet lets you swap, claim, or clean accounts anytime.",
    watchOut: "Crypto prices can swing sharply day to day; keep only what you're comfortable seeing fluctuate.",
    mintAddress: "So11111111111111111111111111111111111111112",
    symbol: "SOL",
    coingeckoId: "solana",
    issuer: "Solana Network",
  },
  {
    id: "cbbtc",
    category: "crypto",
    categoryLabel: "Digital Gold",
    familiarName: "Bitcoin on Solana (cbBTC)",
    plainTagline: "Real Bitcoin backed 1:1 in custody so you can hold BTC with Solana speed.",
    howItWorks: "Coinbase holds 1 real BTC in custody for every 1 cbBTC issued on Solana, letting you hold Bitcoin exposure with sub-second transfers and low fees.",
    watchOut: "Relies on Coinbase custody backing, and its value moves up and down with Bitcoin's market price.",
    mintAddress: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij",
    symbol: "cbBTC",
    coingeckoId: "coinbase-wrapped-btc",
    issuer: "Coinbase",
  },
  {
    id: "spyx",
    category: "stock",
    categoryLabel: "Stock Index",
    familiarName: "S&P 500 Index (SPYx)",
    plainTagline: "Tokenized tracker following the top 500 US public companies on Solana.",
    howItWorks: "Backed by real S&P 500 ETF shares held by regulated custodians via Backed/xStocks, allowing 24/7 fractional ownership directly in your Solana wallet.",
    watchOut: "Because Solana DEX pools run 24/7 while Wall Street closes on weekends, check ClearSol's Price Shield for weekend spread.",
    mintAddress: "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W",
    symbol: "SPYx",
    rwaId: "spdr-s-p-500-etf-trust",
    issuer: "Backed / xStocks",
  },
  {
    id: "nvdax",
    category: "stock",
    categoryLabel: "Tokenized Stock",
    familiarName: "NVIDIA Stock (NVDAx)",
    plainTagline: "Tokenized share tracking NVIDIA equity, tradable 24/7 on Solana DEX pools.",
    howItWorks: "Each NVDAx token tracks 1 share of NVIDIA (NVDA) held in custody, letting you hold fractional exposure onchain without a traditional brokerage.",
    watchOut: "Single-stock volatility plus off-hours DEX spread when US stock markets are closed.",
    mintAddress: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
    symbol: "NVDAx",
    rwaId: "nvidia",
    issuer: "Backed / xStocks",
  },
  {
    id: "aaplx",
    category: "stock",
    categoryLabel: "Tokenized Stock",
    familiarName: "Apple Stock (AAPLx)",
    plainTagline: "Tokenized share tracking Apple Inc., priced live against onchain pool depth.",
    howItWorks: "Tracks 1 share of Apple Inc. (AAPL) backed by regulated custodial shares, tradable in fractional amounts directly on Solana.",
    watchOut: "Always verify the fair-price quote against CoinGecko's reference price during weekends or after-hours.",
    mintAddress: "XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp",
    symbol: "AAPLx",
    rwaId: "apple",
    issuer: "Backed / xStocks",
  },
  {
    id: "xaut",
    category: "commodity",
    categoryLabel: "Physical Gold",
    familiarName: "Tether Gold (XAUT0)",
    plainTagline: "Each whole token represents one troy ounce of physical gold held in vaults.",
    howItWorks: "Backed by physical gold bars stored in Swiss vaults, bridged to Solana so you can buy even $10 worth of gold exposure instantly.",
    watchOut: "Check pool depth before large trades; gold prices move slowly compared to crypto, but onchain liquidity varies.",
    mintAddress: "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P",
    symbol: "XAUT0",
    rwaId: "gold",
    coingeckoId: "tether-gold",
    issuer: "Tether Gold",
  },
];

export const QUICK_CHECK_EXAMPLES = [
  {
    label: "US Dollar (USDC)",
    badge: "Trusted Cash",
    address: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  },
  {
    label: "Bitcoin (cbBTC)",
    badge: "Backed 1:1",
    address: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij",
  },
  {
    label: "S&P 500 (SPYx)",
    badge: "Tokenized ETF",
    address: "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W",
  },
  {
    label: "Bonk (BONK)",
    badge: "Popular Meme",
    address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  },
];

export const DEMO_WALLET_EXAMPLES = [
  {
    label: "Everyday Solana User (3 Tokens + 8 Empty Slots)",
    description: "Real mainnet wallet with active holdings plus 8 leftover empty accounts locking SOL",
    address: "E3T8kXRWsSTLvZC5vQrV3QfrN1jQXe9tFZnamhQrs6yw",
  },
  {
    label: "Solana Reference Wallet (8 Accounts)",
    description: "Official Solana Cookbook reference wallet on mainnet",
    address: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg",
  },
];

export const DEMO_AIRDROP_WALLETS = [
  {
    label: "Eligible JUP Wallet (200 Unclaimed JUP)",
    description: "Official Solana reference wallet with an unclaimed 200 JUP Merkle allocation",
    address: "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg",
  },
  {
    label: "Public Wallet with Bait Drops Filtered",
    description: "Demonstrates how ClearSol flags unverified $0-liquidity bait airdrops",
    address: "86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY",
  },
  {
    label: "Everyday Wallet (Ineligible Example)",
    description: "Shows clean Ineligible anti-phishing verification across major campaigns",
    address: "E3T8kXRWsSTLvZC5vQrV3QfrN1jQXe9tFZnamhQrs6yw",
  },
];

export const KNOWN_BLUECHIP_MINTS = new Set<string>([
  "So11111111111111111111111111111111111111112", // SOL
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij", // cbBTC
  "3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh", // WBTC (Portal)
  "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", // JUP
  "A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6", // USDY
]);
