import bs58 from "bs58";
import { sha256 } from "@noble/hashes/sha256";
import { ed25519 } from "@noble/curves/ed25519";

export const b58 = bs58;
export const isSol = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s) && (() => { try { return bs58.decode(s).length === 32; } catch { return false; } })();

function onCurve(b: Uint8Array) { try { ed25519.ExtendedPoint.fromHex(b); return true; } catch { return false; } }
export function findPda(seeds: Uint8Array[], program: string): string {
  const pid = bs58.decode(program); const tag = new TextEncoder().encode("ProgramDerivedAddress");
  for (let bump = 255; bump >= 0; bump--) {
    const parts = [...seeds, Uint8Array.of(bump), pid, tag];
    const len = parts.reduce((a, p) => a + p.length, 0); const buf = new Uint8Array(len); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
    const h = sha256(buf);
    if (!onCurve(h)) return bs58.encode(h);
  }
  throw new Error("no PDA");
}
export const u64le = (n: bigint) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, n, true); return b; };
export const disc = (name: string) => Buffer.from(sha256(new TextEncoder().encode(name))).subarray(0, 8).toString("hex");
