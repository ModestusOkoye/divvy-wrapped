import { isSol } from "./sol";
import { isEvm } from "./polymarket";
export const MAX_SOL = 2, MAX_EVM = 3;
export function parseWallets(sp: URLSearchParams | Record<string, string | undefined>): { sol: string | null; evm: string | null; sols: string[]; evms: string[]; error?: string } {
  const get = (k: string) => ((sp instanceof URLSearchParams ? sp.get(k) : sp[k]) ?? "").trim();
  const split = (s: string) => [...new Set(s.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean))];
  const sols = split(get("sol")), evms = split(get("evm")).map((x) => x.toLowerCase());
  const out = { sol: sols.length ? sols.join(",") : null, evm: evms.length ? evms.join(",") : null, sols, evms };
  if (!sols.length && !evms.length) return { ...out, error: "Paste a Solana address, a 0x address, or both." };
  if (sols.length > MAX_SOL || evms.length > MAX_EVM) return { ...out, error: `Up to ${MAX_SOL} Solana and ${MAX_EVM} 0x addresses at once.` };
  const badS = sols.find((s) => !isSol(s)), badE = evms.find((e) => !isEvm(e));
  if (badS) return { ...out, error: "That Solana address doesn't look right (it should be 32–44 letters and numbers)." };
  if (badE) return { ...out, error: "That 0x address doesn't look right (0x followed by 40 characters)." };
  return out;
}
