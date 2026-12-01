"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  promotionInputSchema,
  type CommerceRecords,
  type Promotion,
  type PromotionInput,
} from "@/features/commerce/commerce-schema";
import {
  formatMoney,
  parseMoneyToMinor,
} from "@/features/commerce/commerce-rules";
import {
  MARKETS,
  marketCodeSchema,
  marketCurrency,
} from "@/features/markets/market-schema";
import { commerceClient } from "@/services/api/commerce-client";

export function ProductPromotions({
  productId,
  canEdit,
}: {
  productId: string;
  canEdit: boolean;
}) {
  const [records, setRecords] = useState<CommerceRecords | null>(null);
  const [editor, setEditor] = useState<{ record: Promotion | null } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setError(null);
    void commerceClient
      .list()
      .then((data) => {
        if (active) setRecords(data);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load promotions.",
          );
      });
    return () => {
      active = false;
    };
  }, [productId, retry]);
  async function save(input: PromotionInput, id?: string) {
    setBusy(true);
    setError(null);
    try {
      setRecords(await commerceClient.save({ kind: "promotion", input }, id));
      setEditor(null);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save promotion.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    if (!window.confirm("Delete this promotion?")) return;
    setBusy(true);
    setError(null);
    try {
      setRecords(await commerceClient.delete("promotion", id));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to delete promotion.",
      );
    } finally {
      setBusy(false);
    }
  }
  const promotions =
    records?.promotions.filter(
      (promotion) => promotion.target.id === productId,
    ) ?? [];
  return (
    <div>
      <header className="d-flex justify-content-between gap-3 mb-3">
        <h2 className="h5">Product promotions</h2>
        {canEdit && (
          <Button
            disabled={!records || busy}
            onClick={() => {
              setError(null);
              setEditor({ record: null });
            }}
          >
            Create promotion
          </Button>
        )}
      </header>
      <p className="small text-secondary">
        Schedule a percentage or fixed-amount discount for one market. Enabled
        promotions cannot overlap; discounts never stack or reduce a price below
        zero. Pack and bundle prices are independent.
      </p>
      {error && (
        <div className="alert alert-danger" role="alert">
          {error}{" "}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setRetry((value) => value + 1)}
          >
            Reload
          </Button>
        </div>
      )}
      {!records && !error && <p role="status">Loading promotions...</p>}
      {editor && (
        <PromotionForm
          key={editor.record?.id ?? "new"}
          productId={productId}
          record={editor.record}
          busy={busy}
          onSave={save}
          onCancel={() => setEditor(null)}
        />
      )}
      {records && promotions.length === 0 && (
        <p>No promotions for this product.</p>
      )}
      {promotions.map((promotion) => (
        <article key={promotion.id} className="card card-body mb-3">
          <div className="d-flex flex-wrap justify-content-between gap-3">
            <div>
              <h3 className="h6">
                {promotion.name}{" "}
                <span className="badge text-bg-secondary">
                  {promotion.enabled ? "Enabled" : "Disabled"}
                </span>
              </h3>
              <p className="mb-1">
                {promotion.marketCode}:{" "}
                {promotion.discountType === "percentage"
                  ? `${promotion.discountValue}%`
                  : formatMoney(
                      promotion.discountValue,
                      promotion.currency,
                    )}{" "}
                off retail and member prices
              </p>
              <p className="small mb-0">
                {promotion.validFrom} through{" "}
                {promotion.validTo ?? "no end date"}
              </p>
            </div>
            {canEdit && (
              <div className="d-flex gap-2 align-self-start">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setEditor({ record: promotion })}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void remove(promotion.id)}
                >
                  Delete
                </Button>
              </div>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

function PromotionForm({
  productId,
  record,
  busy,
  onSave,
  onCancel,
}: {
  productId: string;
  record: Promotion | null;
  busy: boolean;
  onSave: (input: PromotionInput, id?: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(record?.name ?? "");
  const [marketCode, setMarketCode] = useState(record?.marketCode ?? "US");
  const [validFrom, setValidFrom] = useState(
    record?.validFrom ?? new Date().toISOString().slice(0, 10),
  );
  const [validTo, setValidTo] = useState(record?.validTo ?? "");
  const [enabled, setEnabled] = useState(record?.enabled ?? true);
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">(
    record?.discountType ?? "percentage",
  );
  const [value, setValue] = useState(
    record
      ? String(
          record.discountType === "fixed"
            ? (record.discountValue / 100).toFixed(2)
            : record.discountValue,
        )
      : "",
  );
  const [error, setError] = useState<string | null>(null);
  function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const parsed = promotionInputSchema.safeParse({
        name,
        target: { kind: "product", id: productId },
        marketCode,
        currency: marketCurrency(marketCode),
        validFrom,
        validTo: validTo || null,
        enabled,
        discountType,
        discountValue:
          discountType === "fixed" ? parseMoneyToMinor(value) : Number(value),
      });
      if (!parsed.success) {
        setError(parsed.error.issues.map((issue) => issue.message).join(" "));
        return;
      }
      setError(null);
      void onSave(parsed.data, record?.id);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Review the promotion fields.",
      );
    }
  }
  return (
    <form className="card card-body mb-4" onSubmit={submit}>
      <h3 className="h6">{record ? "Edit promotion" : "New promotion"}</h3>
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <fieldset disabled={busy}>
        <div className="row g-3">
          <label className="col-md-8">
            Name
            <input
              className="form-control"
              value={name}
              onChange={(event) => setName(event.currentTarget.value)}
              required
            />
          </label>
          <label className="col-md-4">
            Market
            <select
              className="form-select"
              value={marketCode}
              onChange={(event) =>
                setMarketCode(marketCodeSchema.parse(event.currentTarget.value))
              }
            >
              {MARKETS.map((market) => (
                <option key={market.code} value={market.code}>
                  {market.code} ({market.currency})
                </option>
              ))}
            </select>
          </label>
          <label className="col-md-6">
            Discount type
            <select
              className="form-select"
              value={discountType}
              onChange={(event) => {
                setDiscountType(
                  event.currentTarget.value === "fixed"
                    ? "fixed"
                    : "percentage",
                );
                setValue("");
              }}
            >
              <option value="percentage">Percentage</option>
              <option value="fixed">Fixed amount</option>
            </select>
          </label>
          <label className="col-md-6">
            {discountType === "percentage"
              ? "Percentage (1–100)"
              : `Amount (${marketCurrency(marketCode)})`}
            <input
              className="form-control"
              inputMode="decimal"
              value={value}
              onChange={(event) => setValue(event.currentTarget.value)}
              required
            />
          </label>
          <label className="col-md-6">
            From (UTC)
            <input
              type="date"
              className="form-control"
              value={validFrom}
              onChange={(event) => setValidFrom(event.currentTarget.value)}
              required
            />
          </label>
          <label className="col-md-6">
            Through (optional)
            <input
              type="date"
              className="form-control"
              value={validTo}
              onChange={(event) => setValidTo(event.currentTarget.value)}
            />
          </label>
          <label className="col-12 form-check ms-2">
            <input
              type="checkbox"
              className="form-check-input"
              checked={enabled}
              onChange={(event) => setEnabled(event.currentTarget.checked)}
            />
            Enabled
          </label>
        </div>
        <div className="d-flex gap-2 mt-3">
          <Button type="submit">{busy ? "Saving..." : "Save promotion"}</Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
