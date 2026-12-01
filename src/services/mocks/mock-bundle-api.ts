import "server-only";

import { randomUUID } from "node:crypto";
import bundleFixtures from "@/mock-data/bundles.json";
import {
  bundleSchema,
  type Bundle,
  type ValidatedBundleInput,
} from "@/features/bundles/bundle-schema";

const MOCK_DELAY_MS = 250;
const records = new Map<string, unknown>(
  bundleFixtures.map((bundle) => [bundle.id, bundle]),
);

async function simulateNetworkDelay() {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
}

export const mockBundleApi = {
  async list(): Promise<unknown[]> {
    await simulateNetworkDelay();
    return structuredClone([...records.values()]);
  },

  async findById(id: string): Promise<unknown | null> {
    await simulateNetworkDelay();
    const bundle = records.get(id);
    return bundle === undefined ? null : structuredClone(bundle);
  },

  async create(input: ValidatedBundleInput): Promise<unknown> {
    await simulateNetworkDelay();
    const bundle: Bundle = {
      ...input,
      id: randomUUID(),
      updatedAt: new Date().toISOString(),
    };
    records.set(bundle.id, bundle);
    return structuredClone(bundle);
  },

  async update(
    id: string,
    input: ValidatedBundleInput,
  ): Promise<unknown | null> {
    await simulateNetworkDelay();
    const existing = records.get(id);
    if (existing === undefined) {
      return null;
    }

    const currentBundle = bundleSchema.parse(existing);
    const bundle: Bundle = {
      ...currentBundle,
      ...input,
      id,
      updatedAt: new Date().toISOString(),
    };
    records.set(id, bundle);
    return structuredClone(bundle);
  },

  async delete(id: string): Promise<boolean> {
    await simulateNetworkDelay();
    return records.delete(id);
  },
};
