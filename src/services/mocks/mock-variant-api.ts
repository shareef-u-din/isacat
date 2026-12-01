import "server-only";

import { randomUUID } from "node:crypto";
import variantFixtures from "@/mock-data/variants.json";
import type {
  ProductVariant,
  ValidatedVariantInput,
} from "@/features/variants/variant-schema";

const MOCK_DELAY_MS = 250;
const records = new Map<string, unknown>(
  variantFixtures.map((variant) => [variant.id, variant]),
);

async function simulateNetworkDelay() {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
}

export const mockVariantApi = {
  async list(): Promise<unknown[]> {
    await simulateNetworkDelay();
    return structuredClone([...records.values()]);
  },

  async create(input: ValidatedVariantInput): Promise<unknown> {
    await simulateNetworkDelay();
    const variant: ProductVariant = {
      ...input,
      id: randomUUID(),
      updatedAt: new Date().toISOString(),
    };
    records.set(variant.id, variant);
    return structuredClone(variant);
  },
};
