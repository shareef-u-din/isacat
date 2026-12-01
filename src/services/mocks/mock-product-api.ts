import "server-only";

import { randomUUID } from "node:crypto";
import productFixtures from "@/mock-data/products.json";
import type {
  Product,
  ValidatedProductInput,
} from "@/features/products/product-schema";
import { MARKET_CODES } from "@/features/markets/market-schema";

const MOCK_DELAY_MS = 250;
const records = new Map<string, unknown>(
  productFixtures.map((product) => [product.id, product]),
);

async function simulateNetworkDelay() {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
}

export const mockProductApi = {
  async list(): Promise<unknown[]> {
    await simulateNetworkDelay();
    return structuredClone([...records.values()]);
  },

  async findById(id: string): Promise<unknown | null> {
    await simulateNetworkDelay();
    const product = records.get(id);
    return product === undefined ? null : structuredClone(product);
  },

  async create(input: ValidatedProductInput): Promise<unknown> {
    await simulateNetworkDelay();
    const now = new Date().toISOString();
    const product: Product = {
      ...input,
      facetKeys: input.facetKeys ?? [],
      marketCodes: input.marketCodes ?? [...MARKET_CODES],
      id: randomUUID(),
      marketData: [],
      updatedAt: now,
    };
    records.set(product.id, product);
    return structuredClone(product);
  },

  async update(
    id: string,
    input: ValidatedProductInput,
  ): Promise<unknown | null> {
    await simulateNetworkDelay();
    const existing = records.get(id);
    if (existing === undefined) {
      return null;
    }

    const currentProduct = existing as Product;
    const product: Product = {
      ...currentProduct,
      ...input,
      id,
      marketData: currentProduct.marketData,
      updatedAt: new Date().toISOString(),
    };
    records.set(id, product);
    return structuredClone(product);
  },

  async delete(id: string): Promise<boolean> {
    await simulateNetworkDelay();
    return records.delete(id);
  },
};
