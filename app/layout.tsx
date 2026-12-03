import "./globals.css";
import type { Metadata, Viewport } from "next";
export const metadata: Metadata = {
  title: "DivvyBet 2026 Wrapped — unofficial fan prototype",
  description: "Your 2026 on DivvyBet: slips, record, profit, biggest win, favourite league, Hi-Lo rounds.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#02060e" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}
