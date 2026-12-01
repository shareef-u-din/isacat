import assert from "node:assert/strict";
import { test } from "node:test";
import {
  apportionMinor,
  createPackQuote,
} from "../../src/features/packs/pack-pricing.ts";
import {
  packInputSchema,
  packQuoteSchema,
} from "../../src/features/packs/pack-schema.ts";

function snapshot() {
  return {
    products: ["p1", "p2", "p3"].map((id) => ({
      id,
      name: id,
      status: "active",
      marketCodes: ["US"],
    })),
    bundles: [],
    promotions: [],
    unavailability: [],
    packs: [
      {
        id: "pack1",
        sku: "PACK-1",
        name: "Pack",
        status: "active",
        marketCodes: ["US"],
        groups: [
          {
            id: "g1",
            name: "Main",
            minSelection: 1,
            maxSelection: 2,
            allocationPercent: 70,
            items: [
              { id: "i1", productId: "p1", quantity: 2 },
              { id: "i2", productId: "p2", quantity: 1 },
            ],
          },
          {
            id: "g2",
            name: "Extra",
            minSelection: 1,
            maxSelection: 1,
            allocationPercent: 30,
            items: [{ id: "i3", productId: "p3", quantity: 3 }],
          },
        ],
      },
    ],
    priceCards: [
      {
        id: "price1",
        target: { kind: "pack", id: "pack1" },
        marketCode: "US",
        currency: "USD",
        retailMinor: 101,
        memberMinor: 99,
        validFrom: "2026-01-01",
        validTo: null,
      },
    ],
  };
}
const configuration = {
  marketCode: "US",
  date: "2026-01-15",
  selections: [
    { groupId: "g1", itemIds: ["i1", "i2"] },
    { groupId: "g2", itemIds: ["i3"] },
  ],
};

test("largest-remainder allocation preserves cents and uses stable ties", () => {
  assert.deepEqual(apportionMinor(101, [70, 30]), [71, 30]);
  assert.deepEqual(apportionMinor(2, [1, 1, 1]), [1, 1, 0]);
  assert.deepEqual(apportionMinor(0, []), []);
  for (let total = 0; total < 200; total++) {
    for (const weights of [
      [70, 30],
      [33, 33, 34],
      [2, 1, 3],
      [0, 100],
    ]) {
      const amounts = apportionMinor(total, weights);
      assert.equal(
        amounts.reduce((sum, amount) => sum + amount, 0),
        total,
      );
      amounts.forEach((amount) =>
        assert.equal(Number.isInteger(amount) && amount >= 0, true),
      );
    }
  }
  for (const [total, weights] of [
    [1, []],
    [1, [0]],
    [-1, [1]],
    [1.5, [1]],
    [1, [-1]],
    [1, [0.5]],
  ]) {
    assert.throws(() => apportionMinor(total, weights));
  }
});
test("pack quote distributes saved retail/member totals by group and selected quantity exactly", () => {
  const quote = packQuoteSchema.parse(
    createPackQuote(snapshot(), "pack1", configuration),
  );
  assert.deepEqual(
    quote.lines.map((line) => line.retail.totalMinor),
    [47, 24, 30],
  );
  assert.deepEqual(
    quote.lines.map((line) => line.member.totalMinor),
    [46, 23, 30],
  );
  for (const tier of ["retail", "member"]) {
    assert.equal(
      quote.lines.reduce((sum, line) => sum + line[tier].totalMinor, 0),
      quote[`${tier}Minor`],
    );
    quote.lines.forEach((line) =>
      assert.equal(
        line[tier].unitBaseMinor * line.quantity +
          line[tier].unitsWithExtraCent,
        line[tier].totalMinor,
      ),
    );
  }
  const singleChoice = createPackQuote(snapshot(), "pack1", {
    ...configuration,
    selections: [
      { groupId: "g1", itemIds: ["i2"] },
      configuration.selections[1],
    ],
  });
  assert.equal(singleChoice.lines[0].retail.totalMinor, 71);
  assert.deepEqual(
    createPackQuote(snapshot(), "pack1", {
      ...configuration,
      selections: [
        { groupId: "g1", itemIds: ["i2", "i1"] },
        configuration.selections[1],
      ],
    }),
    quote,
  );
});
test("pack quotes reject missing, duplicate, foreign, or out-of-range group selections", () => {
  const second = configuration.selections[1];
  for (const selections of [
    [],
    [second],
    [second, second],
    [...configuration.selections, second],
    [{ groupId: "unknown", itemIds: ["i1"] }, second],
    [{ groupId: "g1", itemIds: [] }, second],
    [{ groupId: "g1", itemIds: ["i1", "i1"] }, second],
    [{ groupId: "g1", itemIds: ["i3"] }, second],
    [configuration.selections[0], { groupId: "g2", itemIds: ["i3", "i1"] }],
  ])
    assert.throws(() =>
      createPackQuote(snapshot(), "pack1", { ...configuration, selections }),
    );
});
test("quotes require effective pricing, enabled markets, active packs, and available selected products", () => {
  assert.throws(
    () => createPackQuote(snapshot(), "missing", configuration),
    /not found/,
  );
  for (const mutate of [
    (data) => {
      data.priceCards = [];
    },
    (data) => {
      data.priceCards[0].validFrom = "2026-02-01";
    },
    (data) => {
      data.packs[0].status = "draft";
    },
    (data) => {
      data.packs[0].marketCodes = ["CA"];
    },
    (data) => {
      data.products[0].status = "draft";
    },
    (data) => {
      data.unavailability = [
        {
          target: { kind: "pack", id: "pack1" },
          marketCode: "US",
          validFrom: "2026-01-01",
          validTo: null,
          reason: "Stopped",
        },
      ];
    },
  ]) {
    const data = snapshot();
    mutate(data);
    assert.throws(() => createPackQuote(data, "pack1", configuration));
  }
  const data = snapshot();
  data.products[0].status = "draft";
  assert.doesNotThrow(() =>
    createPackQuote(data, "pack1", {
      ...configuration,
      selections: [
        { groupId: "g1", itemIds: ["i2"] },
        configuration.selections[1],
      ],
    }),
  );
});
test("zero-share optional groups can be skipped without losing allocated cents", () => {
  const data = snapshot();
  data.packs[0].groups[0].allocationPercent = 100;
  data.packs[0].groups[1].allocationPercent = 0;
  data.packs[0].groups[1].minSelection = 0;
  assert.equal(packInputSchema.safeParse(data.packs[0]).success, true);
  const quote = createPackQuote(data, "pack1", {
    ...configuration,
    selections: [configuration.selections[0], { groupId: "g2", itemIds: [] }],
  });
  assert.equal(
    quote.lines.reduce((sum, line) => sum + line.retail.totalMinor, 0),
    101,
  );
});
