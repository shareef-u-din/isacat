import { z } from "zod";
import { marketCodeSchema } from "../markets/market-schema.ts";

const itemSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(1000),
});
const groupSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1).max(80),
    minSelection: z.number().int().min(0).max(100),
    maxSelection: z.number().int().min(1).max(100),
    allocationPercent: z.number().int().min(0).max(100),
    items: z.array(itemSchema).min(1).max(100),
  })
  .superRefine((group, context) => {
    if (
      group.minSelection > group.maxSelection ||
      group.maxSelection > group.items.length
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxSelection"],
        message: "Selection limits must fit the number of product options.",
      });
    }
    if (group.allocationPercent > 0 && group.minSelection === 0) {
      context.addIssue({
        code: "custom",
        path: ["minSelection"],
        message:
          "A group with an allocated price share must require at least one product.",
      });
    }
    if (
      new Set(group.items.map((item) => item.productId)).size !==
        group.items.length ||
      new Set(group.items.map((item) => item.id)).size !== group.items.length
    ) {
      context.addIssue({
        code: "custom",
        path: ["items"],
        message: "Product options and item IDs must be unique within a group.",
      });
    }
  });

export const packInputSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(3)
      .max(32)
      .regex(/^[a-zA-Z0-9][a-zA-Z0-9-]*$/, "Use letters, numbers, and hyphens.")
      .transform((sku) => sku.toUpperCase()),
    name: z.string().trim().min(2).max(120),
    status: z.enum(["active", "draft"]),
    marketCodes: z
      .array(marketCodeSchema)
      .min(1)
      .max(5)
      .refine(
        (codes) => new Set(codes).size === codes.length,
        "Markets must be unique.",
      ),
    groups: z.array(groupSchema).min(1).max(30),
  })
  .superRefine((pack, context) => {
    if (
      pack.groups.reduce((sum, group) => sum + group.allocationPercent, 0) !==
      100
    ) {
      context.addIssue({
        code: "custom",
        path: ["groups"],
        message: "Group allocation percentages must total 100%.",
      });
    }
    if (
      new Set(pack.groups.map((group) => group.id)).size !== pack.groups.length
    ) {
      context.addIssue({
        code: "custom",
        path: ["groups"],
        message: "Group IDs must be unique.",
      });
    }
  });
export const packSchema = packInputSchema.safeExtend({
  id: z.string().min(1),
  updatedAt: z.iso.datetime(),
});
export type PackInput = z.input<typeof packInputSchema>;
export type Pack = z.output<typeof packSchema>;
export type PackGroup = PackInput["groups"][number];

export const packConfigurationSchema = z.object({
  marketCode: marketCodeSchema,
  date: z.iso.date(),
  selections: z
    .array(
      z.object({
        groupId: z.string().min(1),
        itemIds: z.array(z.string().min(1)).max(100),
      }),
    )
    .max(30),
});
export type PackConfiguration = z.infer<typeof packConfigurationSchema>;

const lineAmountSchema = z.object({
  totalMinor: z.number().int().nonnegative(),
  unitBaseMinor: z.number().int().nonnegative(),
  unitsWithExtraCent: z.number().int().nonnegative(),
});
export const packQuoteSchema = z.object({
  packId: z.string(),
  marketCode: marketCodeSchema,
  currency: z.string(),
  retailMinor: z.number().int().nonnegative(),
  memberMinor: z.number().int().nonnegative(),
  lines: z.array(
    z.object({
      groupId: z.string(),
      productId: z.string(),
      quantity: z.number().int().positive(),
      retail: lineAmountSchema,
      member: lineAmountSchema,
    }),
  ),
});
export type PackQuote = z.infer<typeof packQuoteSchema>;
