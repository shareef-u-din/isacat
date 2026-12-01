import "server-only";

import {
  productSchema,
  type Product,
  type ValidatedProductInput,
} from "@/features/products/product-schema";
import { mockProductApi } from "@/services/mocks/mock-product-api";

export const productRepository = {
  async findAll(): Promise<Product[]> {
    return productSchema.array().parse(await mockProductApi.list());
  },

  async findById(id: string): Promise<Product | null> {
    const product = await mockProductApi.findById(id);
    return product === null ? null : productSchema.parse(product);
  },

  async create(input: ValidatedProductInput): Promise<Product> {
    return productSchema.parse(await mockProductApi.create(input));
  },

  async update(
    id: string,
    input: ValidatedProductInput,
  ): Promise<Product | null> {
    const product = await mockProductApi.update(id, input);
    return product === null ? null : productSchema.parse(product);
  },

  delete(id: string): Promise<boolean> {
    return mockProductApi.delete(id);
  },
};
