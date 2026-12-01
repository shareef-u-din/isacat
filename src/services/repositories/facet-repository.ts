import "server-only";

import {
  facetDefinitionSchema,
  type FacetDefinition,
} from "@/features/facets/facet-schema";
import { mockFacetApi } from "@/services/mocks/mock-facet-api";

export const facetRepository = {
  async findAll(): Promise<FacetDefinition[]> {
    return facetDefinitionSchema.array().parse(await mockFacetApi.list());
  },
};
