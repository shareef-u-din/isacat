import { z } from "zod";
import { marketCodeSchema, marketCurrency } from "../markets/market-schema.ts";

export const BUNDLE_STATUSES = ["active", "draft"] as const;
export type BundleStatus = (typeof BUNDLE_STATUSES)[number];

export interface BundleItem {
  id: string;
  productId: string;
  quantity: number;
}

export interface BundleMarketConfiguration {
  id: string;
  marketCode: string;
  sku: string;
  currency: string;
  enabled: boolean;
}

export interface Bundle {
  id: string;
  sku: string;
  name: string;
  description: string;
  status: BundleStatus;
  items: BundleItem[];
  markets: BundleMarketConfiguration[];
  updatedAt: string;
}

const bundleItemSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(1000),
});

const marketConfigurationSchema = z
  .object({
    id: z.string().min(1),
    marketCode: z.string().trim().toUpperCase().pipe(marketCodeSchema),
    sku: z
      .string()
      .trim()
      .min(3, "Market SKU must contain at least 3 characters.")
      .max(32, "Market SKU must contain at most 32 characters.")
      .regex(/^[a-zA-Z0-9][a-zA-Z0-9-]*$/, "Use letters, numbers, and hyphens.")
      .transform((sku) => sku.toUpperCase()),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Use a three-letter currency code."),
    enabled: z.boolean(),
  })
  .superRefine((market, context) => {
    if (market.currency !== marketCurrency(market.marketCode)) {
      context.addIssue({
        code: "custom",
        path: ["currency"],
        message: "Currency must match the market.",
      });
    }
  });

export const bundleInputSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(3, "SKU must contain at least 3 characters.")
      .max(32, "SKU must contain at most 32 characters.")
      .regex(/^[a-zA-Z0-9][a-zA-Z0-9-]*$/, "Use letters, numbers, and hyphens.")
      .transform((sku) => sku.toUpperCase()),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(1000),
    status: z.enum(BUNDLE_STATUSES),
    items: z.array(bundleItemSchema).min(1).max(100),
    markets: z.array(marketConfigurationSchema).max(20),
  })
  .superRefine((bundle, context) => {
    if (
      new Set(bundle.items.map((item) => item.id)).size !==
        bundle.items.length ||
      new Set(bundle.items.map((item) => item.productId)).size !==
        bundle.items.length
    ) {
      context.addIssue({
        code: "custom",
        path: ["items"],
        message: "Bundle product references and item IDs must be unique.",
      });
    }
    if (
      new Set(bundle.markets.map((market) => market.id)).size !==
      bundle.markets.length
    ) {
      context.addIssue({
        code: "custom",
        path: ["markets"],
        message: "Market configuration IDs must be unique.",
      });
    }
    const marketCodes = bundle.markets.map((market) => market.marketCode);
    if (new Set(marketCodes).size !== marketCodes.length) {
      context.addIssue({
        code: "custom",
        message: "Each market can only be configured once.",
        path: ["markets"],
      });
    }
  });

export type BundleInput = z.input<typeof bundleInputSchema>;
export type ValidatedBundleInput = z.output<typeof bundleInputSchema>;

export const bundleSchema = bundleInputSchema.safeExtend({
  id: z.string().min(1),
  updatedAt: z.string().datetime(),
}) satisfies z.ZodType<Bundle>;
