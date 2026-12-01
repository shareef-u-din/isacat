import axios from "axios";
import { z } from "zod";
import {
  facetDefinitionSchema,
  type FacetDefinition,
} from "@/features/facets/facet-schema";

const client = axios.create({
  baseURL: "/api/facets",
  timeout: 10_000,
});
const facetResponseSchema = z.object({
  facets: z.array(facetDefinitionSchema),
});
const errorResponseSchema = z.object({ message: z.string() });

export class FacetRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FacetRequestError";
  }
}

export const facetServiceClient = {
  async list(): Promise<FacetDefinition[]> {
    try {
      const response = await client.get<unknown>("");
      return facetResponseSchema.parse(response.data).facets;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const response = errorResponseSchema.safeParse(error.response?.data);
        throw new FacetRequestError(
          response.success
            ? response.data.message
            : "Unable to load facet definitions.",
        );
      }
      if (error instanceof z.ZodError) {
        throw new FacetRequestError(
          "The facet service returned invalid definitions.",
        );
      }
      throw error;
    }
  },
};
