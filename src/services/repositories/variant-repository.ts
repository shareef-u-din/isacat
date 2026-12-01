import "server-only";

import {
  productVariantSchema,
  type ProductVariant,
  type ValidatedVariantInput,
} from "@/features/variants/variant-schema";
import { mockVariantApi } from "@/services/mocks/mock-variant-api";

export const variantRepository = {
  async findAll(): Promise<ProductVariant[]> {
    return productVariantSchema.array().parse(await mockVariantApi.list());
  },

  async create(input: ValidatedVariantInput): Promise<ProductVariant> {
    return productVariantSchema.parse(await mockVariantApi.create(input));
  },
};
