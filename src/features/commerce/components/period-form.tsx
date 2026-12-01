"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MARKETS,
  marketCodeSchema,
  marketCurrency,
  type MarketCode,
} from "@/features/markets/market-schema";
import {
  commerceMutationSchema,
  type CatalogTarget,
  type CommerceMutation,
  type PriceCard,
  type Unavailability,
} from "@/features/commerce/commerce-schema";
import { parseMoneyToMinor } from "@/features/commerce/commerce-rules";

export interface TargetOption {
  key: string;
  target: CatalogTarget;
  label: string;
}

type Props = {
  targets: TargetOption[];
  defaultMarket: MarketCode;
  busy: boolean;
  onSave: (mutation: CommerceMutation, id?: string) => Promise<void>;
  onCancel: () => void;
} & (
  | { kind: "price-card"; record: PriceCard | null }
  | { kind: "unavailability"; record: Unavailability | null }
);

export function PeriodForm(props: Props) {
  const { record, kind } = props;
  const [targetKey, setTargetKey] = useState(
    record
      ? `${record.target.kind}/${record.target.id}`
      : (props.targets[0]?.key ?? ""),
  );
  const [marketCode, setMarketCode] = useState(
    record?.marketCode ?? props.defaultMarket,
  );
  const [validFrom, setValidFrom] = useState(
    record?.validFrom ?? new Date().toISOString().slice(0, 10),
  );
  const [validTo, setValidTo] = useState(record?.validTo ?? "");
  const [retail, setRetail] = useState(
    record && "retailMinor" in record
      ? (record.retailMinor / 100).toFixed(2)
      : "",
  );
  const [member, setMember] = useState(
    record && "memberMinor" in record
      ? (record.memberMinor / 100).toFixed(2)
      : "",
  );
  const [reason, setReason] = useState(
    record && "reason" in record ? record.reason : "",
  );
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let mutation: CommerceMutation;
    try {
      const option = props.targets.find((target) => target.key === targetKey);
      if (!option) throw new Error("Choose a catalog item.");
      const common = {
        target: option.target,
        marketCode,
        validFrom,
        validTo: validTo || null,
      };
      const input =
        kind === "price-card"
          ? {
              ...common,
              currency: marketCurrency(marketCode),
              retailMinor: parseMoneyToMinor(retail),
              memberMinor: parseMoneyToMinor(member),
            }
          : { ...common, reason };
      const parsed = commerceMutationSchema.safeParse({ kind, input });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Review the fields.");
        return;
      }
      mutation = parsed.data;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Review the fields.");
      return;
    }
    setError(null);
    await props.onSave(mutation, record?.id);
  }

  return (
    <form className="card workspace-card mb-4" onSubmit={submit} noValidate>
      <div className="card-body">
        <h2 className="h5">
          {record ? "Edit" : "Create"}{" "}
          {kind === "price-card" ? "price card" : "unavailability period"}
        </h2>
        <fieldset disabled={props.busy} className="row g-3">
          <div className="col-md-8">
            <label className="form-label" htmlFor="period-target">
              Catalog item
            </label>
            <select
              id="period-target"
              className="form-select"
              value={targetKey}
              onChange={(event) => setTargetKey(event.currentTarget.value)}
            >
              {props.targets.map((target) => (
                <option key={target.key} value={target.key}>
                  {target.label}
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-4">
            <label className="form-label" htmlFor="period-market">
              Market
            </label>
            <select
              id="period-market"
              className="form-select"
              value={marketCode}
              onChange={(event) =>
                setMarketCode(marketCodeSchema.parse(event.currentTarget.value))
              }
            >
              {MARKETS.map((market) => (
                <option key={market.code} value={market.code}>
                  {market.name} ({market.currency})
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="period-from">
              From (UTC date, inclusive)
            </label>
            <Input
              type="date"
              id="period-from"
              value={validFrom}
              onChange={(event) => setValidFrom(event.currentTarget.value)}
            />
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="period-to">
              Through (optional, inclusive)
            </label>
            <Input
              type="date"
              id="period-to"
              value={validTo}
              onChange={(event) => setValidTo(event.currentTarget.value)}
            />
          </div>
          {kind === "price-card" ? (
            <>
              <div className="col-md-6">
                <label className="form-label" htmlFor="price-retail">
                  Retail ({marketCurrency(marketCode)})
                </label>
                <Input
                  id="price-retail"
                  inputMode="decimal"
                  placeholder="49.99"
                  value={retail}
                  onChange={(event) => setRetail(event.currentTarget.value)}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor="price-member">
                  Member ({marketCurrency(marketCode)})
                </label>
                <Input
                  id="price-member"
                  inputMode="decimal"
                  placeholder="39.99"
                  value={member}
                  onChange={(event) => setMember(event.currentTarget.value)}
                />
              </div>
              <p className="col-12 small text-secondary mb-0">
                Independent item prices; no tax, currency conversion, or
                component-price summation. A missing price is not zero.
              </p>
            </>
          ) : (
            <div className="col-12">
              <label className="form-label" htmlFor="period-reason">
                Reason
              </label>
              <Input
                id="period-reason"
                maxLength={300}
                value={reason}
                onChange={(event) => setReason(event.currentTarget.value)}
              />
            </div>
          )}
          {error && (
            <p className="col-12 text-danger" role="alert">
              {error}
            </p>
          )}
          <div className="col-12 d-flex gap-2">
            <Button type="submit">{props.busy ? "Saving..." : "Save"}</Button>
            <Button type="button" variant="outline" onClick={props.onCancel}>
              Cancel
            </Button>
          </div>
        </fieldset>
      </div>
    </form>
  );
}
