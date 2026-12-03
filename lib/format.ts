export function dp(token: string | null) {
  if (!token) return 2;
  if (token === "USDC" || token === "USDT") return 2;
  if (token === "SOL") return 3;
  return 0;
}
export function fmt(n: number, token: string | null, opts: { sign?: boolean } = {}) {
  const d = dp(token);
  const s = Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const sign = opts.sign ? (n > 0 ? "+" : n < 0 ? "−" : "") : n < 0 ? "−" : "";
  return sign + s;
}
export function usd(n: number) {
  const a = Math.abs(n);
  return (n < 0 ? "−$" : "$") + a.toLocaleString("en-US", { maximumFractionDigits: a < 10 ? 2 : 0 });
}
export const short = (w: string) => `${w.slice(0, 4)}…${w.slice(-4)}`;
export const pct = (x: number) => `${Math.round(x * 100)}%`;
