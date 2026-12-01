"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  packInputSchema,
  type Pack,
  type PackInput,
  type PackGroup,
} from "@/features/packs/pack-schema";
import type { CommerceMutation } from "@/features/commerce/commerce-schema";
import type { Product } from "@/features/products/product-schema";
import { MARKETS } from "@/features/markets/market-schema";

export function PackForm({
  pack,
  products,
  busy,
  onSave,
  onCancel,
}: {
  pack: Pack | null;
  products: Product[];
  busy: boolean;
  onSave: (mutation: CommerceMutation, id?: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [input, setInput] = useState<PackInput>(
    () =>
      pack ?? {
        sku: "",
        name: "",
        status: "draft",
        marketCodes: ["US"],
        groups: [
          {
            id: crypto.randomUUID(),
            name: "Product choices",
            minSelection: 1,
            maxSelection: 1,
            allocationPercent: 100,
            items: [],
          },
        ],
      },
  );
  const [error, setError] = useState<string | null>(null);
  function groupChange(id: string, patch: Partial<PackGroup>) {
    setInput((value) => ({
      ...value,
      groups: value.groups.map((group) =>
        group.id === id ? { ...group, ...patch } : group,
      ),
    }));
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = packInputSchema.safeParse(input);
    if (!parsed.success) {
      setError(parsed.error.issues.map((issue) => issue.message).join(" "));
      return;
    }
    setError(null);
    void onSave({ kind: "pack", input: parsed.data }, pack?.id);
  }
  return (
    <form className="card card-body mb-4" onSubmit={submit}>
      <h2 className="h5">
        {pack ? "Edit configurable pack" : "Create configurable pack"}
      </h2>
      <p className="small text-secondary">
        One pack price is allocated by group percentages totaling 100%, then
        divided among selected products by quantity.
      </p>
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <fieldset disabled={busy}>
        <div className="row g-3 mb-3">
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
        </div>
        <fieldset className="mb-3">
          <legend className="fs-6">Markets</legend>
          {MARKETS.map((market) => (
            <label key={market.code} className="form-check form-check-inline">
              <input
                type="checkbox"
                className="form-check-input"
                checked={input.marketCodes.includes(market.code)}
                onChange={(event) =>
                  setInput({
                    ...input,
                    marketCodes: event.currentTarget.checked
                      ? [...input.marketCodes, market.code]
                      : input.marketCodes.filter(
                          (code) => code !== market.code,
                        ),
                  })
                }
              />
              {market.code}
            </label>
          ))}
        </fieldset>
        {input.groups.map((group, index) => (
          <fieldset className="border rounded p-3 mb-3" key={group.id}>
            <legend className="fs-6 float-none w-auto px-2">
              Group {index + 1}
            </legend>
            <div className="row g-2">
              <label className="col-md-5">
                Group name
                <input
                  className="form-control"
                  value={group.name}
                  onChange={(event) =>
                    groupChange(group.id, { name: event.currentTarget.value })
                  }
                  required
                />
              </label>
              <label className="col-md">
                Minimum choices
                <input
                  className="form-control"
                  type="number"
                  min={0}
                  max={100}
                  value={group.minSelection}
                  onChange={(event) =>
                    groupChange(group.id, {
                      minSelection: event.currentTarget.valueAsNumber,
                    })
                  }
                  required
                />
              </label>
              <label className="col-md">
                Maximum choices
                <input
                  className="form-control"
                  type="number"
                  min={1}
                  max={100}
                  value={group.maxSelection}
                  onChange={(event) =>
                    groupChange(group.id, {
                      maxSelection: event.currentTarget.valueAsNumber,
                    })
                  }
                  required
                />
              </label>
              <label className="col-md">
                Price share (%)
                <input
                  className="form-control"
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={group.allocationPercent}
                  onChange={(event) =>
                    groupChange(group.id, {
                      allocationPercent: event.currentTarget.valueAsNumber,
                    })
                  }
                  required
                />
              </label>
            </div>
            {group.items.map((item) => (
              <div key={item.id} className="row g-2 align-items-end mt-1">
                <label className="col-md-8">
                  Product option
                  <select
                    className="form-select"
                    value={item.productId}
                    onChange={(event) =>
                      groupChange(group.id, {
                        items: group.items.map((entry) =>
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
                    className="form-control"
                    min={1}
                    max={1000}
                    value={item.quantity}
                    onChange={(event) =>
                      groupChange(group.id, {
                        items: group.items.map((entry) =>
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
                      groupChange(group.id, {
                        items: group.items.filter(
                          (entry) => entry.id !== item.id,
                        ),
                      })
                    }
                  >
                    Remove option
                  </Button>
                </div>
              </div>
            ))}
            <div className="d-flex gap-2 mt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  groupChange(group.id, {
                    items: [
                      ...group.items,
                      { id: crypto.randomUUID(), productId: "", quantity: 1 },
                    ],
                  })
                }
              >
                Add product option
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setInput({
                    ...input,
                    groups: input.groups.filter(
                      (entry) => entry.id !== group.id,
                    ),
                  })
                }
              >
                Remove group
              </Button>
            </div>
          </fieldset>
        ))}
        <p className="small">
          Allocated:{" "}
          {input.groups.reduce(
            (sum, group) => sum + group.allocationPercent,
            0,
          )}
          %
        </p>
        <div className="d-flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setInput({
                ...input,
                groups: [
                  ...input.groups,
                  {
                    id: crypto.randomUUID(),
                    name: "",
                    minSelection: 1,
                    maxSelection: 1,
                    allocationPercent: 0,
                    items: [],
                  },
                ],
              })
            }
          >
            Add group
          </Button>
          <Button type="submit">{busy ? "Saving..." : "Save pack"}</Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
