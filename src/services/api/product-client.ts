import axios from "axios";
import { z } from "zod";
import {
  productInputSchema,
  productSchema,
  type Product,
  type ProductInput,
} from "@/features/products/product-schema";

const client = axios.create({
  baseURL: "/api/products",
  timeout: 10_000,
});

const productsResponseSchema = z.object({
  products: z.array(productSchema),
});
const productResponseSchema = z.object({ product: productSchema });
const errorResponseSchema = z.object({ message: z.string() });

export class ProductRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProductRequestError";
  }
}

function rethrowRequestError(error: unknown): never {
  if (axios.isAxiosError(error)) {
    const response = errorResponseSchema.safeParse(error.response?.data);
    throw new ProductRequestError(
      response.success
        ? response.data.message
        : error.response
          ? "The product service returned an unexpected response."
          : "Unable to reach the product service. Try again.",
    );
  }
  if (error instanceof z.ZodError) {
    throw new ProductRequestError(
      "The product service returned invalid product data.",
    );
  }
  throw error;
}

function toApiInput(input: ProductInput) {
  return productInputSchema.parse(input);
}

export const productServiceClient = {
  async list(): Promise<Product[]> {
    try {
      const response = await client.get<unknown>("");
      return productsResponseSchema.parse(response.data).products;
    } catch (error) {
      rethrowRequestError(error);
    }
  },

  async getById(id: string): Promise<Product> {
    try {
      const response = await client.get<unknown>(`/${encodeURIComponent(id)}`);
      return productResponseSchema.parse(response.data).product;
    } catch (error) {
      rethrowRequestError(error);
    }
  },

  async create(input: ProductInput): Promise<Product> {
    try {
      const response = await client.post<unknown>("", toApiInput(input));
      return productResponseSchema.parse(response.data).product;
    } catch (error) {
      rethrowRequestError(error);
    }
  },

  async update(id: string, input: ProductInput): Promise<Product> {
    try {
      const response = await client.put<unknown>(
        `/${encodeURIComponent(id)}`,
        toApiInput(input),
      );
      return productResponseSchema.parse(response.data).product;
    } catch (error) {
      rethrowRequestError(error);
    }
  },

  async delete(id: string): Promise<void> {
    try {
      await client.delete(`/${encodeURIComponent(id)}`);
    } catch (error) {
      rethrowRequestError(error);
    }
  },
};
