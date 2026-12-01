import "server-only";

import type {
  CommerceKind,
  CommerceMutation,
  CommerceRecords,
} from "@/features/commerce/commerce-schema";
import {
  CatalogRuleError,
  ensureItemCanBeDeleted,
  ensurePriceDoesNotOverlap,
  ensureTargetExists,
  ensurePromotionDoesNotOverlap,
} from "@/features/commerce/commerce-rules";
import { commerceRepository } from "@/services/repositories/commerce-repository";
import { productRepository } from "@/services/repositories/product-repository";
import { bundleRepository } from "@/services/repositories/bundle-repository";

function ensureRecordExists(
  records: CommerceRecords,
  kind: CommerceKind,
  id: string,
) {
  const collection =
    kind === "pack"
      ? records.packs
      : kind === "price-card"
        ? records.priceCards
        : kind === "promotion"
          ? records.promotions
          : records.unavailability;
  if (!collection.some((record) => record.id === id)) {
    throw new CatalogRuleError("Catalog configuration not found.", 404);
  }
}

export const commerceService = {
  async snapshot() {
    const [products, bundles] = await Promise.all([
      productRepository.findAll(),
      bundleRepository.findAll(),
    ]);
    return { products, bundles, ...commerceRepository.findAll() };
  },

  async save(mutation: CommerceMutation, id?: string) {
    const references = await this.snapshot();
    const snapshot = { ...references, ...commerceRepository.findAll() };
    if (id) ensureRecordExists(snapshot, mutation.kind, id);
    if (mutation.kind === "pack") {
      if (
        snapshot.packs.some(
          (pack) =>
            pack.id !== id &&
            pack.sku.toUpperCase() === mutation.input.sku.toUpperCase(),
        )
      ) {
        throw new CatalogRuleError("A pack with this SKU already exists.", 409);
      }
      for (const item of mutation.input.groups.flatMap(
        (group) => group.items,
      )) {
        ensureTargetExists(snapshot, { kind: "product", id: item.productId });
      }
    } else {
      ensureTargetExists(snapshot, mutation.input.target);
      if (mutation.kind === "price-card") {
        ensurePriceDoesNotOverlap(mutation.input, snapshot.priceCards, id);
      } else if (mutation.kind === "promotion") {
        ensurePromotionDoesNotOverlap(mutation.input, snapshot.promotions, id);
      }
    }
    // Validation and the mock write are synchronous after the last awaited read.
    return commerceRepository.save(mutation, id);
  },

  delete(kind: CommerceKind, id: string) {
    const records = commerceRepository.findAll();
    ensureRecordExists(records, kind, id);
    if (kind === "pack") ensureItemCanBeDeleted(records, { kind: "pack", id });
    return commerceRepository.delete(kind, id);
  },
};
