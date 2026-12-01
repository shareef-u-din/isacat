import {
  availabilityFor,
  CatalogRuleError,
  effectivePrice,
  type CatalogSnapshot,
} from "../commerce/commerce-rules.ts";
import type { PackConfiguration, PackQuote } from "./pack-schema.ts";

export function apportionMinor(total: number, weights: number[]): number[] {
  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    weights.some((weight) => !Number.isSafeInteger(weight) || weight < 0)
  ) {
    throw new CatalogRuleError(
      "Allocation requires non-negative integer amounts and weights.",
    );
  }
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  if (weightTotal === 0) {
    if (total === 0) return weights.map(() => 0);
    throw new CatalogRuleError(
      "A positive amount requires positive allocation weights.",
    );
  }
  const shares = weights.map((weight, index) => {
    const numerator = total * weight;
    if (!Number.isSafeInteger(numerator))
      throw new CatalogRuleError("Allocation exceeds supported precision.");
    return {
      index,
      amount: Math.floor(numerator / weightTotal),
      remainder: numerator % weightTotal,
    };
  });
  const remaining =
    total - shares.reduce((sum, share) => sum + share.amount, 0);
  const priority = [...shares].sort(
    (a, b) => b.remainder - a.remainder || a.index - b.index,
  );
  for (let index = 0; index < remaining; index++) priority[index].amount++;
  return shares.map((share) => share.amount);
}

function lineAmount(totalMinor: number, quantity: number) {
  return {
    totalMinor,
    unitBaseMinor: Math.floor(totalMinor / quantity),
    unitsWithExtraCent: totalMinor % quantity,
  };
}

export function createPackQuote(
  snapshot: CatalogSnapshot,
  packId: string,
  configuration: PackConfiguration,
): PackQuote {
  const pack = snapshot.packs.find((record) => record.id === packId);
  if (!pack) throw new CatalogRuleError("Pack not found.", 404);
  const availability = availabilityFor(
    snapshot,
    { kind: "pack", id: packId },
    configuration.marketCode,
    configuration.date,
  );
  if (!availability.available)
    throw new CatalogRuleError(availability.reasons.join(" "));
  if (
    configuration.selections.length !== pack.groups.length ||
    new Set(configuration.selections.map((selection) => selection.groupId))
      .size !== pack.groups.length
  ) {
    throw new CatalogRuleError(
      "Supply exactly one selection for every pack group.",
    );
  }
  const selectedGroups = pack.groups.map((group) => {
    const selection = configuration.selections.find(
      (entry) => entry.groupId === group.id,
    );
    if (
      !selection ||
      new Set(selection.itemIds).size !== selection.itemIds.length ||
      selection.itemIds.length < group.minSelection ||
      selection.itemIds.length > group.maxSelection
    ) {
      throw new CatalogRuleError(
        `Choose ${group.minSelection}–${group.maxSelection} distinct options for ${group.name}.`,
      );
    }
    if (
      selection.itemIds.some(
        (id) => !group.items.some((option) => option.id === id),
      )
    ) {
      throw new CatalogRuleError(`Unknown option in ${group.name}.`);
    }
    return group.items
      .filter((item) => selection.itemIds.includes(item.id))
      .map((item) => {
        const result = availabilityFor(
          snapshot,
          { kind: "product", id: item.productId },
          configuration.marketCode,
          configuration.date,
        );
        if (!result.available)
          throw new CatalogRuleError(result.reasons.join(" "));
        return item;
      });
  });
  const price = effectivePrice(
    snapshot.priceCards,
    { kind: "pack", id: packId },
    configuration.marketCode,
    configuration.date,
  );
  if (!price)
    throw new CatalogRuleError(
      "The pack has no effective price card in this market.",
    );
  const weights = pack.groups.map((group) => group.allocationPercent);
  const retailGroups = apportionMinor(price.retailMinor, weights);
  const memberGroups = apportionMinor(price.memberMinor, weights);
  const lines = selectedGroups.flatMap((items, index) => {
    const retail = apportionMinor(
      retailGroups[index],
      items.map((item) => item.quantity),
    );
    const member = apportionMinor(
      memberGroups[index],
      items.map((item) => item.quantity),
    );
    return items.map((item, position) => ({
      groupId: pack.groups[index].id,
      productId: item.productId,
      quantity: item.quantity,
      retail: lineAmount(retail[position], item.quantity),
      member: lineAmount(member[position], item.quantity),
    }));
  });
  return {
    packId,
    marketCode: configuration.marketCode,
    currency: price.currency,
    retailMinor: price.retailMinor,
    memberMinor: price.memberMinor,
    lines,
  };
}
