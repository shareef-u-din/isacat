import "server-only";

import { z } from "zod";
import { productFacets } from "@/features/facets/facet-schema";
import { createVariantInputSchema } from "@/features/variants/variant-schema";
import type {
  ProductVariant,
  ValidatedVariantInput,
} from "@/features/variants/variant-schema";
import { variantAttributesSchema } from "@/features/variants/variant-schema";
import { facetService } from "@/services/facet-service";
import { productService } from "@/services/product-service";
import { variantRepository } from "@/services/repositories/variant-repository";

export class InvalidVariantInputError extends Error {
  constructor() {
    super("Check the variant fields and try again.");
    this.name = "InvalidVariantInputError";
  }
}

export class UnknownVariantProductError extends Error {
  constructor() {
    super("Choose an existing product.");
    this.name = "UnknownVariantProductError";
  }
}

export class DuplicateVariantSkuError extends Error {
  constructor() {
    super("A variant with this SKU already exists.");
    this.name = "DuplicateVariantSkuError";
  }
}

export const variantService = {
  async list(): Promise<ProductVariant[]> {
    const [facets, variants, products] = await Promise.all([
      facetService.list(),
      variantRepository.findAll(),
      productService.list(),
    ]);

    for (const variant of variants) {
      const product = products.find(
        (record) => record.id === variant.productId,
      );
      if (!product)
        throw new Error(`Variant ${variant.id} references a missing product.`);
      const result = createVariantInputSchema(
        productFacets(product.facetKeys, facets),
      ).safeParse({
        productId: variant.productId,
        sku: variant.sku,
        status: variant.status,
        attributes: variant.attributes,
      });
      if (!result.success) {
        throw new Error(`Variant fixture ${variant.id} is invalid.`);
      }
    }
    return variants;
  },

  async create(input: unknown): Promise<ProductVariant> {
    const reference = z
      .object({ productId: z.string().min(1) })
      .safeParse(input);
    if (!reference.success) throw new InvalidVariantInputError();
    const product = await productService.getById(reference.data.productId);
    if (!product) throw new UnknownVariantProductError();
    const facets = await facetService.list();
    const parsed = createVariantInputSchema(
      productFacets(product.facetKeys, facets),
    ).safeParse(input);
    if (!parsed.success) {
      throw new InvalidVariantInputError();
    }

    const existing = await variantRepository.findAll();
    if (
      existing.some(
        (variant) =>
          variant.sku.toLowerCase() === parsed.data.sku.toLowerCase(),
      )
    ) {
      throw new DuplicateVariantSkuError();
    }

    const attributes = Object.fromEntries(
      Object.entries(parsed.data.attributes).filter(
        ([, value]) =>
          value !== undefined &&
          value !== null &&
          value !== "" &&
          !(typeof value === "number" && Number.isNaN(value)),
      ),
    );
    const validatedInput: ValidatedVariantInput = {
      ...parsed.data,
      attributes: variantAttributesSchema.parse(attributes),
    };
    return variantRepository.create(validatedInput);
  },
};
