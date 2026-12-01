import { z } from "zod";

const facetCommonSchema = z.object({
  key: z.string().regex(/^[a-z][a-zA-Z0-9]*$/),
  label: z.string().min(1),
  required: z.boolean(),
});

export const facetDefinitionSchema = z.discriminatedUnion("type", [
  facetCommonSchema.extend({
    type: z.literal("text"),
    maxLength: z.number().int().positive(),
  }),
  facetCommonSchema.extend({
    type: z.literal("number"),
    min: z.number().optional(),
    max: z.number().optional(),
  }),
  facetCommonSchema.extend({
    type: z.literal("boolean"),
  }),
  facetCommonSchema.extend({
    type: z.literal("select"),
    options: z.array(z.string().min(1)).min(1),
  }),
]);

export type FacetDefinition = z.infer<typeof facetDefinitionSchema>;

export function productFacets(
  keys: string[],
  definitions: FacetDefinition[],
): FacetDefinition[] {
  const unknown = keys.filter(
    (key) => !definitions.some((facet) => facet.key === key),
  );
  if (unknown.length > 0) {
    throw new Error(`Unknown facet assignments: ${unknown.join(", ")}.`);
  }
  return definitions.filter((facet) => keys.includes(facet.key));
}
