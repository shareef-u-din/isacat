import "server-only";

import {
  bundleSchema,
  type Bundle,
  type ValidatedBundleInput,
} from "@/features/bundles/bundle-schema";
import { mockBundleApi } from "@/services/mocks/mock-bundle-api";

export const bundleRepository = {
  async findAll(): Promise<Bundle[]> {
    return bundleSchema.array().parse(await mockBundleApi.list());
  },

  async findById(id: string): Promise<Bundle | null> {
    const bundle = await mockBundleApi.findById(id);
    return bundle === null ? null : bundleSchema.parse(bundle);
  },

  async create(input: ValidatedBundleInput): Promise<Bundle> {
    return bundleSchema.parse(await mockBundleApi.create(input));
  },

  async update(
    id: string,
    input: ValidatedBundleInput,
  ): Promise<Bundle | null> {
    const bundle = await mockBundleApi.update(id, input);
    return bundle === null ? null : bundleSchema.parse(bundle);
  },

  delete(id: string): Promise<boolean> {
    return mockBundleApi.delete(id);
  },
};
