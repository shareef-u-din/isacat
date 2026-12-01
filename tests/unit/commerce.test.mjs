import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  packInputSchema,
  priceCardInputSchema,
  priceCardSchema,
  unavailabilityInputSchema,
} from "../../src/features/commerce/commerce-schema.ts";
import {
  availabilityFor,
  CatalogRuleError,
  effectivePrice,
  ensureItemCanBeDeleted,
  ensurePriceDoesNotOverlap,
  ensureTargetExists,
  parseMoneyToMinor,
  periodContains,
  periodsOverlap,
} from "../../src/features/commerce/commerce-rules.ts";

const updatedAt = "2026-01-01T00:00:00.000Z";
const productTarget = { kind: "product", id: "p1" };
function price(overrides = {}) {
  return {
    id: "price1",
    updatedAt,
    target: productTarget,
    marketCode: "US",
    currency: "USD",
    retailMinor: 1299,
    memberMinor: 999,
    validFrom: "2026-01-01",
    validTo: "2026-01-31",
    ...overrides,
  };
}
function snapshot() {
  return {
    products: ["p1", "p2"].map((id) => ({
      id,
      sku: id.toUpperCase(),
      name: id,
      status: "active",
      marketCodes: ["US", "CA", "DE", "FR", "NL"],
    })),
    packs: [
      {
        id: "pack1",
        sku: "PACK-1",
        name: "Pack",
        status: "active",
        marketCodes: ["US", "CA", "DE", "FR", "NL"],
        groups: [
          {
            id: "g1",
            name: "Choose one",
            minSelection: 1,
            maxSelection: 2,
            allocationPercent: 100,
            items: [
              { id: "i1", productId: "p1", quantity: 2 },
              { id: "i2", productId: "p2", quantity: 1 },
            ],
          },
        ],
      },
    ],
    bundles: [
      {
        id: "bundle1",
        name: "Bundle",
        status: "active",
        markets: [{ marketCode: "US", enabled: true }],
        items: [
          { productId: "p1", quantity: 1 },
          { productId: "p2", quantity: 1 },
        ],
      },
    ],
    priceCards: [price()],
    promotions: [],
    unavailability: [
      {
        id: "period1",
        target: productTarget,
        marketCode: "US",
        validFrom: "2026-01-10",
        validTo: "2026-01-20",
        reason: "Label update",
      },
    ],
  };
}

describe("market pricing rules", () => {
  test("requires the correct currency for US, CA, and European markets", () => {
    for (const [marketCode, currency] of [
      ["US", "USD"],
      ["CA", "CAD"],
      ["DE", "EUR"],
      ["FR", "EUR"],
      ["NL", "EUR"],
    ]) {
      assert.equal(
        priceCardInputSchema.safeParse(price({ marketCode, currency })).success,
        true,
      );
      assert.equal(
        priceCardInputSchema.safeParse(
          price({
            marketCode,
            currency: currency === "EUR" ? "USD" : "EUR",
          }),
        ).success,
        false,
      );
    }
    assert.equal(
      priceCardInputSchema.safeParse(price({ marketCode: "EU" })).success,
      false,
    );
  });

  test("enforces minor-unit prices, member discount, and date ordering", () => {
    for (const changes of [
      { retailMinor: 12.99 },
      { memberMinor: -1 },
      { memberMinor: 1300 },
      { validTo: "2025-12-31" },
      { validFrom: "2026-02-30" },
    ]) {
      assert.equal(
        priceCardInputSchema.safeParse(price(changes)).success,
        false,
        JSON.stringify(changes),
      );
    }
    assert.equal(
      priceCardInputSchema.safeParse(price({ memberMinor: 0 })).success,
      true,
    );
    assert.equal(
      priceCardSchema.safeParse(price({ memberMinor: 1300 })).success,
      false,
    );
  });

  test("converts decimal strings exactly without rounding extra digits", () => {
    for (const [input, expected] of [
      ["0", 0],
      ["0.29", 29],
      ["12.3", 1230],
      [" 99.99 ", 9999],
      ["1000000.00", 100000000],
    ]) {
      assert.equal(parseMoneyToMinor(input), expected);
    }
    for (const input of [
      "",
      "-1",
      "1.001",
      "1e2",
      "NaN",
      "1,000",
      "1000000.01",
    ]) {
      assert.throws(() => parseMoneyToMinor(input), CatalogRuleError, input);
    }
  });

  test("treats start and end dates as inclusive and supports no end date", () => {
    assert.equal(periodContains(price(), "2025-12-31"), false);
    assert.equal(periodContains(price(), "2026-01-01"), true);
    assert.equal(periodContains(price(), "2026-01-31"), true);
    assert.equal(periodContains(price(), "2026-02-01"), false);
    assert.equal(periodContains(price({ validTo: null }), "2099-12-31"), true);
  });

  test("rejects overlapping prices including shared endpoints and open periods", () => {
    assert.equal(
      periodsOverlap(
        price(),
        price({ validFrom: "2026-01-31", validTo: null }),
      ),
      true,
    );
    assert.equal(
      periodsOverlap(
        price(),
        price({ validFrom: "2026-02-01", validTo: null }),
      ),
      false,
    );
    assert.throws(
      () => ensurePriceDoesNotOverlap(price({ id: "new" }), [price()]),
      /overlap/,
    );
    assert.throws(
      () =>
        ensurePriceDoesNotOverlap(
          price({ validFrom: "2026-12-01", validTo: null }),
          [price({ validTo: null })],
        ),
      /overlap/,
    );
    assert.doesNotThrow(() =>
      ensurePriceDoesNotOverlap(price(), [price()], "price1"),
    );
    assert.doesNotThrow(() =>
      ensurePriceDoesNotOverlap(price({ marketCode: "CA" }), [price()]),
    );
    assert.doesNotThrow(() =>
      ensurePriceDoesNotOverlap(price({ target: { kind: "pack", id: "p1" } }), [
        price(),
      ]),
    );
  });

  test("selects only the effective item/market price and represents missing prices as null", () => {
    assert.equal(
      effectivePrice([price()], productTarget, "US", "2026-01-15")?.retailMinor,
      1299,
    );
    assert.equal(
      effectivePrice([price()], productTarget, "CA", "2026-01-15"),
      null,
    );
    assert.equal(
      effectivePrice([price()], productTarget, "US", "2026-02-01"),
      null,
    );
    assert.equal(
      effectivePrice([price()], { kind: "pack", id: "p1" }, "US", "2026-01-15"),
      null,
    );
    assert.throws(
      () =>
        effectivePrice(
          [price(), price({ id: "conflict" })],
          productTarget,
          "US",
          "2026-01-15",
        ),
      /Conflicting/,
    );
  });
});

describe("packs and market availability", () => {
  test("validates configurable pack groups, quantities, percentages, and markets", () => {
    const pack = snapshot().packs[0];
    assert.equal(
      packInputSchema.parse({ ...pack, sku: " pack-test " }).sku,
      "PACK-TEST",
    );
    for (const changes of [
      { groups: [] },
      { marketCodes: [] },
      { marketCodes: ["US", "US"] },
      ...[0, 1.5, 1001].map((quantity) => ({
        groups: [
          {
            ...pack.groups[0],
            items: [{ id: "i1", productId: "p1", quantity }],
          },
        ],
      })),
      {
        groups: [
          {
            ...pack.groups[0],
            items: [...pack.groups[0].items, pack.groups[0].items[0]],
          },
        ],
      },
      { groups: [{ ...pack.groups[0], allocationPercent: 99 }] },
      { groups: [{ ...pack.groups[0], allocationPercent: 99.5 }] },
      { groups: [{ ...pack.groups[0], minSelection: 0 }] },
      { groups: [{ ...pack.groups[0], maxSelection: 3 }] },
    ]) {
      assert.equal(
        packInputSchema.safeParse({ ...pack, ...changes }).success,
        false,
      );
    }
  });

  test("requires a real calendar period and nonblank unavailability reason", () => {
    const period = snapshot().unavailability[0];
    assert.equal(unavailabilityInputSchema.safeParse(period).success, true);
    for (const changes of [
      { reason: "  " },
      { validTo: "2026-01-09" },
      { validFrom: "2026-02-29" },
      { marketCode: "EU" },
    ]) {
      assert.equal(
        unavailabilityInputSchema.safeParse({ ...period, ...changes }).success,
        false,
      );
    }
  });

  test("limits explicit unavailability to its target, market, and dates", () => {
    const data = snapshot();
    assert.equal(
      availabilityFor(data, productTarget, "US", "2026-01-10").available,
      false,
    );
    assert.deepEqual(
      availabilityFor(data, productTarget, "US", "2026-01-20").reasons,
      ["Label update"],
    );
    assert.equal(
      availabilityFor(data, productTarget, "US", "2026-01-21").available,
      true,
    );
    assert.equal(
      availabilityFor(data, productTarget, "CA", "2026-01-15").available,
      true,
    );
    assert.equal(
      availabilityFor(data, { kind: "product", id: "p2" }, "US", "2026-01-15")
        .available,
      true,
    );
  });

  test("blocks draft/archived products and disabled markets", () => {
    const data = snapshot();
    data.unavailability = [];
    for (const status of ["draft", "archived"]) {
      data.products[0].status = status;
      assert.equal(
        availabilityFor(data, productTarget, "US", "2026-01-01").available,
        false,
      );
    }
    data.products[0].status = "active";
    data.products[0].marketCodes = ["US"];
    assert.equal(
      availabilityFor(data, productTarget, "CA", "2026-01-01").available,
      false,
    );
  });

  test("makes fixed bundles unavailable if any component is unavailable or missing", () => {
    const data = snapshot();
    const target = { kind: "bundle", id: "bundle1" };
    data.bundles[0].markets.push({ marketCode: "CA", enabled: true });
    assert.equal(
      availabilityFor(data, target, "US", "2026-01-15").available,
      false,
    );
    assert.equal(
      availabilityFor(data, target, "CA", "2026-01-15").available,
      true,
    );
    data.products = data.products.filter((product) => product.id !== "p1");
    assert.equal(
      availabilityFor(data, target, "CA", "2026-01-15").available,
      false,
    );
  });

  test("evaluates pack group minimums, not the availability of every option", () => {
    const data = snapshot();
    const target = { kind: "pack", id: "pack1" };
    assert.equal(
      availabilityFor(data, target, "US", "2026-01-15").available,
      true,
    );
    data.packs[0].groups[0].minSelection = 2;
    const result = availabilityFor(data, target, "US", "2026-01-15");
    assert.equal(result.available, false);
    assert.match(result.reasons[0], /needs 2.*only 1/);
    data.packs[0].groups[0].minSelection = 0;
    data.products.forEach((product) => {
      product.status = "draft";
    });
    assert.equal(
      availabilityFor(data, target, "US", "2026-01-15").available,
      true,
    );
  });

  test("honors bundle market switches and explicit pack/bundle periods", () => {
    const data = snapshot();
    const target = { kind: "bundle", id: "bundle1" };
    assert.equal(
      availabilityFor(data, target, "DE", "2026-01-01").available,
      false,
    );
    data.bundles[0].markets[0].enabled = false;
    assert.equal(
      availabilityFor(data, target, "US", "2026-01-01").available,
      false,
    );
    data.bundles[0].markets[0].enabled = true;
    for (const kind of ["pack", "bundle"]) {
      const current = { kind, id: `${kind}1` };
      data.unavailability = [
        { ...data.unavailability[0], target: current, validTo: null },
      ];
      assert.equal(
        availabilityFor(data, current, "US", "2026-02-01").available,
        false,
      );
    }
  });

  test("rejects missing references and deletion of commercially referenced items", () => {
    const data = snapshot();
    assert.throws(
      () => ensureTargetExists(data, { kind: "product", id: "missing" }),
      /existing/,
    );
    assert.doesNotThrow(() => ensureTargetExists(data, productTarget));
    assert.throws(
      () => ensureItemCanBeDeleted(data, productTarget),
      /before deleting/,
    );
    data.priceCards = [];
    data.unavailability = [];
    assert.throws(
      () => ensureItemCanBeDeleted(data, productTarget),
      /before deleting/,
    );
    data.packs = [];
    assert.doesNotThrow(() => ensureItemCanBeDeleted(data, productTarget));
  });
});
