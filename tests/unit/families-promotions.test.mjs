import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertValidFamilyHierarchy,
  familyInputSchema,
} from "../../src/features/families/family-schema.ts";
import { promotionInputSchema } from "../../src/features/commerce/commerce-schema.ts";
import {
  discountedAmount,
  effectivePromotion,
  ensurePromotionDoesNotOverlap,
  ensureItemCanBeDeleted,
} from "../../src/features/commerce/commerce-rules.ts";

test("family hierarchy permits nested families but rejects duplicate IDs, missing parents, and cycles", () => {
  const root = {
    id: "root",
    name: "Root",
    description: "",
    parentId: null,
    sortOrder: 0,
  };
  const child = { ...root, id: "child", parentId: "root" };
  assert.doesNotThrow(() => assertValidFamilyHierarchy([child, root]));
  for (const families of [
    [root, root],
    [{ ...child, parentId: "missing" }],
    [{ ...root, parentId: "root" }],
    [{ ...root, parentId: "child" }, child],
  ]) {
    assert.throws(() => assertValidFamilyHierarchy(families));
  }
  assert.equal(
    familyInputSchema.safeParse({ ...root, name: "  " }).success,
    false,
  );
});
function promotion(changes = {}) {
  return {
    id: "promo1",
    target: { kind: "product", id: "p1" },
    name: "Demo sale",
    marketCode: "US",
    currency: "USD",
    enabled: true,
    discountType: "percentage",
    discountValue: 10,
    validFrom: "2026-01-01",
    validTo: "2026-01-31",
    ...changes,
  };
}
test("promotions validate market currency, product target, calendar dates, and discount precision", () => {
  assert.equal(promotionInputSchema.safeParse(promotion()).success, true);
  assert.equal(
    promotionInputSchema.safeParse(
      promotion({ discountType: "fixed", discountValue: 200 }),
    ).success,
    true,
  );
  for (const changes of [
    { discountValue: 0 },
    { discountValue: 101 },
    { discountValue: 2.5 },
    { discountType: "fixed", discountValue: -1 },
    { currency: "CAD" },
    { marketCode: "EU" },
    { target: { kind: "pack", id: "p1" } },
    { validFrom: "2026-02-30" },
    { validTo: "2025-01-01" },
  ])
    assert.equal(
      promotionInputSchema.safeParse(promotion(changes)).success,
      false,
    );
});
test("enabled promotion periods cannot overlap even at endpoints, but disabled ones do not stack", () => {
  const existing = promotion();
  assert.throws(
    () =>
      ensurePromotionDoesNotOverlap(
        promotion({ validFrom: "2026-01-31", validTo: null }),
        [existing],
      ),
    /overlap/,
  );
  assert.doesNotThrow(() =>
    ensurePromotionDoesNotOverlap(
      promotion({ validFrom: "2026-02-01", validTo: null }),
      [existing],
    ),
  );
  assert.doesNotThrow(() =>
    ensurePromotionDoesNotOverlap(existing, [existing], "promo1"),
  );
  assert.doesNotThrow(() =>
    ensurePromotionDoesNotOverlap(promotion({ enabled: false }), [existing]),
  );
  assert.doesNotThrow(() =>
    ensurePromotionDoesNotOverlap(existing, [promotion({ enabled: false })]),
  );
  assert.doesNotThrow(() =>
    ensurePromotionDoesNotOverlap(promotion({ marketCode: "CA" }), [existing]),
  );
  assert.doesNotThrow(() =>
    ensurePromotionDoesNotOverlap(
      promotion({ target: { kind: "product", id: "p2" } }),
      [existing],
    ),
  );
});
test("effective product promotions use inclusive dates, never stack, and leave composition prices alone", () => {
  const promo = promotion();
  for (const date of ["2026-01-01", "2026-01-31"])
    assert.equal(effectivePromotion([promo], promo.target, "US", date), promo);
  assert.equal(
    effectivePromotion([promo], promo.target, "US", "2026-02-01"),
    null,
  );
  assert.equal(
    effectivePromotion([promo], promo.target, "CA", "2026-01-15"),
    null,
  );
  assert.equal(
    effectivePromotion([promo], { kind: "pack", id: "p1" }, "US", "2026-01-15"),
    null,
  );
  assert.equal(
    effectivePromotion(
      [promotion({ enabled: false })],
      promo.target,
      "US",
      "2026-01-15",
    ),
    null,
  );
  assert.throws(
    () =>
      effectivePromotion(
        [promo, promotion({ id: "promo2" })],
        promo.target,
        "US",
        "2026-01-15",
      ),
    /Conflicting/,
  );
});
test("discounts round percentage discounts to cents and never produce negative retail/member prices", () => {
  assert.equal(discountedAmount(4999, promotion()), 4499);
  assert.equal(discountedAmount(3999, promotion()), 3599);
  assert.equal(discountedAmount(5, promotion()), 4);
  assert.equal(discountedAmount(4999, promotion({ discountValue: 100 })), 0);
  assert.equal(
    discountedAmount(
      200,
      promotion({ discountType: "fixed", discountValue: 500 }),
    ),
    0,
  );
  assert.equal(discountedAmount(0, promotion()), 0);
  assert.equal(discountedAmount(4999, null), 4999);
  assert.throws(
    () =>
      ensureItemCanBeDeleted(
        {
          priceCards: [],
          unavailability: [],
          packs: [],
          promotions: [promotion()],
        },
        promotion().target,
      ),
    /before deleting/,
  );
});
