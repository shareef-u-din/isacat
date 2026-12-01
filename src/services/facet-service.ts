import "server-only";

import type { FacetDefinition } from "@/features/facets/facet-schema";
import { facetRepository } from "@/services/repositories/facet-repository";

export const facetService = {
  async list(): Promise<FacetDefinition[]> {
    const facets = await facetRepository.findAll();
    const keys = new Set(facets.map((facet) => facet.key));
    if (keys.size !== facets.length) {
      throw new Error("Facet definitions contain duplicate keys.");
    }

    return facets;
  },
};
