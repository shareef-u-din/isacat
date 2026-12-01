import assert from "node:assert/strict";
import { test } from "node:test";
import { productFacets } from "../../src/features/facets/facet-schema.ts";
import { createVariantInputSchema } from "../../src/features/variants/variant-schema.ts";
import { productInputSchema } from "../../src/features/products/product-schema.ts";

const definitions = [
  { key: "size", label: "Size", type: "text", required: true, maxLength: 10 },
  { key: "plantBased", label: "Plant based", type: "boolean", required: false },
];

test("only facets assigned to a product control its variant fields", () => {
  const facets = productFacets(["plantBased"], definitions);
  assert.deepEqual(
    facets.map((facet) => facet.key),
    ["plantBased"],
  );
  const schema = createVariantInputSchema(facets);
  const variant = {
    productId: "p1",
    sku: "VAR-1",
    status: "draft",
    attributes: { plantBased: false },
  };
  assert.equal(schema.safeParse(variant).success, true);
  assert.equal(
    schema.safeParse({
      ...variant,
      attributes: { plantBased: false, size: "500g" },
    }).success,
    false,
  );
  assert.equal(
    createVariantInputSchema(productFacets([], definitions)).safeParse({
      ...variant,
      attributes: {},
    }).success,
    true,
  );
  assert.throws(() => productFacets(["unknown"], definitions), /Unknown facet/);
});

test("product input rejects duplicate facet assignments and unsupported/duplicate markets", () => {
  const product = {
    sku: "PROD-1",
    name: "Example",
    description: "",
    productType: "Product",
    familyId: "family-1",
    status: "active",
  };
  for (const changes of [
    { facetKeys: ["size", "size"] },
    { marketCodes: ["EU"] },
    { marketCodes: ["US", "US"] },
    { marketCodes: [] },
  ]) {
    assert.equal(
      productInputSchema.safeParse({ ...product, ...changes }).success,
      false,
    );
  }
  assert.equal(
    productInputSchema.safeParse({
      ...product,
      facetKeys: ["size"],
      marketCodes: ["US", "DE"],
    }).success,
    true,
  );
});
