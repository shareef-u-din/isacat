"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  formatMoney,
  type CatalogSnapshot,
} from "@/features/commerce/commerce-rules";
import type { Pack, PackQuote } from "@/features/packs/pack-schema";
import type { MarketCode } from "@/features/markets/market-schema";
import { commerceClient } from "@/services/api/commerce-client";

export function PackConfiguration({
  pack,
  snapshot,
  marketCode,
  date,
}: {
  pack: Pack;
  snapshot: CatalogSnapshot;
  marketCode: MarketCode;
  date: string;
}) {
  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [quote, setQuote] = useState<PackQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="border rounded p-3 mt-3"
      onSubmit={(event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        setQuote(null);
        void commerceClient
          .quotePack(pack.id, {
            marketCode,
            date,
            selections: pack.groups.map((group) => ({
              groupId: group.id,
              itemIds: selections[group.id] ?? [],
            })),
          })
          .then(setQuote)
          .catch((cause: unknown) =>
            setError(
              cause instanceof Error
                ? cause.message
                : "Unable to calculate allocation.",
            ),
          )
          .finally(() => setBusy(false));
      }}
    >
      <h4 className="h6">Configure pack and distribute its price</h4>
      <p className="small text-secondary">
        Using {marketCode}, {date || "choose a preview date"}. Prices are read
        from the saved pack price card, not summed from product prices.
      </p>
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <fieldset disabled={busy}>
        {pack.groups.map((group) => (
          <fieldset key={group.id} className="mb-3">
            <legend className="fs-6">
              {group.name} ({group.allocationPercent}% · choose{" "}
              {group.minSelection}–{group.maxSelection})
            </legend>
            {group.items.map((item) => (
              <label key={item.id} className="form-check">
                <input
                  className="form-check-input"
                  type="checkbox"
                  checked={(selections[group.id] ?? []).includes(item.id)}
                  onChange={(event) => {
                    const selected = selections[group.id] ?? [];
                    setSelections({
                      ...selections,
                      [group.id]: event.currentTarget.checked
                        ? [...selected, item.id]
                        : selected.filter((id) => id !== item.id),
                    });
                    setQuote(null);
                  }}
                />
                {snapshot.products.find(
                  (product) => product.id === item.productId,
                )?.name ?? item.productId}{" "}
                × {item.quantity}
              </label>
            ))}
          </fieldset>
        ))}
        <Button type="submit" disabled={!date}>
          {busy ? "Calculating..." : "Calculate price allocation"}
        </Button>
      </fieldset>
      {quote && (
        <div className="mt-3" role="status">
          <p className="fw-semibold">
            Pack total: {formatMoney(quote.retailMinor, quote.currency)} retail
            / {formatMoney(quote.memberMinor, quote.currency)} member
          </p>
          <div className="table-responsive">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Quantity</th>
                  <th>Retail allocation</th>
                  <th>Member allocation</th>
                </tr>
              </thead>
              <tbody>
                {quote.lines.map((line) => (
                  <tr key={`${line.groupId}-${line.productId}`}>
                    <td>
                      {snapshot.products.find(
                        (product) => product.id === line.productId,
                      )?.name ?? line.productId}
                    </td>
                    <td>{line.quantity}</td>
                    <td>
                      {formatMoney(line.retail.totalMinor, quote.currency)}
                      <small className="d-block">
                        {formatMoney(line.retail.unitBaseMinor, quote.currency)}{" "}
                        per unit; {line.retail.unitsWithExtraCent} unit(s) +0.01
                      </small>
                    </td>
                    <td>
                      {formatMoney(line.member.totalMinor, quote.currency)}
                      <small className="d-block">
                        {formatMoney(line.member.unitBaseMinor, quote.currency)}{" "}
                        per unit; {line.member.unitsWithExtraCent} unit(s) +0.01
                      </small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </form>
  );
}
