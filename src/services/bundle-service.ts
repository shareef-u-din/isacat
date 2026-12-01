import "server-only";

import type {
  Bundle,
  ValidatedBundleInput,
} from "@/features/bundles/bundle-schema";
import { bundleRepository } from "@/services/repositories/bundle-repository";
import { productRepository } from "@/services/repositories/product-repository";
import { commerceRepository } from "@/services/repositories/commerce-repository";
import { ensureItemCanBeDeleted } from "@/features/commerce/commerce-rules";

export class DuplicateBundleSkuError extends Error {
  constructor() {
    super("A bundle with this SKU already exists.");
    this.name = "DuplicateBundleSkuError";
  }
}

export class UnknownBundleProductsError extends Error {
  constructor() {
    super("Every bundle item must reference an existing product.");
    this.name = "UnknownBundleProductsError";
  }
}

async function ensureProductsExist(input: ValidatedBundleInput) {
  const requestedIds = new Set(input.items.map((item) => item.productId));
  const products = await productRepository.findAll();
  const existingIds = new Set(products.map((product) => product.id));
  if ([...requestedIds].some((id) => !existingIds.has(id))) {
    throw new UnknownBundleProductsError();
  }
}

async function ensureSkuIsAvailable(sku: string, exceptId?: string) {
  const bundles = await bundleRepository.findAll();
  if (
    bundles.some(
      (bundle) =>
        bundle.id !== exceptId &&
        bundle.sku.toLowerCase() === sku.toLowerCase(),
    )
  ) {
    throw new DuplicateBundleSkuError();
  }
}

export const bundleService = {
  list(): Promise<Bundle[]> {
    return bundleRepository.findAll();
  },

  getById(id: string): Promise<Bundle | null> {
    return bundleRepository.findById(id);
  },

  async create(input: ValidatedBundleInput): Promise<Bundle> {
    await ensureProductsExist(input);
    await ensureSkuIsAvailable(input.sku);
    return bundleRepository.create(input);
  },

  async update(
    id: string,
    input: ValidatedBundleInput,
  ): Promise<Bundle | null> {
    if (!(await bundleRepository.findById(id))) {
      return null;
    }
    await ensureProductsExist(input);
    await ensureSkuIsAvailable(input.sku, id);
    return bundleRepository.update(id, input);
  },

  delete(id: string): Promise<boolean> {
    ensureItemCanBeDeleted(commerceRepository.findAll(), {
      kind: "bundle",
      id,
    });
    return bundleRepository.delete(id);
  },
};
