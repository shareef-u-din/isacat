import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bundleInputSchema,
  bundleSchema,
} from "../../src/features/bundles/bundle-schema.ts";

function input() {
  return {
    sku: " bundle-1 ",
    name: " Example bundle ",
    description: "",
    status: "draft",
    items: [
      { id: "i1", productId: "p1", quantity: 1 },
      { id: "i2", productId: "p2", quantity: 1000 },
    ],
    markets: [
      {
        id: "m1",
        marketCode: " us ",
        sku: " bundle-us ",
        currency: " usd ",
        enabled: true,
      },
    ],
  };
}
test("fixed bundles normalize market values and contain fixed product quantities, not groups", () => {
  const parsed = bundleInputSchema.parse(input());
  assert.equal(parsed.sku, "BUNDLE-1");
  assert.equal(parsed.name, "Example bundle");
  assert.equal(parsed.items[1].quantity, 1000);
  assert.deepEqual(parsed.markets[0], {
    id: "m1",
    marketCode: "US",
    sku: "BUNDLE-US",
    currency: "USD",
    enabled: true,
  });
  const { items, ...legacy } = input();
  assert.equal(
    bundleInputSchema.safeParse({ ...legacy, groups: [{ items }] }).success,
    false,
  );
});
test("fixed bundles reject duplicate product/item references and invalid quantities", () => {
  for (const changes of [
    { items: [] },
    { items: [...input().items, { id: "i3", productId: "p1", quantity: 1 }] },
    { items: [...input().items, { id: "i1", productId: "p3", quantity: 1 }] },
    ...[0, 1.5, 1001].map((quantity) => ({
      items: [{ id: "i1", productId: "p1", quantity }],
    })),
  ])
    assert.equal(
      bundleInputSchema.safeParse({ ...input(), ...changes }).success,
      false,
    );
});
test("fixed bundles enforce supported currencies and unique market definitions, including saved records", () => {
  const base = input();
  assert.equal(
    bundleInputSchema.safeParse({
      ...base,
      markets: [{ ...base.markets[0], marketCode: "DE", currency: "EUR" }],
    }).success,
    true,
  );
  for (const markets of [
    [{ ...base.markets[0], marketCode: "DE", currency: "USD" }],
    [{ ...base.markets[0], marketCode: "EU", currency: "EUR" }],
    [base.markets[0], { ...base.markets[0], id: "m2", marketCode: "US" }],
    [
      base.markets[0],
      { ...base.markets[0], marketCode: "CA", currency: "CAD" },
    ],
  ]) {
    assert.equal(
      bundleInputSchema.safeParse({ ...base, markets }).success,
      false,
    );
    assert.equal(
      bundleSchema.safeParse({
        ...base,
        markets,
        id: "b1",
        updatedAt: "2026-01-01T00:00:00.000Z",
      }).success,
      false,
    );
  }
});
