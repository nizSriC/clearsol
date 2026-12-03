# ClearSol — Solana in Plain English

**Live App:** https://clearsol.vercel.app  
**GitHub Repo:** https://github.com/nizSriC/clearsol  
**Track:** Consumer Apps — CoinGecko API × Superteam Long Tail Hackathon

Most newcomers view crypto as lawless, confusing, and full of hidden traps: copycat tokens, unreadable contract flags, wallet balances inflated by illiquid hype, fake airdrop drainers, and leftover spam accounts locking up SOL. ClearSol puts a clean consumer fintech layer on top of Solana—translating CoinGecko's long-tail market, RWA, and onchain pool intelligence into plain English and safe 1-click actions.

## Screenshots

![ClearSol Safety Check](public/screenshots/safety-check.jpg)

---

## Core Features

1. **Plain-English Asset Safety Passport (`Check Any Asset`)**
   - Search by familiar name (`Apple`, `Bitcoin`, `Gold`, `USDC`, `Bonk`) or paste any Solana token address/link.
   - Translates technical contract & DEX risks into everyday human guarantees: supply printing locks, wallet freeze risk, whale concentration, 24h sell pressure, and a **Real-World $100 Exit Test** (estimating what $100 converts back to immediately based on pool cash reserves).
   - Multi-currency display (`USD $`, `BRL R$`, `EUR €`) for instant real-world context.
2. **Everyday Familiar Assets & Tokenized RWAs**
   - Guided entry point featuring regulated digital dollars (`USDC`, `USDY`), wrapped Bitcoin (`cbBTC`), physical gold (`XAUT0`), and tokenized equities/ETFs (`SPYx`, `NVDAx`, `AAPLx`) alongside live CoinGecko RWA benchmarks and live trending Solana pools for contrast.
3. **Clean & Real Wallet X-Ray + 1-Click SOL Deposit Recovery (`My Clean Wallet`)**
   - Compares **What Wallet Apps Claim** (*paper value*) against **Real Cash-Out Value Today** (discounting tokens whose pool liquidity cannot absorb a sale).
   - Detects empty leftover SPL / Token-2022 accounts and worthless spam dust, allowing the owner wallet to close empty accounts onchain and **reclaim locked ~0.002 SOL rent deposits** in 1 click.
4. **Eligible vs. Ineligible Airdrops & Anti-Phishing Shield (`Airdrops & Claims`)**
   - Checks any Solana wallet against official **Jupiter Merkle Distributors** (`JUP`, `CLOUD`, `DBR`, `ZEUS`, `WEN`, `UPT` + onchain `ClaimStatus` PDA verification) and **Streamflow Solana Airdrop Distributors**.
   - Cross-audits every discovered airdrop token against **CoinGecko's live USD prices & DEX pool reserves** to separate **Verified Claimable Money** from **$0-Liquidity Bait Drops** (hiding external links on unverified drops) while explicitly listing **Not Eligible** official campaigns + a plain-English educational FAQ.
   - Smart search detection: pasting a Solana wallet address into `Check Any Asset` automatically recognizes it onchain as a wallet and offers 1-click routing to `Airdrops & Claims` or `My Clean Wallet`.
5. **Price-Shielded Swaps (Jupiter × CoinGecko Fair-Price Guard)**
   - Before signing a swap on Solana, ClearSol compares Jupiter's live route output against CoinGecko's independent USD token prices, warning or blocking trades when thin liquidity would cause an unfair loss (`>5%` gap).
6. **Shareable Safety Links & Solana Actions / Blinks**
   - Includes `/actions.json` and `/api/actions/check` following the Solana Actions specification so safety checks can be shared and unfurled anywhere.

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
- **Live Mainnet Account Inspection** (`getBalance` + `getParsedTokenAccountsByOwner` across both **SPL Token** and **Token-2022** programs) via a resilient server-side RPC layer (`src/lib/solana-rpc.ts` & `/api/solana-rpc`).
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
