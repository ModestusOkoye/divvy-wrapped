import { refreshWrap, isWallet } from "../../lib/divvy";

export default async (req: Request) => {
  const w = new URL(req.url).searchParams.get("w") ?? "";
  if (!isWallet(w)) return;
  await refreshWrap(w).catch((e) => console.error("divvy-warm:", String(e?.message ?? e).slice(0, 200)));
};

export const config = { background: true };
