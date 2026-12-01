import { z } from "zod";
import { marketCodeSchema, marketCurrency } from "../markets/market-schema.ts";
import { packInputSchema, packSchema } from "../packs/pack-schema.ts";
export {
  packInputSchema,
  packSchema,
  type Pack,
  type PackInput,
} from "../packs/pack-schema.ts";

export const catalogTargetSchema = z.object({
  kind: z.enum(["product", "pack", "bundle"]),
  id: z.string().min(1),
});
export type CatalogTarget = z.infer<typeof catalogTargetSchema>;

const periodShape = {
  validFrom: z.iso.date(),
  validTo: z.iso.date().nullable(),
};
const marketPeriodShape = {
  target: catalogTargetSchema,
  marketCode: marketCodeSchema,
  ...periodShape,
};

export const priceCardInputSchema = z
  .object({
    ...marketPeriodShape,
    currency: z.enum(["USD", "CAD", "EUR"]),
    retailMinor: z.number().int().min(0).max(100_000_000),
    memberMinor: z.number().int().min(0).max(100_000_000),
  })
  .superRefine((price, context) => {
    if (price.validTo !== null && price.validTo < price.validFrom) {
      context.addIssue({
        code: "custom",
        path: ["validTo"],
        message: "End date cannot precede start date.",
      });
    }
    if (price.currency !== marketCurrency(price.marketCode)) {
      context.addIssue({
        code: "custom",
        path: ["currency"],
        message: "Currency must match the market.",
      });
    }
    if (price.memberMinor > price.retailMinor) {
      context.addIssue({
        code: "custom",
        path: ["memberMinor"],
        message: "Member price cannot exceed retail price.",
      });
    }
  });
export const priceCardSchema = priceCardInputSchema.safeExtend({
  id: z.string().min(1),
  updatedAt: z.iso.datetime(),
});
export type PriceCardInput = z.input<typeof priceCardInputSchema>;
export type PriceCard = z.output<typeof priceCardSchema>;

export const unavailabilityInputSchema = z
  .object({
    ...marketPeriodShape,
    reason: z.string().trim().min(3).max(300),
  })
  .refine(
    (period) => period.validTo === null || period.validTo >= period.validFrom,
    { path: ["validTo"], message: "End date cannot precede start date." },
  );
export const unavailabilitySchema = unavailabilityInputSchema.safeExtend({
  id: z.string().min(1),
  updatedAt: z.iso.datetime(),
});
export type UnavailabilityInput = z.input<typeof unavailabilityInputSchema>;
export type Unavailability = z.output<typeof unavailabilitySchema>;

export const promotionInputSchema = z
  .object({
    ...marketPeriodShape,
    target: z.object({ kind: z.literal("product"), id: z.string().min(1) }),
    name: z.string().trim().min(2).max(100),
    enabled: z.boolean(),
    discountType: z.enum(["percentage", "fixed"]),
    discountValue: z.number().int().positive().max(100_000_000),
    currency: z.enum(["USD", "CAD", "EUR"]),
  })
  .superRefine((promotion, context) => {
    if (promotion.validTo !== null && promotion.validTo < promotion.validFrom) {
      context.addIssue({
        code: "custom",
        path: ["validTo"],
        message: "End date cannot precede start date.",
      });
    }
    if (
      promotion.discountType === "percentage" &&
      promotion.discountValue > 100
    ) {
      context.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "Percentage discounts must be from 1 through 100.",
      });
    }
    if (promotion.currency !== marketCurrency(promotion.marketCode)) {
      context.addIssue({
        code: "custom",
        path: ["currency"],
        message: "Currency must match the market.",
      });
    }
  });
export const promotionSchema = promotionInputSchema.safeExtend({
  id: z.string().min(1),
  updatedAt: z.iso.datetime(),
});
export type Promotion = z.output<typeof promotionSchema>;
export type PromotionInput = z.input<typeof promotionInputSchema>;

export const commerceMutationSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("pack"), input: packInputSchema }),
  z.object({ kind: z.literal("price-card"), input: priceCardInputSchema }),
  z.object({
    kind: z.literal("unavailability"),
    input: unavailabilityInputSchema,
  }),
  z.object({ kind: z.literal("promotion"), input: promotionInputSchema }),
]);
export const commerceKindSchema = z.enum([
  "pack",
  "price-card",
  "unavailability",
  "promotion",
]);
export type CommerceMutation = z.output<typeof commerceMutationSchema>;
export type CommerceKind = z.infer<typeof commerceKindSchema>;

export const commerceRecordsSchema = z.object({
  packs: z.array(packSchema),
  priceCards: z.array(priceCardSchema),
  unavailability: z.array(unavailabilitySchema),
  promotions: z.array(promotionSchema),
});
export type CommerceRecords = z.infer<typeof commerceRecordsSchema>;
