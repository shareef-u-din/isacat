import "server-only";

import { randomUUID } from "node:crypto";
import familyFixtures from "@/mock-data/families.json";
import {
  productFamilySchema,
  type ProductFamily,
  type FamilyInput,
} from "@/features/families/family-schema";

const records = new Map(
  familyFixtures.map((family) => [
    family.id,
    productFamilySchema.parse(family),
  ]),
);

export const familyRepository = {
  async findAll(): Promise<ProductFamily[]> {
    return productFamilySchema
      .array()
      .parse(structuredClone([...records.values()]));
  },

  async findById(id: string): Promise<ProductFamily | null> {
    const families = await this.findAll();
    return families.find((family) => family.id === id) ?? null;
  },
  save(input: FamilyInput, id: string = randomUUID()): ProductFamily {
    const family = productFamilySchema.parse({ ...input, id });
    records.set(id, family);
    return structuredClone(family);
  },
  delete(id: string): boolean {
    return records.delete(id);
  },
};
