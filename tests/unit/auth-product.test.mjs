import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { loginSchema } from "../../src/features/auth/auth-schema.ts";
import { productInputSchema } from "../../src/features/products/product-schema.ts";

describe("login validation", () => {
  test("normalizes the email without changing the password", () => {
    assert.deepEqual(
      loginSchema.parse({
        email: "  USER@Example.COM  ",
        password: "  case Sensitive  ",
      }),
      { email: "user@example.com", password: "  case Sensitive  " },
    );
  });

  test("rejects malformed email and empty password", () => {
    const result = loginSchema.safeParse({
      email: "not-an-email",
      password: "",
    });
    assert.equal(result.success, false);
    assert.deepEqual(
      result.error.issues.map((issue) => issue.path),
      [["email"], ["password"]],
    );
  });
});

describe("product input validation", () => {
  const product = {
    sku: "  abc-123  ",
    name: "  Example product  ",
    description: "  Example description  ",
    productType: "Product",
    familyId: " family-1 ",
    status: "draft",
  };

  test("normalizes product fields and requires a product family", () => {
    assert.deepEqual(productInputSchema.parse(product), {
      sku: "ABC-123",
      name: "Example product",
      description: "Example description",
      productType: "Product",
      familyId: "family-1",
      status: "draft",
    });
    assert.equal(
      productInputSchema.parse({ ...product, familyId: "  family-1 " })
        .familyId,
      "family-1",
    );
    for (const familyId of ["", "  ", null, undefined]) {
      assert.equal(
        productInputSchema.safeParse({ ...product, familyId }).success,
        false,
      );
    }
  });

  test("rejects malformed SKU, unknown status, and non-product types", () => {
    const result = productInputSchema.safeParse({
      ...product,
      sku: "SKU with spaces",
      status: "unknown",
      productType: "Bundle",
    });
    assert.equal(result.success, false);
    assert.deepEqual(
      result.error.issues.map((issue) => issue.path),
      [["sku"], ["productType"], ["status"]],
    );
  });
});
