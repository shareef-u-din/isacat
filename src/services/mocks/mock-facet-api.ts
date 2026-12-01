import "server-only";

import facets from "@/mock-data/facets.json";

const MOCK_DELAY_MS = 200;

export const mockFacetApi = {
  async list(): Promise<unknown> {
    await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
    return facets;
  },
};
