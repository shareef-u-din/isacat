import axios from "axios";
import { z } from "zod";
import { productSchema } from "@/features/products/product-schema";
import { bundleSchema } from "@/features/bundles/bundle-schema";
import {
  packQuoteSchema,
  type PackConfiguration,
} from "@/features/packs/pack-schema";
import {
  commerceRecordsSchema,
  type CommerceKind,
  type CommerceMutation,
} from "@/features/commerce/commerce-schema";

const client = axios.create({ baseURL: "/api/commerce", timeout: 10_000 });
const snapshotSchema = commerceRecordsSchema.extend({
  products: z.array(productSchema),
  bundles: z.array(bundleSchema),
});
const writeResponseSchema = z.object({ records: commerceRecordsSchema });
const errorSchema = z.object({ message: z.string() });

function rethrow(error: unknown): never {
  if (axios.isAxiosError(error)) {
    const parsed = errorSchema.safeParse(error.response?.data);
    throw new Error(
      parsed.success
        ? parsed.data.message
        : error.response
          ? "The catalog service returned an unexpected response."
          : "Unable to reach the catalog service. Try again.",
    );
  }
  if (error instanceof z.ZodError)
    throw new Error("The catalog service returned invalid data.");
  throw error;
}

export const commerceClient = {
  async quotePack(id: string, configuration: PackConfiguration) {
    try {
      const response = await axios.post<unknown>(
        `/api/packs/${encodeURIComponent(id)}/configuration`,
        configuration,
        { timeout: 10_000 },
      );
      return z.object({ quote: packQuoteSchema }).parse(response.data).quote;
    } catch (error) {
      rethrow(error);
    }
  },
  async list() {
    try {
      return snapshotSchema.parse((await client.get<unknown>("")).data);
    } catch (error) {
      rethrow(error);
    }
  },
  async save(mutation: CommerceMutation, id?: string) {
    try {
      const url = `/${mutation.kind}${id ? `/${encodeURIComponent(id)}` : ""}`;
      const response = id
        ? await client.put<unknown>(url, mutation.input)
        : await client.post<unknown>(url, mutation.input);
      return writeResponseSchema.parse(response.data).records;
    } catch (error) {
      rethrow(error);
    }
  },
  async delete(kind: CommerceKind, id: string) {
    try {
      const response = await client.delete<unknown>(
        `/${kind}/${encodeURIComponent(id)}`,
      );
      return writeResponseSchema.parse(response.data).records;
    } catch (error) {
      rethrow(error);
    }
  },
};
