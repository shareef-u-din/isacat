import axios from "axios";
import { z } from "zod";
import {
  productVariantSchema,
  type ProductVariant,
  type VariantInput,
} from "@/features/variants/variant-schema";

const client = axios.create({
  baseURL: "/api/variants",
  timeout: 10_000,
});
const listResponseSchema = z.object({
  variants: z.array(productVariantSchema),
});
const variantResponseSchema = z.object({ variant: productVariantSchema });
const errorResponseSchema = z.object({ message: z.string() });

export class VariantRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VariantRequestError";
  }
}

function rethrowRequestError(error: unknown): never {
  if (axios.isAxiosError(error)) {
    const response = errorResponseSchema.safeParse(error.response?.data);
    throw new VariantRequestError(
      response.success
        ? response.data.message
        : error.response
          ? "The variant service returned an unexpected response."
          : "Unable to reach the variant service. Try again.",
    );
  }
  if (error instanceof z.ZodError) {
    throw new VariantRequestError(
      "The variant service returned invalid variant data.",
    );
  }
  throw error;
}

export const variantServiceClient = {
  async list(): Promise<ProductVariant[]> {
    try {
      const response = await client.get<unknown>("");
      return listResponseSchema.parse(response.data).variants;
    } catch (error) {
      rethrowRequestError(error);
    }
  },

  async create(input: VariantInput): Promise<ProductVariant> {
    try {
      const response = await client.post<unknown>("", input);
      return variantResponseSchema.parse(response.data).variant;
    } catch (error) {
      rethrowRequestError(error);
    }
  },
};
