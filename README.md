# ClearSol — Solana in Plain English

**Live App:** https://clearsol.vercel.app  
**Demo Video (2m52s):** https://www.loom.com/share/fd4afbeb12d54c73899e17cb03dfc6c2  
**GitHub Repo:** https://github.com/nizSriC/clearsol  
**Track:** Consumer Apps — CoinGecko API × Superteam Long Tail Hackathon

Most newcomers view crypto as lawless, confusing, and full of hidden traps: copycat tokens, unreadable contract flags, wallet balances inflated by illiquid hype, fake airdrop drainers, and leftover spam accounts locking up SOL. ClearSol puts a clean consumer fintech layer on top of Solana—translating CoinGecko's long-tail market, RWA, and onchain pool intelligence into plain English and safe 1-click actions.

## Screenshots

### Stocks & Compare — Real-World Assets vs. Crypto Simulator & Live Spread Check
![ClearSol Stocks and Compare](public/screenshots/stocks-compare.jpg)

### Explore Assets (Plain-English Guides) & Live Wallet Profile Dropdown
![ClearSol Explore Assets and Wallet Profile](public/screenshots/explore-wallet-profile.jpg)

### Protected Convert — Jupiter Router × CoinGecko Fair-Price Shield
![ClearSol Protected Convert](public/screenshots/protected-convert.png)

### Airdrops & FAQ — Eligible vs. Ineligible Anti-Phishing Shield
![ClearSol Airdrops and FAQ](public/screenshots/airdrops-shield.jpg)

---

## Core Features

1. **Stocks & Real-World vs. Crypto Simulator (`Stocks & Compare`)**
   - *"Yes — you can buy Apple, NVIDIA, S&P 500 & Gold right on Solana."*
   - Interactive daily multi-line SVG chart (`30D / 90D / 180D`) with hover crosshair and daily tooltips comparing $100 / $500 / $1,000 across tokenized equities (`SPYx`, `AAPLx`, `NVDAx`), physical gold (`XAUT0`), US Treasuries (`USDY`), Bitcoin (`cbBTC`), Solana (`SOL`), or any custom Solana token—showing exact **Start → Today** prices, **Final Value**, and **Worst Drop Along the Way (Max Drawdown)**.
   - **Live Onchain Spread Monitor:** compares live Solana DEX prices for tokenized stocks & gold against CoinGecko's global `/rwas/markets` reference benchmarks so newcomers know if they're paying a fair price or an off-hours spread.
2. **Plain-English Asset Safety Passport (`Safety Check`)**
   - Search by familiar name (`Apple`, `Bitcoin`, `Gold`, `USDC`, `Bonk`), paste any Solana token address, or paste a Solana wallet address (smart onchain detection automatically offers 1-click routing to `Airdrops & FAQ` or `Clean Wallet`).
   - Translates contract & DEX risks into everyday human guarantees: supply printing locks, wallet freeze risk, whale concentration, 24h sell pressure, and a **Real-World $100 Exit Test**.
3. **Guided Catalog & Speculation Radar (`Explore Assets`)**
   - Curated cards for Digital Dollars, US Treasury Yield, Tokenized Stocks, Gold & Bitcoin—each with an interactive **`i`** explainer (*How it works* + *Good to know*)—plus a live **Speculation Radar** of trending Solana pools for contrast.
4. **Protected Convert (`Protected Convert`)**
   - Compares Jupiter's live swap route against CoinGecko's independent USD token prices before signing, capping slippage at 1% and automatically blocking trades with >5% unfair value loss.
5. **Clean Wallet, SOL Deposit Recovery & Trading Reality PnL (`Clean Wallet` + Top-Right Wallet Profile)**
   - Compares **What Wallet Apps Claim** (*paper value*) against **Real Cash-Out Value Today** and lets the owner close empty SPL / Token-2022 slots (or burn sub-$0.10 dust) to **reclaim locked ~0.002 SOL rent deposits**.
   - Includes **Trading Reality (PnL)** powered by CoinGecko's Analyst Wallet PnL endpoint (realized/unrealized PnL and win rate), plus a custom **Wallet Profile Dropdown** in the top-right corner showing live holdings on every tab.
6. **Eligible vs. Ineligible Airdrops & Anti-Phishing Shield (`Airdrops & FAQ`)**
   - Checks official **Jupiter Merkle Distributors** (`JUP`, `CLOUD`, `DBR`, `ZEUS`, `WEN`, `UPT` + onchain `ClaimStatus` PDA verification) and **Streamflow Solana Distributors**, cross-auditing every token with CoinGecko to quarantine `$0`-liquidity bait drops while clearly listing **Not Eligible** official campaigns + a plain-English FAQ.
7. **Shareable Safety Links & Solana Actions / Blinks**
   - Exposes `/actions.json` and `/api/actions/check` following the Solana Actions specification.

---

## How CoinGecko API Is Used

All CoinGecko requests run server-side (`src/lib/coingecko.ts`) with short-TTL caching so API keys are never exposed to the client:

- **`GET /onchain/networks/solana/tokens/{address}/ohlcv/day`** & **`GET /coins/{id}/market_chart`** — Powers the interactive Real-World Stocks & Gold vs. Crypto historical comparison chart and Max Drawdown calculator.
- **`GET /onchain/wallets/{address}/pnl?networks=solana`** *(Analyst plan)* — Powers the Wallet Trading Reality (PnL) report inside `Clean Wallet` (realized/unrealized PnL and win rate).
- **`GET /onchain/networks/solana/tokens/{address}?include=top_pools`** — Real-time USD token price, FDV, 24h volume, active DEX pool cash reserves (`reserve_in_usd`), pool creation age, and 24h buy/sell transaction counts.
- **`GET /onchain/networks/solana/tokens/{address}/info`** — Onchain `gt_score`, `mint_authority` & `freeze_authority` security flags, metadata, and CoinGecko coin mapping.
- **`GET /onchain/networks/solana/tokens/{address}/top_holders`** *(Analyst plan)* — Top holder wallet ownership percentages to detect insider supply concentration.
- **`GET /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools`** — Batch-prices up to 30 wallet token mints per call with pool reserve depth to calculate *Real Cash-Out Value* vs. *Paper Value*.
- **`GET /onchain/search/pools?query={q}&network=solana`** — Resolves human-friendly search queries to Solana mint addresses.
- **`GET /onchain/networks/solana/trending_pools?include=base_token`** — Powers live speculative pool examples so users can test ClearSol against volatile launches.
- **`GET /rwas/markets`** — Fetches global Real-World Asset (tokenized stocks, ETFs, and commodities) reference benchmarks.
- **`GET /simple/price?ids=solana,usd-coin&vs_currencies=usd,brl,eur`** — Powers live multi-fiat conversion (`USD`, `BRL`, `EUR`) and SOL deposit valuation.

Market data and onchain pool analytics are attributed throughout the UI following the [CoinGecko Attribution Guide](https://brand.coingecko.com/resources/attribution-guide).

---

## How Solana Is Used

- **Solana Wallet Standard Integration** (`@solana/wallet-adapter-react`) supporting Phantom, Solflare, Backpack, and all Wallet Standard wallets.
- **Live Mainnet Account Inspection** (`getBalance` + `getTokenAccountsByOwner` with `jsonParsed` across both **SPL Token** and **Token-2022** programs + onchain `ClaimStatus` PDA verification for Jupiter Merkle Distributors) via a resilient server-side RPC layer (`src/lib/solana-rpc.ts` & `/api/solana-rpc`).
- **Onchain SOL Rent Reclamation**: Builds and signs real Solana transactions using `createCloseAccountInstruction` (and optional `createBurnCheckedInstruction` for sub-$0.10 spam dust) from `@solana/spl-token` to return locked SOL storage deposits directly to the user.
- **Protected Onchain Swaps**: Builds and signs `VersionedTransaction` swaps via Jupiter v6 / v1 router after passing ClearSol's CoinGecko price-sanity check.
- **Solana Actions / Blinks**: Exposes `/actions.json` and `/api/actions/check` with Solana Action headers.

---

## Quick Setup (Run Locally)

1. **Install dependencies:**
   ```bash
   npm install --legacy-peer-deps
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and add your CoinGecko Analyst (Pro) or Demo API key:
   ```bash
   cp .env.example .env.local
   ```
   Edit `.env.local`:
   ```env
   COINGECKO_API_KEY=your_coingecko_api_key_here
   COINGECKO_API_TIER=auto
   SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
   NEXT_PUBLIC_SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Attribution

Data powered by [CoinGecko API](https://www.coingecko.com/en/api) and on-chain DEX data via [GeckoTerminal](https://www.geckoterminal.com).
