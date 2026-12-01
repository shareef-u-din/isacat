import axios from "axios";
import { z } from "zod";
import {
  productFamilySchema,
  type ProductFamily,
  type FamilyInput,
} from "@/features/families/family-schema";
import {
  productSchema,
  type Product,
} from "@/features/products/product-schema";

const client = axios.create({
  baseURL: "/api/families",
  timeout: 10_000,
});
const familyListResponseSchema = z.object({
  families: z.array(productFamilySchema),
});
const productResponseSchema = z.object({ product: productSchema });
const familyResponseSchema = z.object({ family: productFamilySchema });
const errorResponseSchema = z.object({ message: z.string() });

export class FamilyRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FamilyRequestError";
  }
}

function rethrowRequestError(error: unknown): never {
  if (axios.isAxiosError(error)) {
    const response = errorResponseSchema.safeParse(error.response?.data);
    throw new FamilyRequestError(
      response.success
        ? response.data.message
        : error.response
          ? "The family service returned an unexpected response."
          : "Unable to reach the family service. Try again.",
    );
  }
  if (error instanceof z.ZodError) {
    throw new FamilyRequestError(
      "The family service returned invalid catalog data.",
    );
  }
  throw error;
}

export const familyServiceClient = {
  async save(input: FamilyInput, id?: string): Promise<ProductFamily> {
    try {
      const response = id
        ? await client.put<unknown>(`/${encodeURIComponent(id)}`, input)
        : await client.post<unknown>("", input);
      return familyResponseSchema.parse(response.data).family;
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
  async list(): Promise<ProductFamily[]> {
    try {
      const response = await client.get<unknown>("");
      return familyListResponseSchema.parse(response.data).families;
    } catch (error) {
      rethrowRequestError(error);
    }
  },

  async assignProduct(familyId: string, productId: string): Promise<Product> {
    try {
      const response = await client.post<unknown>(
        `/${encodeURIComponent(familyId)}/products`,
        { productId },
      );
      return productResponseSchema.parse(response.data).product;
    } catch (error) {
      rethrowRequestError(error);
    }
  },

  async removeProduct(familyId: string, productId: string): Promise<Product> {
    try {
      const response = await client.delete<unknown>(
        `/${encodeURIComponent(familyId)}/products/${encodeURIComponent(productId)}`,
      );
      return productResponseSchema.parse(response.data).product;
    } catch (error) {
      rethrowRequestError(error);
    }
  },
};
