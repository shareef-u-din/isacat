import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createVariantInputSchema } from "../../src/features/variants/variant-schema.ts";

const facets = [
  {
    key: "flavor",
    label: "Flavor",
    type: "select",
    required: true,
    options: ["Berry", "Citrus"],
  },
  { key: "size", label: "Size", type: "text", required: true, maxLength: 4 },
  {
    key: "servings",
    label: "Servings",
    type: "number",
    required: true,
    min: 1,
    max: 60,
  },
  { key: "plantBased", label: "Plant based", type: "boolean", required: false },
];
const schema = createVariantInputSchema(facets);

function variantInput(attributes = {}) {
  return {
    productId: "product-1",
    sku: " variant-1 ",
    status: "draft",
    attributes: { flavor: "Berry", size: "250g", servings: 1, ...attributes },
  };
}

function assertAttributeIssue(attributes, key, message) {
  const result = schema.safeParse(variantInput(attributes));
  assert.equal(result.success, false);
  assert.ok(
    result.error.issues.some(
      (issue) =>
        issue.path.join(".") === `attributes.${key}` &&
        issue.message === message,
    ),
    JSON.stringify(result.error.issues),
  );
}

describe("schema-driven variant validation", () => {
  test("normalizes SKU and accepts optional false and number range boundaries", () => {
    const parsed = schema.parse(
      variantInput({ plantBased: false, servings: 60 }),
    );
    assert.equal(parsed.sku, "VARIANT-1");
    assert.equal(parsed.attributes.plantBased, false);
    assert.equal(schema.safeParse(variantInput()).success, true);
  });

  test("rejects missing required facets and unknown facet keys", () => {
    assertAttributeIssue({ flavor: "" }, "flavor", "Flavor is required.");
    assertAttributeIssue(
      { servings: NaN },
      "servings",
      "Servings is required.",
    );
    assertAttributeIssue(
      { unexpected: "value" },
      "unexpected",
      "Unknown facet value.",
    );
  });

  test("validates text length and type", () => {
    assertAttributeIssue(
      { size: "large" },
      "size",
      "Size must be 4 characters or fewer.",
    );
    assertAttributeIssue({ size: 12 }, "size", "Size must be text.");
  });

  test("rejects non-finite, incorrectly typed, and out-of-range numbers", () => {
    for (const value of ["1", Infinity]) {
      assertAttributeIssue(
        { servings: value },
        "servings",
        "Servings must be a number.",
      );
    }
    for (const value of [0, 61]) {
      assertAttributeIssue(
        { servings: value },
        "servings",
        "Servings is outside the allowed range.",
      );
    }
  });

  test("validates select options and boolean types", () => {
    assertAttributeIssue(
      { flavor: "Vanilla" },
      "flavor",
      "Choose a valid flavor.",
    );
    assertAttributeIssue(
      { plantBased: "false" },
      "plantBased",
      "Plant based must be true or false.",
    );
  });
});
