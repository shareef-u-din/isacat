import { z } from "zod";

export const MARKET_CODES = ["US", "CA", "DE", "FR", "NL"] as const;
export const marketCodeSchema = z.enum(MARKET_CODES);
export type MarketCode = z.infer<typeof marketCodeSchema>;

export const MARKETS = [
  {
    code: "US",
    name: "United States",
    currency: "USD",
    region: "North America",
  },
  { code: "CA", name: "Canada", currency: "CAD", region: "North America" },
  { code: "DE", name: "Germany", currency: "EUR", region: "Europe" },
  { code: "FR", name: "France", currency: "EUR", region: "Europe" },
  { code: "NL", name: "Netherlands", currency: "EUR", region: "Europe" },
] as const;

export function marketCurrency(code: MarketCode): "USD" | "CAD" | "EUR" {
  const market = MARKETS.find((record) => record.code === code);
  if (!market) throw new Error(`Unsupported market: ${code}`);
  return market.currency;
}
