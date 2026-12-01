import { z } from "zod";

export interface ProductFamily {
  id: string;
  name: string;
  description: string;
  parentId: string | null;
  sortOrder: number;
}

export const productFamilySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  parentId: z.string().nullable(),
  sortOrder: z.number().int().nonnegative(),
}) satisfies z.ZodType<ProductFamily>;

export const familyAssignmentSchema = z.object({
  productId: z.string().min(1),
});

export const familyInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000),
  parentId: z.string().min(1).nullable(),
  sortOrder: z.number().int().nonnegative(),
});
export type FamilyInput = z.infer<typeof familyInputSchema>;

export function assertValidFamilyHierarchy(families: ProductFamily[]): void {
  const byId = new Map(families.map((family) => [family.id, family]));
  if (byId.size !== families.length)
    throw new Error("Family IDs must be unique.");
  for (const family of families) {
    const visited = new Set([family.id]);
    let parentId = family.parentId;
    while (parentId) {
      if (visited.has(parentId))
        throw new Error("A family cannot be its own ancestor.");
      visited.add(parentId);
      const parent = byId.get(parentId);
      if (!parent) throw new Error("Choose an existing parent family.");
      parentId = parent.parentId;
    }
  }
}
