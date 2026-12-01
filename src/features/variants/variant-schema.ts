import { z } from "zod";
import type { FacetDefinition } from "@/features/facets/facet-schema";

export const VARIANT_STATUSES = ["active", "draft"] as const;
export type VariantStatus = (typeof VARIANT_STATUSES)[number];
export type VariantAttributeValue = string | number | boolean;

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  status: VariantStatus;
  attributes: Record<string, VariantAttributeValue>;
  updatedAt: string;
}

export interface VariantInput {
  productId: string;
  sku: string;
  status: VariantStatus;
  attributes: Record<string, unknown>;
}

export interface ValidatedVariantInput extends Omit<
  VariantInput,
  "attributes"
> {
  attributes: Record<string, VariantAttributeValue>;
}

export const variantAttributesSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean()]),
);

export const productVariantSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  sku: z.string().min(1),
  status: z.enum(VARIANT_STATUSES),
  attributes: variantAttributesSchema,
  updatedAt: z.string().min(1),
}) satisfies z.ZodType<ProductVariant>;

export function createVariantInputSchema(
  facets: FacetDefinition[],
): z.ZodType<VariantInput, VariantInput> {
  return z
    .object({
      productId: z.string().min(1, "Choose a product."),
      sku: z
        .string()
        .trim()
        .min(3, "Variant SKU must contain at least 3 characters.")
        .max(32, "Variant SKU must contain at most 32 characters.")
        .regex(
          /^[a-zA-Z0-9][a-zA-Z0-9-]*$/,
          "Use letters, numbers, and hyphens only.",
        )
        .transform((sku) => sku.toUpperCase()),
      status: z.enum(VARIANT_STATUSES),
      attributes: z.record(z.string(), z.unknown()),
    })
    .superRefine((input, context) => {
      const definitions = new Map(facets.map((facet) => [facet.key, facet]));

      for (const key of Object.keys(input.attributes)) {
        if (!definitions.has(key)) {
          context.addIssue({
            code: "custom",
            message: "Unknown facet value.",
            path: ["attributes", key],
          });
        }
      }

      for (const facet of facets) {
        const value = input.attributes[facet.key];
        const empty =
          value === undefined ||
          value === null ||
          value === "" ||
          (facet.type === "number" &&
            typeof value === "number" &&
            Number.isNaN(value));

        if (empty) {
          if (facet.required) {
            context.addIssue({
              code: "custom",
              message: `${facet.label} is required.`,
              path: ["attributes", facet.key],
            });
          }
          continue;
        }

        if (facet.type === "text") {
          if (typeof value !== "string") {
            context.addIssue({
              code: "custom",
              message: `${facet.label} must be text.`,
              path: ["attributes", facet.key],
            });
          } else if (value.length > facet.maxLength) {
            context.addIssue({
              code: "custom",
              message: `${facet.label} must be ${facet.maxLength} characters or fewer.`,
              path: ["attributes", facet.key],
            });
          }
        } else if (facet.type === "number") {
          if (typeof value !== "number" || !Number.isFinite(value)) {
            context.addIssue({
              code: "custom",
              message: `${facet.label} must be a number.`,
              path: ["attributes", facet.key],
            });
          } else if (
            (facet.min !== undefined && value < facet.min) ||
            (facet.max !== undefined && value > facet.max)
          ) {
            context.addIssue({
              code: "custom",
              message: `${facet.label} is outside the allowed range.`,
              path: ["attributes", facet.key],
            });
          }
        } else if (facet.type === "boolean" && typeof value !== "boolean") {
          context.addIssue({
            code: "custom",
            message: `${facet.label} must be true or false.`,
            path: ["attributes", facet.key],
          });
        } else if (
          facet.type === "select" &&
          (typeof value !== "string" || !facet.options.includes(value))
        ) {
          context.addIssue({
            code: "custom",
            message: `Choose a valid ${facet.label.toLowerCase()}.`,
            path: ["attributes", facet.key],
          });
        }
      }
    });
}
