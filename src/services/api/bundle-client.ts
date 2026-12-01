import axios from "axios";
import { z } from "zod";
import {
  bundleInputSchema,
  bundleSchema,
  type Bundle,
  type BundleInput,
} from "@/features/bundles/bundle-schema";

const client = axios.create({
  baseURL: "/api/bundles",
  timeout: 10_000,
});
const listResponseSchema = z.object({ bundles: z.array(bundleSchema) });
const bundleResponseSchema = z.object({ bundle: bundleSchema });
const errorResponseSchema = z.object({ message: z.string() });

export class BundleRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BundleRequestError";
  }
}

function rethrowRequestError(error: unknown): never {
  if (axios.isAxiosError(error)) {
    const response = errorResponseSchema.safeParse(error.response?.data);
    throw new BundleRequestError(
      response.success
        ? response.data.message
        : error.response
          ? "The bundle service returned an unexpected response."
          : "Unable to reach the bundle service. Try again.",
    );
  }
  if (error instanceof z.ZodError) {
    throw new BundleRequestError(
      "The bundle service returned invalid bundle data.",
    );
  }
  throw error;
}

function toApiInput(input: BundleInput) {
  return bundleInputSchema.parse(input);
}

export const bundleServiceClient = {
  async list(): Promise<Bundle[]> {
    try {
      const response = await client.get<unknown>("");
      return listResponseSchema.parse(response.data).bundles;
    } catch (error) {
      rethrowRequestError(error);
    }
  },

  async create(input: BundleInput): Promise<Bundle> {
    try {
      const response = await client.post<unknown>("", toApiInput(input));
      return bundleResponseSchema.parse(response.data).bundle;
    } catch (error) {
      rethrowRequestError(error);
    }
  },

  async update(id: string, input: BundleInput): Promise<Bundle> {
    try {
      const response = await client.put<unknown>(
        `/${encodeURIComponent(id)}`,
        toApiInput(input),
      );
      return bundleResponseSchema.parse(response.data).bundle;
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
