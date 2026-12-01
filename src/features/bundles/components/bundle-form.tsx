"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  bundleInputSchema,
  type Bundle,
  type BundleInput,
} from "@/features/bundles/bundle-schema";
import type { Product } from "@/features/products/product-schema";
import { MARKETS } from "@/features/markets/market-schema";

export function BundleForm({
  bundle,
  products,
  submitting,
  error,
  onSubmit,
  onCancel,
}: {
  bundle: Bundle | null;
  products: Product[];
  submitting: boolean;
  error: string | null;
  onSubmit: (input: BundleInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [input, setInput] = useState<BundleInput>(
    () =>
      bundle ?? {
        sku: "",
        name: "",
        description: "",
        status: "draft",
        items: [],
        markets: [],
      },
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = bundleInputSchema.safeParse(input);
    if (!parsed.success) {
      setValidationError(
        parsed.error.issues.map((issue) => issue.message).join(" "),
      );
      return;
    }
    setValidationError(null);
    void onSubmit(parsed.data);
  }
  return (
    <form className="card card-body workspace-card mb-4" onSubmit={submit}>
      <h2 className="h5">
        {bundle ? "Edit fixed bundle" : "Create fixed bundle"}
      </h2>
      <p className="small text-secondary">
        Bundles are non-configurable packs: every listed product and quantity is
        included.
      </p>
      {(error || validationError) && (
        <p className="alert alert-danger" role="alert">
          {error ?? validationError}
        </p>
      )}
      <fieldset disabled={submitting}>
        <div className="row g-3">
          <label className="col-md-4">
            SKU
            <input
              className="form-control"
              value={input.sku}
              onChange={(event) =>
                setInput({ ...input, sku: event.currentTarget.value })
              }
              required
            />
          </label>
          <label className="col-md-5">
            Name
            <input
              className="form-control"
              value={input.name}
              onChange={(event) =>
                setInput({ ...input, name: event.currentTarget.value })
              }
              required
            />
          </label>
          <label className="col-md-3">
            Status
            <select
              className="form-select"
              value={input.status}
              onChange={(event) =>
                setInput({
                  ...input,
                  status:
                    event.currentTarget.value === "active" ? "active" : "draft",
                })
              }
            >
              <option value="draft">Draft</option>
              <option value="active">Active</option>
            </select>
          </label>
          <label className="col-12">
            Description
            <textarea
              className="form-control"
              value={input.description}
              onChange={(event) =>
                setInput({ ...input, description: event.currentTarget.value })
              }
            />
          </label>
        </div>
        <h3 className="h6 mt-4">Fixed product quantities</h3>
        {input.items.map((item) => (
          <div key={item.id} className="row g-2 align-items-end mb-2">
            <label className="col-md-8">
              Product
              <select
                className="form-select"
                value={item.productId}
                onChange={(event) =>
                  setInput({
                    ...input,
                    items: input.items.map((entry) =>
                      entry.id === item.id
                        ? { ...entry, productId: event.currentTarget.value }
                        : entry,
                    ),
                  })
                }
              >
                <option value="">Choose product</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} ({product.sku})
                  </option>
                ))}
              </select>
            </label>
            <label className="col">
              Quantity
              <input
                type="number"
                min={1}
                max={1000}
                className="form-control"
                value={item.quantity}
                onChange={(event) =>
                  setInput({
                    ...input,
                    items: input.items.map((entry) =>
                      entry.id === item.id
                        ? {
                            ...entry,
                            quantity: event.currentTarget.valueAsNumber,
                          }
                        : entry,
                    ),
                  })
                }
                required
              />
            </label>
            <div className="col-auto">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setInput({
                    ...input,
                    items: input.items.filter((entry) => entry.id !== item.id),
                  })
                }
              >
                Remove product
              </Button>
            </div>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            setInput({
              ...input,
              items: [
                ...input.items,
                { id: crypto.randomUUID(), productId: "", quantity: 1 },
              ],
            })
          }
        >
          Add product
        </Button>
        <h3 className="h6 mt-4">Market configuration</h3>
        {MARKETS.map((market) => {
          const configuration = input.markets.find(
            (entry) => entry.marketCode === market.code,
          );
          return (
            <div key={market.code} className="row g-2 align-items-center mb-2">
              <label className="col-md-3 form-check ms-2">
                <input
                  type="checkbox"
                  className="form-check-input"
                  checked={configuration?.enabled ?? false}
                  onChange={(event) => {
                    const enabled = event.currentTarget.checked;
                    setInput({
                      ...input,
                      markets: configuration
                        ? input.markets.map((entry) =>
                            entry.id === configuration.id
                              ? { ...entry, enabled }
                              : entry,
                          )
                        : [
                            ...input.markets,
                            {
                              id: crypto.randomUUID(),
                              marketCode: market.code,
                              sku: `${input.sku}-${market.code}`,
                              currency: market.currency,
                              enabled,
                            },
                          ],
                    });
                  }}
                />
                {market.code} ({market.currency})
              </label>
              {configuration && (
                <label className="col">
                  Market SKU
                  <input
                    className="form-control"
                    value={configuration.sku}
                    onChange={(event) =>
                      setInput({
                        ...input,
                        markets: input.markets.map((entry) =>
                          entry.id === configuration.id
                            ? { ...entry, sku: event.currentTarget.value }
                            : entry,
                        ),
                      })
                    }
                    required
                  />
                </label>
              )}
            </div>
          );
        })}
        <div className="d-flex gap-2 mt-3">
          <Button type="submit">
            {submitting ? "Saving..." : "Save bundle"}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
