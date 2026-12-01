"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PackForm } from "@/features/commerce/components/pack-form";
import { PackConfiguration } from "@/features/packs/components/pack-configuration";
import {
  PeriodForm,
  type TargetOption,
} from "@/features/commerce/components/period-form";
import {
  MARKETS,
  marketCodeSchema,
  type MarketCode,
} from "@/features/markets/market-schema";
import {
  availabilityFor,
  effectivePrice,
  effectivePromotion,
  discountedAmount,
  sameTarget,
  formatMoney,
  periodContains,
  type CatalogSnapshot,
} from "@/features/commerce/commerce-rules";
import type {
  CommerceKind,
  CatalogTarget,
  CommerceMutation,
  Pack,
  PriceCard,
  Unavailability,
} from "@/features/commerce/commerce-schema";
import { commerceClient } from "@/services/api/commerce-client";

export type CommerceSection = "markets" | "packs" | "pricing" | "availability";
type Editor =
  | { kind: "pack"; record: Pack | null }
  | { kind: "price-card"; record: PriceCard | null }
  | { kind: "unavailability"; record: Unavailability | null };
const titles: Record<CommerceSection, string> = {
  markets: "Markets",
  packs: "Packs",
  pricing: "Price cards",
  availability: "Unavailability",
};

export function CommerceWorkspace({
  section,
  canEdit,
  scopeTarget,
  embedded = false,
}: {
  section: CommerceSection;
  canEdit: boolean;
  scopeTarget?: CatalogTarget;
  embedded?: boolean;
}) {
  const [data, setData] = useState<CatalogSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [marketCode, setMarketCode] = useState<MarketCode>("US");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedKey, setSelectedKey] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void commerceClient
      .list()
      .then((snapshot) => {
        if (active) setData(snapshot);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load catalog configuration.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retry]);

  const targets: TargetOption[] = (
    data
      ? [
          ...data.products.map((item) => ({
            key: `product/${item.id}`,
            target: { kind: "product" as const, id: item.id },
            label: `Product: ${item.name} (${item.sku})`,
          })),
          ...data.packs.map((item) => ({
            key: `pack/${item.id}`,
            target: { kind: "pack" as const, id: item.id },
            label: `Pack: ${item.name} (${item.sku})`,
          })),
          ...data.bundles.map((item) => ({
            key: `bundle/${item.id}`,
            target: { kind: "bundle" as const, id: item.id },
            label: `Bundle: ${item.name} (${item.sku})`,
          })),
        ]
      : []
  ).filter((entry) => !scopeTarget || sameTarget(entry.target, scopeTarget));
  const priceCards =
    data?.priceCards.filter(
      (card) => !scopeTarget || sameTarget(card.target, scopeTarget),
    ) ?? [];
  const unavailability =
    data?.unavailability.filter(
      (period) => !scopeTarget || sameTarget(period.target, scopeTarget),
    ) ?? [];
  const selected =
    targets.find((target) => target.key === selectedKey) ?? targets[0];
  const availability =
    data && selected && date
      ? availabilityFor(data, selected.target, marketCode, date)
      : null;
  const price =
    data && selected && date
      ? effectivePrice(data.priceCards, selected.target, marketCode, date)
      : null;
  const targetLabel = (target: { kind: string; id: string }) =>
    targets.find((entry) => entry.key === `${target.kind}/${target.id}`)
      ?.label ?? `Missing ${target.kind}: ${target.id}`;
  const promotion =
    data && selected && date
      ? effectivePromotion(data.promotions, selected.target, marketCode, date)
      : null;

  function openEditor(next: Editor) {
    setError(null);
    setNotice(null);
    setEditor(next);
  }
  async function save(mutation: CommerceMutation, id?: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (
        scopeTarget &&
        (mutation.kind === "pack" ||
          !sameTarget(mutation.input.target, scopeTarget))
      ) {
        throw new Error("This editor only manages the opened product.");
      }
      const records = await commerceClient.save(mutation, id);
      setData((current) => (current ? { ...current, ...records } : current));
      if (mutation.kind !== "pack") {
        setMarketCode(mutation.input.marketCode);
        setSelectedKey(
          `${mutation.input.target.kind}/${mutation.input.target.id}`,
        );
      }
      setEditor(null);
      setNotice("Catalog configuration saved.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save catalog configuration.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function remove(kind: CommerceKind, id: string) {
    if (!window.confirm("Delete this configuration? This cannot be undone."))
      return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const records = await commerceClient.delete(kind, id);
      setData((current) => (current ? { ...current, ...records } : current));
      setEditor(null);
      setNotice("Catalog configuration deleted.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to delete catalog configuration.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={embedded ? "" : "container-fluid"}>
      <header className="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-4">
        <div>
          {!embedded && <p className="section-eyebrow mb-2">Market catalog</p>}
          <h2 className={embedded ? "h5 mb-2" : "h2 mb-2"}>
            {titles[section]}
          </h2>
          {!embedded && (
            <p className="text-secondary mb-0">
              Manage country-specific offers, configurable packs, and dated
              commercial rules.
            </p>
          )}
        </div>
        <div className="d-flex gap-2">
          <Button
            variant="outline"
            disabled={loading || busy}
            onClick={() => {
              setEditor(null);
              setRetry((value) => value + 1);
            }}
          >
            Refresh
          </Button>
          {canEdit && section !== "markets" && (
            <Button
              disabled={loading || busy || !data}
              onClick={() =>
                openEditor(
                  section === "packs"
                    ? { kind: "pack", record: null }
                    : section === "pricing"
                      ? { kind: "price-card", record: null }
                      : { kind: "unavailability", record: null },
                )
              }
            >
              Create{" "}
              {section === "packs"
                ? "pack"
                : section === "pricing"
                  ? "price card"
                  : "period"}
            </Button>
          )}
        </div>
      </header>
      {!embedded && (
        <nav
          className="nav nav-pills gap-2 mb-4"
          aria-label="Market catalog sections"
        >
          {(Object.keys(titles) as CommerceSection[]).map((key) => (
            <Link
              key={key}
              href={`/${key}`}
              aria-current={key === section ? "page" : undefined}
              className={`nav-link ${key === section ? "active" : ""}`}
            >
              {titles[key]}
            </Link>
          ))}
        </nav>
      )}
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="alert alert-success" role="status">
          {notice}
        </p>
      )}
      {loading && <p role="status">Loading market catalog...</p>}
      {!loading && !data && (
        <Button
          variant="outline"
          onClick={() => setRetry((value) => value + 1)}
        >
          Retry loading
        </Button>
      )}
      {data && (
        <>
          {editor?.kind === "pack" && (
            <PackForm
              key={`pack-${editor.record?.id ?? "new"}`}
              pack={editor.record}
              products={data.products}
              busy={busy}
              onSave={save}
              onCancel={() => setEditor(null)}
            />
          )}
          {editor?.kind === "price-card" && (
            <PeriodForm
              key={`price-${editor.record?.id ?? "new"}`}
              kind="price-card"
              record={editor.record}
              targets={targets}
              defaultMarket={marketCode}
              busy={busy}
              onSave={save}
              onCancel={() => setEditor(null)}
            />
          )}
          {editor?.kind === "unavailability" && (
            <PeriodForm
              key={`unavailable-${editor.record?.id ?? "new"}`}
              kind="unavailability"
              record={editor.record}
              targets={targets}
              defaultMarket={marketCode}
              busy={busy}
              onSave={save}
              onCancel={() => setEditor(null)}
            />
          )}

          {section === "markets" && (
            <div className="row g-3 mb-4">
              {MARKETS.map((market) => (
                <div className="col-sm-6 col-xl-4" key={market.code}>
                  <section className="card workspace-card h-100">
                    <div className="card-body">
                      <h2 className="h5">
                        {market.name}{" "}
                        <span className="badge text-bg-light">
                          {market.code}
                        </span>
                      </h2>
                      <p className="mb-2">
                        {market.region} / {market.currency}
                      </p>
                      <p className="small text-secondary mb-0">
                        {
                          data.products.filter((item) =>
                            item.marketCodes.includes(market.code),
                          ).length
                        }{" "}
                        enabled products
                      </p>
                    </div>
                  </section>
                </div>
              ))}
            </div>
          )}

          <section className="card workspace-card mb-4">
            <div className="card-body">
              <h2 className="h5">Market availability and price preview</h2>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label" htmlFor="preview-item">
                    Catalog item
                  </label>
                  <select
                    id="preview-item"
                    className="form-select"
                    value={selected?.key ?? ""}
                    disabled={Boolean(scopeTarget)}
                    onChange={(event) =>
                      setSelectedKey(event.currentTarget.value)
                    }
                  >
                    {targets.map((target) => (
                      <option key={target.key} value={target.key}>
                        {target.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label" htmlFor="preview-market">
                    Market / list filter
                  </label>
                  <select
                    id="preview-market"
                    className="form-select"
                    value={marketCode}
                    onChange={(event) =>
                      setMarketCode(
                        marketCodeSchema.parse(event.currentTarget.value),
                      )
                    }
                  >
                    {MARKETS.map((market) => (
                      <option key={market.code} value={market.code}>
                        {market.code} ({market.currency})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label" htmlFor="preview-date">
                    Preview date (UTC)
                  </label>
                  <Input
                    type="date"
                    id="preview-date"
                    value={date}
                    onChange={(event) => setDate(event.currentTarget.value)}
                  />
                </div>
              </div>
              {availability && (
                <>
                  <p className="mb-2">
                    <span
                      className={`badge ${availability.available ? "text-bg-success" : "text-bg-danger"}`}
                    >
                      {availability.available ? "Available" : "Unavailable"}
                    </span>
                  </p>
                  {availability.reasons.length > 0 && (
                    <ul className="small">
                      {availability.reasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  )}
                </>
              )}
              {date ? (
                <p className="mb-0">
                  {price
                    ? `Retail ${formatMoney(discountedAmount(price.retailMinor, promotion), price.currency)} / Member ${formatMoney(discountedAmount(price.memberMinor, promotion), price.currency)}${promotion ? ` (${promotion.name})` : ""}`
                    : "No effective price card. This is not a zero-price offer."}
                </p>
              ) : (
                <p className="text-warning mb-0">Choose a preview date.</p>
              )}
              <p className="small text-secondary mt-2 mb-0">
                Availability and pricing are separate. Packs require enough
                available options for each group minimum; fixed bundles require
                every component. Product promotions do not change pack or bundle
                prices.
              </p>
            </div>
          </section>

          {section === "packs" && (
            <section className="card workspace-card">
              <div className="card-body">
                <h2 className="h5">Configurable packs</h2>
                {data.packs.length === 0 && <p>No packs yet.</p>}
                {data.packs.map((pack) => (
                  <article key={pack.id} className="border-top py-3">
                    <div className="d-flex flex-wrap justify-content-between gap-2">
                      <h3 className="h6">
                        {pack.name} ({pack.sku}){" "}
                        <span className="badge text-bg-secondary">
                          {pack.status}
                        </span>
                      </h3>
                      {canEdit && (
                        <div className="d-flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              openEditor({ kind: "pack", record: pack })
                            }
                          >
                            Edit {pack.sku}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => void remove("pack", pack.id)}
                          >
                            Delete {pack.sku}
                          </Button>
                        </div>
                      )}
                    </div>
                    <p className="small text-secondary mb-1">
                      Markets: {pack.marketCodes.join(", ")}
                    </p>
                    <ul className="mb-0">
                      {pack.groups.map((group) => (
                        <li key={group.id}>
                          {group.name}: {group.allocationPercent}% of the pack
                          price (choose {group.minSelection}–
                          {group.maxSelection})
                          <ul>
                            {group.items.map((item) => (
                              <li key={item.productId}>
                                {data.products.find(
                                  (product) => product.id === item.productId,
                                )?.name ?? item.productId}{" "}
                                × {item.quantity}
                              </li>
                            ))}
                          </ul>
                        </li>
                      ))}
                    </ul>
                    <PackConfiguration
                      key={`${pack.updatedAt}-${marketCode}-${date}-${retry}`}
                      pack={pack}
                      snapshot={data}
                      marketCode={marketCode}
                      date={date}
                    />
                  </article>
                ))}
              </div>
            </section>
          )}

          {section === "pricing" && (
            <div className="row g-3">
              {priceCards.filter((card) => card.marketCode === marketCode)
                .length === 0 && (
                <p>
                  No price cards for {marketCode}. Create one to configure
                  pricing.
                </p>
              )}
              {priceCards
                .filter((card) => card.marketCode === marketCode)
                .map((card) => (
                  <div className="col-md-6 col-xl-4" key={card.id}>
                    <article className="card workspace-card h-100">
                      <div className="card-body">
                        <h2 className="h6">{targetLabel(card.target)}</h2>
                        <p className="small text-secondary">
                          {card.marketCode} / {card.currency} /{" "}
                          {date && periodContains(card, date)
                            ? "Effective"
                            : "Outside preview date"}
                        </p>
                        <p className="h4">
                          {formatMoney(card.retailMinor, card.currency)}{" "}
                          <span className="small text-secondary fs-6">
                            retail
                          </span>
                        </p>
                        <p>
                          {formatMoney(card.memberMinor, card.currency)} member
                        </p>
                        <p className="small">
                          From {card.validFrom} through{" "}
                          {card.validTo ?? "no end date"}
                        </p>
                        {canEdit && (
                          <div className="d-flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() =>
                                openEditor({ kind: "price-card", record: card })
                              }
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => void remove("price-card", card.id)}
                            >
                              Delete
                            </Button>
                          </div>
                        )}
                      </div>
                    </article>
                  </div>
                ))}
            </div>
          )}

          {section === "availability" && (
            <section className="card workspace-card">
              <div className="card-body">
                <h2 className="h5">Unavailability periods for {marketCode}</h2>
                {unavailability.filter(
                  (period) => period.marketCode === marketCode,
                ).length === 0 && (
                  <p>No explicit unavailability periods in this market.</p>
                )}
                {unavailability
                  .filter((period) => period.marketCode === marketCode)
                  .map((period) => (
                    <article key={period.id} className="border-top py-3">
                      <div className="d-flex flex-wrap justify-content-between gap-2">
                        <h3 className="h6">{targetLabel(period.target)}</h3>
                        {canEdit && (
                          <div className="d-flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() =>
                                openEditor({
                                  kind: "unavailability",
                                  record: period,
                                })
                              }
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() =>
                                void remove("unavailability", period.id)
                              }
                            >
                              Delete
                            </Button>
                          </div>
                        )}
                      </div>
                      <p className="mb-1">{period.reason}</p>
                      <p className="small text-secondary mb-0">
                        {period.validFrom} through{" "}
                        {period.validTo ?? "no end date"} (
                        {date && periodContains(period, date)
                          ? "active on preview date"
                          : "outside preview date"}
                        )
                      </p>
                    </article>
                  ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
