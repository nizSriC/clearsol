export const TOKEN_PROGRAM_ID_STR = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM_ID_STR = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

const DEFAULT_RPC_ENDPOINTS = [
  process.env.SOLANA_RPC_URL,
  process.env.NEXT_PUBLIC_SOLANA_RPC_URL,
  "https://api.mainnet-beta.solana.com",
].filter((url): url is string => Boolean(url && url.startsWith("http")));

function getUniqueRpcEndpoints(): string[] {
  return Array.from(new Set(DEFAULT_RPC_ENDPOINTS));
}

async function rpcCall<T>(method: string, params: unknown[]): Promise<T> {
  const endpoints = getUniqueRpcEndpoints();
  let lastError: Error | null = null;

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "ClearSol/1.0",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method,
          params,
        }),
        cache: "no-store",
      });

      if (!res.ok) {
        lastError = new Error(`RPC HTTP ${res.status} from ${endpoint}`);
        continue;
      }

      const json = (await res.json()) as {
        result?: T;
        error?: { code: number; message: string };
      };

      if (json.error) {
        lastError = new Error(`RPC error: ${json.error.message}`);
        continue;
      }

      if (json.result !== undefined) {
        return json.result;
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  throw lastError ?? new Error("All Solana RPC endpoints failed");
}

export interface ParsedTokenAccountRaw {
  pubkey: string;
  programId: string;
  lamports: number;
  mint: string;
  rawAmount: string;
  uiAmount: number;
  decimals: number;
  state: string;
}

interface CachedWalletScan {
  expiresAt: number;
  solBalance: number;
  tokenAccounts: ParsedTokenAccountRaw[];
}

const walletScanCache = new Map<string, CachedWalletScan>();

export async function fetchWalletOnchainState(walletAddress: string): Promise<{
  solBalance: number;
  tokenAccounts: ParsedTokenAccountRaw[];
}> {
  const cached = walletScanCache.get(walletAddress);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      solBalance: cached.solBalance,
      tokenAccounts: cached.tokenAccounts,
    };
  }

  // Run sequentially to avoid triggering public RPC burst rate-limits
  const balanceRes = await rpcCall<{ value: number }>("getBalance", [
    walletAddress,
    { commitment: "confirmed" },
  ]);

  const splRes = await rpcCall<{
    value: Array<{
      pubkey: string;
      account: {
        lamports: number;
        owner: string;
        data: {
          parsed?: {
            info?: {
              mint?: string;
              state?: string;
              tokenAmount?: {
                amount?: string;
                decimals?: number;
                uiAmount?: number | null;
                uiAmountString?: string;
              };
            };
          };
        };
      };
    }>;
  }>("getTokenAccountsByOwner", [
    walletAddress,
    { programId: TOKEN_PROGRAM_ID_STR },
    { encoding: "jsonParsed", commitment: "confirmed" },
  ]);

  const token2022Res = await rpcCall<{
    value: Array<{
      pubkey: string;
      account: {
        lamports: number;
        owner: string;
        data: {
          parsed?: {
            info?: {
              mint?: string;
              state?: string;
              tokenAmount?: {
                amount?: string;
                decimals?: number;
                uiAmount?: number | null;
                uiAmountString?: string;
              };
            };
          };
        };
      };
    }>;
  }>("getTokenAccountsByOwner", [
    walletAddress,
    { programId: TOKEN_2022_PROGRAM_ID_STR },
    { encoding: "jsonParsed", commitment: "confirmed" },
  ]).catch(() => ({ value: [] }));

  const solBalance = (balanceRes?.value ?? 0) / 1_000_000_000;
  const combined = [
    ...(splRes?.value ?? []).map((item) => ({
      item,
      programId: TOKEN_PROGRAM_ID_STR,
    })),
    ...(token2022Res?.value ?? []).map((item) => ({
      item,
      programId: TOKEN_2022_PROGRAM_ID_STR,
    })),
  ];

  const tokenAccounts: ParsedTokenAccountRaw[] = [];
  for (const { item, programId } of combined) {
    const info = item.account?.data?.parsed?.info;
    const mint = info?.mint;
    const tokenAmount = info?.tokenAmount;
    if (!mint || !tokenAmount) continue;

    const rawAmount = tokenAmount.amount ?? "0";
    const decimals = tokenAmount.decimals ?? 0;
    const uiAmount =
      tokenAmount.uiAmount !== null && tokenAmount.uiAmount !== undefined
        ? tokenAmount.uiAmount
        : Number(tokenAmount.uiAmountString ?? "0");

    tokenAccounts.push({
      pubkey: item.pubkey,
      programId,
      lamports: item.account.lamports ?? 2039280,
      mint,
      rawAmount,
      uiAmount: Number.isFinite(uiAmount) ? uiAmount : 0,
      decimals,
      state: info?.state ?? "initialized",
    });
  }

  walletScanCache.set(walletAddress, {
    expiresAt: Date.now() + 25_000,
    solBalance,
    tokenAccounts,
  });

  return { solBalance, tokenAccounts };
}

const SYSTEM_PROGRAM_ID = "11111111111111111111111111111111";

export async function classifySolanaAddress(
  address: string
): Promise<"mint" | "wallet" | "other"> {
  try {
    const res = await rpcCall<{
      value: {
        owner?: string;
        data?: {
          parsed?: { type?: string };
        } | string[];
      } | null;
    }>("getAccountInfo", [
      address,
      { encoding: "jsonParsed", commitment: "confirmed" },
    ]);

    // Unfunded Solana keypair on-curve/address defaults to a wallet user may paste
    if (!res.value) {
      return "wallet";
    }

    const owner = res.value.owner ?? "";
    if (owner === SYSTEM_PROGRAM_ID) {
      return "wallet";
    }

    if (
      owner === TOKEN_PROGRAM_ID_STR ||
      owner === TOKEN_2022_PROGRAM_ID_STR
    ) {
      const parsedType =
        res.value.data && !Array.isArray(res.value.data)
          ? res.value.data.parsed?.type
          : undefined;
      if (parsedType === "mint") return "mint";
      return "other";
    }

    return "other";
  } catch {
    return "other";
  }
}

export async function fetchMintDecimalsMap(
  mints: string[]
): Promise<Map<string, number>> {
  const result = new Map<string, number>();
  const unique = Array.from(new Set(mints)).slice(0, 50);
  if (unique.length === 0) return result;

  try {
    const res = await rpcCall<{
      value: Array<{
        data?: {
          parsed?: {
            info?: { decimals?: number };
          };
        };
      } | null>;
    }>("getMultipleAccounts", [
      unique,
      { encoding: "jsonParsed", commitment: "confirmed" },
    ]);

    (res.value ?? []).forEach((acc, idx) => {
      const dec = acc?.data?.parsed?.info?.decimals;
      if (typeof dec === "number") {
        result.set(unique[idx], dec);
      }
    });
  } catch {
    // Fallback handled by caller
  }

  return result;
}

