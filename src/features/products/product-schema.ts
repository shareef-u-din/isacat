import { z } from "zod";
import {
  MARKET_CODES,
  marketCodeSchema,
  type MarketCode,
} from "../markets/market-schema.ts";

export const PRODUCT_STATUSES = ["active", "draft", "archived"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  productType: "Product";
  familyId: string;
  status: ProductStatus;
  facetKeys: string[];
  marketCodes: MarketCode[];
  marketData: Array<{
    marketCode: string;
    sku: string;
    currency: string;
  }>;
  updatedAt: string;
}

export const productSchema = z.object({
  id: z.string().min(1),
  sku: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  productType: z.literal("Product"),
  familyId: z.string().min(1),
  status: z.enum(PRODUCT_STATUSES),
  facetKeys: z.array(z.string().min(1)).default([]),
  marketCodes: z.array(marketCodeSchema).default([...MARKET_CODES]),
  marketData: z.array(
    z.object({
      marketCode: z.string().min(1),
      sku: z.string().min(1),
      currency: z.string().length(3),
    }),
  ),
  updatedAt: z.string().min(1),
}) satisfies z.ZodType<Product>;

export const productInputSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(3, "SKU must contain at least 3 characters.")
    .max(32, "SKU must contain at most 32 characters.")
    .regex(
      /^[a-zA-Z0-9][a-zA-Z0-9-]*$/,
      "Use letters, numbers, and hyphens only.",
    )
    .transform((sku) => sku.toUpperCase()),
  name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters.")
    .max(120, "Name must contain at most 120 characters."),
  description: z
    .string()
    .trim()
    .max(1000, "Description must contain at most 1000 characters."),
  productType: z.literal("Product"),
  familyId: z.string().trim().min(1, "Choose a product family first.").max(64),
  status: z.enum(PRODUCT_STATUSES),
  facetKeys: z
    .array(z.string().min(1))
    .max(50)
    .refine(
      (keys) => new Set(keys).size === keys.length,
      "Facet assignments must be unique.",
    )
    .optional(),
  marketCodes: z
    .array(marketCodeSchema)
    .min(1)
    .max(5)
    .refine(
      (codes) => new Set(codes).size === codes.length,
      "Markets must be unique.",
    )
    .optional(),
});

export type ProductInput = z.input<typeof productInputSchema>;
export type ValidatedProductInput = z.output<typeof productInputSchema>;

export const productStatusFilterSchema = z.enum(["all", ...PRODUCT_STATUSES]);
export type ProductStatusFilter = z.infer<typeof productStatusFilterSchema>;
