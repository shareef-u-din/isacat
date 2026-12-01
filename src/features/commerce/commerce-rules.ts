import type { Bundle } from "@/features/bundles/bundle-schema";
import type { Product } from "@/features/products/product-schema";
import type { MarketCode } from "@/features/markets/market-schema";
import type {
  CatalogTarget,
  CommerceRecords,
  PriceCard,
  PriceCardInput,
  Promotion,
  PromotionInput,
} from "@/features/commerce/commerce-schema";

export class CatalogRuleError extends Error {
  readonly status: number;
  constructor(message: string, status = 422) {
    super(message);
    this.name = "CatalogRuleError";
    this.status = status;
  }
}

interface DatePeriod {
  validFrom: string;
  validTo: string | null;
}

export interface CatalogSnapshot extends CommerceRecords {
  products: Product[];
  bundles: Bundle[];
}

export function sameTarget(a: CatalogTarget, b: CatalogTarget): boolean {
  return a.kind === b.kind && a.id === b.id;
}

export function periodContains(period: DatePeriod, date: string): boolean {
  return (
    period.validFrom <= date &&
    (period.validTo === null || date <= period.validTo)
  );
}

export function periodsOverlap(a: DatePeriod, b: DatePeriod): boolean {
  return (
    (a.validTo === null || b.validFrom <= a.validTo) &&
    (b.validTo === null || a.validFrom <= b.validTo)
  );
}

export function ensurePriceDoesNotOverlap(
  price: PriceCardInput,
  prices: PriceCard[],
  exceptId?: string,
): void {
  if (
    prices.some(
      (existing) =>
        existing.id !== exceptId &&
        sameTarget(existing.target, price.target) &&
        existing.marketCode === price.marketCode &&
        periodsOverlap(existing, price),
    )
  ) {
    throw new CatalogRuleError(
      "Price-card dates overlap for this item and market.",
      409,
    );
  }
}

export function effectivePrice(
  prices: PriceCard[],
  target: CatalogTarget,
  marketCode: MarketCode,
  date: string,
): PriceCard | null {
  const matches = prices.filter(
    (price) =>
      sameTarget(price.target, target) &&
      price.marketCode === marketCode &&
      periodContains(price, date),
  );
  if (matches.length > 1) {
    throw new CatalogRuleError("Conflicting effective price cards.", 409);
  }
  return matches[0] ?? null;
}

export function ensurePromotionDoesNotOverlap(
  promotion: PromotionInput,
  promotions: Promotion[],
  exceptId?: string,
): void {
  if (
    promotion.enabled &&
    promotions.some(
      (existing) =>
        existing.enabled &&
        existing.id !== exceptId &&
        sameTarget(existing.target, promotion.target) &&
        existing.marketCode === promotion.marketCode &&
        periodsOverlap(existing, promotion),
    )
  ) {
    throw new CatalogRuleError(
      "Enabled promotions cannot overlap for the same product and market.",
      409,
    );
  }
}

export function effectivePromotion(
  promotions: Promotion[],
  target: CatalogTarget,
  marketCode: MarketCode,
  date: string,
): Promotion | null {
  const matches = promotions.filter(
    (promotion) =>
      promotion.enabled &&
      sameTarget(promotion.target, target) &&
      promotion.marketCode === marketCode &&
      periodContains(promotion, date),
  );
  if (matches.length > 1)
    throw new CatalogRuleError("Conflicting effective promotions.", 409);
  return matches[0] ?? null;
}

export function discountedAmount(
  baseMinor: number,
  promotion: Promotion | null,
): number {
  if (!promotion) return baseMinor;
  const discount =
    promotion.discountType === "percentage"
      ? Math.round((baseMinor * promotion.discountValue) / 100)
      : promotion.discountValue;
  return Math.max(0, baseMinor - discount);
}

export function parseMoneyToMinor(value: string): number {
  const normalized = value.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new CatalogRuleError(
      "Enter a non-negative price with at most two decimal places.",
    );
  }
  const [whole, fraction = ""] = normalized.split(".");
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(minor) || minor > 100_000_000) {
    throw new CatalogRuleError("Price cannot exceed 1,000,000.00.");
  }
  return minor;
}

export function formatMoney(minor: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    minor / 100,
  );
}

export function targetRecord(snapshot: CatalogSnapshot, target: CatalogTarget) {
  switch (target.kind) {
    case "product":
      return snapshot.products.find((item) => item.id === target.id);
    case "pack":
      return snapshot.packs.find((item) => item.id === target.id);
    case "bundle":
      return snapshot.bundles.find((item) => item.id === target.id);
  }
}

export function targetMarketCodes(
  snapshot: CatalogSnapshot,
  target: CatalogTarget,
): string[] {
  if (target.kind === "bundle") {
    return (
      snapshot.bundles
        .find((bundle) => bundle.id === target.id)
        ?.markets.filter((market) => market.enabled)
        .map((market) => market.marketCode) ?? []
    );
  }
  const item =
    target.kind === "product"
      ? snapshot.products.find((product) => product.id === target.id)
      : snapshot.packs.find((pack) => pack.id === target.id);
  return item?.marketCodes ?? [];
}

export function availabilityFor(
  snapshot: CatalogSnapshot,
  target: CatalogTarget,
  marketCode: MarketCode,
  date: string,
): { available: boolean; reasons: string[] } {
  const item = targetRecord(snapshot, target);
  if (!item) {
    return { available: false, reasons: ["Catalog item no longer exists."] };
  }
  const reasons: string[] = [];
  if (item.status !== "active") reasons.push(`${item.name} is ${item.status}.`);
  if (!targetMarketCodes(snapshot, target).includes(marketCode)) {
    reasons.push(`${item.name} is not enabled for ${marketCode}.`);
  }
  for (const period of snapshot.unavailability) {
    if (
      sameTarget(period.target, target) &&
      period.marketCode === marketCode &&
      periodContains(period, date)
    ) {
      reasons.push(period.reason);
    }
  }

  if (target.kind === "pack") {
    const pack = snapshot.packs.find((record) => record.id === target.id)!;
    for (const group of pack.groups) {
      const availableCount = group.items.filter(
        (component) =>
          availabilityFor(
            snapshot,
            { kind: "product", id: component.productId },
            marketCode,
            date,
          ).available,
      ).length;
      if (availableCount < group.minSelection) {
        reasons.push(
          `${group.name} needs ${group.minSelection} available products; only ${availableCount} are available.`,
        );
      }
    }
  } else if (target.kind === "bundle") {
    const bundle = snapshot.bundles.find((record) => record.id === target.id)!;
    for (const component of bundle.items) {
      const result = availabilityFor(
        snapshot,
        { kind: "product", id: component.productId },
        marketCode,
        date,
      );
      if (!result.available) reasons.push(...result.reasons);
    }
  }
  return { available: reasons.length === 0, reasons: [...new Set(reasons)] };
}

export function ensureTargetExists(
  snapshot: CatalogSnapshot,
  target: CatalogTarget,
): void {
  if (!targetRecord(snapshot, target)) {
    throw new CatalogRuleError("Choose an existing catalog item.");
  }
}

export function ensureItemCanBeDeleted(
  snapshot: CommerceRecords,
  target: CatalogTarget,
): void {
  if (
    snapshot.priceCards.some((price) => sameTarget(price.target, target)) ||
    snapshot.unavailability.some((period) =>
      sameTarget(period.target, target),
    ) ||
    snapshot.promotions.some((promotion) =>
      sameTarget(promotion.target, target),
    ) ||
    (target.kind === "product" &&
      snapshot.packs.some((pack) =>
        pack.groups.some((group) =>
          group.items.some((item) => item.productId === target.id),
        ),
      ))
  ) {
    throw new CatalogRuleError(
      "Remove this item's pack, price-card, and unavailability references before deleting it.",
      409,
    );
  }
}
