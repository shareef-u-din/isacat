import "server-only";

import type {
  Product,
  ValidatedProductInput,
} from "@/features/products/product-schema";
import { familyRepository } from "@/services/repositories/family-repository";
import { productRepository } from "@/services/repositories/product-repository";
import { facetRepository } from "@/services/repositories/facet-repository";
import { variantRepository } from "@/services/repositories/variant-repository";
import { bundleRepository } from "@/services/repositories/bundle-repository";
import { commerceRepository } from "@/services/repositories/commerce-repository";
import {
  CatalogRuleError,
  ensureItemCanBeDeleted,
} from "@/features/commerce/commerce-rules";
import { productFacets } from "@/features/facets/facet-schema";
import { createVariantInputSchema } from "@/features/variants/variant-schema";

export class DuplicateProductSkuError extends Error {
  constructor() {
    super("A product with this SKU already exists.");
    this.name = "DuplicateProductSkuError";
  }
}

export class UnknownProductFamilyError extends Error {
  constructor() {
    super("Select an existing product family.");
    this.name = "UnknownProductFamilyError";
  }
}

async function ensureFamilyExists(familyId: string) {
  if (!(await familyRepository.findById(familyId))) {
    throw new UnknownProductFamilyError();
  }
}

async function ensureSkuIsAvailable(sku: string, exceptId?: string) {
  const products = await productRepository.findAll();
  const duplicate = products.some(
    (product) =>
      product.id !== exceptId &&
      product.sku.toLowerCase() === sku.toLowerCase(),
  );
  if (duplicate) {
    throw new DuplicateProductSkuError();
  }
}

async function ensureFacetsAreValid(
  keys: string[] | undefined,
  productId?: string,
) {
  if (keys === undefined) return;
  const facets = await facetRepository.findAll();
  if (keys.some((key) => !facets.some((facet) => facet.key === key))) {
    throw new CatalogRuleError("Choose existing facet definitions.");
  }
  if (productId) {
    const variants = await variantRepository.findAll();
    const schema = createVariantInputSchema(productFacets(keys, facets));
    if (
      variants.some(
        (variant) =>
          variant.productId === productId && !schema.safeParse(variant).success,
      )
    ) {
      throw new CatalogRuleError(
        "These facet assignments would invalidate existing variants.",
        409,
      );
    }
  }
}

export const productService = {
  list(): Promise<Product[]> {
    return productRepository.findAll();
  },

  getById(id: string): Promise<Product | null> {
    return productRepository.findById(id);
  },

  async create(input: ValidatedProductInput): Promise<Product> {
    await ensureFamilyExists(input.familyId);
    await ensureFacetsAreValid(input.facetKeys);
    await ensureSkuIsAvailable(input.sku);
    return productRepository.create(input);
  },

  async update(
    id: string,
    input: ValidatedProductInput,
  ): Promise<Product | null> {
    const existing = await productRepository.findById(id);
    if (!existing) {
      return null;
    }
    await ensureFamilyExists(input.familyId);
    await ensureFacetsAreValid(input.facetKeys, id);
    await ensureSkuIsAvailable(input.sku, id);
    return productRepository.update(id, input);
  },

  async setFamily(id: string, familyId: string): Promise<Product | null> {
    await ensureFamilyExists(familyId);
    const product = await productRepository.findById(id);
    if (!product) {
      return null;
    }
    return productRepository.update(id, {
      sku: product.sku,
      name: product.name,
      description: product.description,
      productType: product.productType,
      familyId,
      status: product.status,
    });
  },

  async delete(id: string): Promise<boolean> {
    const [bundles, variants] = await Promise.all([
      bundleRepository.findAll(),
      variantRepository.findAll(),
    ]);
    if (
      bundles.some((bundle) =>
        bundle.items.some((item) => item.productId === id),
      ) ||
      variants.some((variant) => variant.productId === id)
    ) {
      throw new CatalogRuleError(
        "Remove this product's bundle and variant references before deleting it.",
        409,
      );
    }
    ensureItemCanBeDeleted(commerceRepository.findAll(), {
      kind: "product",
      id,
    });
    return productRepository.delete(id);
  },
};
