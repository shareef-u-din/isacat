"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { FieldPath } from "react-hook-form";
import { useForm } from "react-hook-form";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  productFacets,
  type FacetDefinition,
} from "@/features/facets/facet-schema";
import {
  createVariantInputSchema,
  type VariantInput,
} from "@/features/variants/variant-schema";
import type { Product } from "@/features/products/product-schema";

interface VariantFormProps {
  facets: FacetDefinition[];
  products: Product[];
  error: string | null;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (input: VariantInput) => Promise<void>;
}

function defaultFacetValue(facet: FacetDefinition) {
  return facet.type === "boolean" ? false : "";
}

export function VariantForm({
  facets,
  products,
  error,
  submitting,
  onCancel,
  onSubmit,
}: VariantFormProps) {
  const [selectedProductId, setSelectedProductId] = useState(
    products[0]?.id ?? "",
  );
  const assignedFacets = useMemo(
    () =>
      productFacets(
        products.find((product) => product.id === selectedProductId)
          ?.facetKeys ?? [],
        facets,
      ),
    [facets, products, selectedProductId],
  );
  const schema = useMemo(
    () => createVariantInputSchema(assignedFacets),
    [assignedFacets],
  );
  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm<VariantInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      productId: products[0]?.id ?? "",
      sku: "",
      status: "draft",
      attributes: Object.fromEntries(
        assignedFacets.map((facet) => [facet.key, defaultFacetValue(facet)]),
      ),
    },
  });

  return (
    <section
      aria-labelledby="variant-form-title"
      className="card workspace-card border-success-subtle mb-4"
    >
      <div className="card-body">
        <div className="mb-4">
          <p className="section-eyebrow mb-1">Variant details</p>
          <h2 id="variant-form-title" className="h5 mb-0">
            Create variant
          </h2>
        </div>

        <form className="row g-3" noValidate onSubmit={handleSubmit(onSubmit)}>
          <div className="col-md-6">
            <label className="form-label" htmlFor="variant-product">
              Product
            </label>
            <select
              id="variant-product"
              className="form-select"
              {...register("productId", {
                onChange: (event: React.ChangeEvent<HTMLSelectElement>) => {
                  const id = event.currentTarget.value;
                  setSelectedProductId(id);
                  const definitions = productFacets(
                    products.find((product) => product.id === id)?.facetKeys ??
                      [],
                    facets,
                  );
                  reset({
                    ...getValues(),
                    productId: id,
                    attributes: Object.fromEntries(
                      definitions.map((facet) => [
                        facet.key,
                        defaultFacetValue(facet),
                      ]),
                    ),
                  });
                },
              })}
            >
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} ({product.sku})
                </option>
              ))}
            </select>
            {errors.productId && (
              <p className="invalid-feedback d-block mb-0" role="alert">
                {errors.productId.message}
              </p>
            )}
          </div>

          <div className="col-md-6">
            <label className="form-label" htmlFor="variant-sku">
              Variant SKU
            </label>
            <Input id="variant-sku" autoComplete="off" {...register("sku")} />
            {errors.sku && (
              <p className="invalid-feedback d-block mb-0" role="alert">
                {errors.sku.message}
              </p>
            )}
          </div>

          <div className="col-md-6">
            <label className="form-label" htmlFor="variant-status">
              Status
            </label>
            <select
              id="variant-status"
              className="form-select"
              {...register("status")}
            >
              <option value="draft">Draft</option>
              <option value="active">Active</option>
            </select>
          </div>

          {assignedFacets.length === 0 && (
            <p className="col-12 text-secondary">
              No facets are linked to this product. Assign them in Products if
              needed.
            </p>
          )}
          {assignedFacets.map((facet) => {
            const fieldName =
              `attributes.${facet.key}` as FieldPath<VariantInput>;
            const message = errors.attributes?.[facet.key]?.message;

            if (facet.type === "boolean") {
              return (
                <div key={facet.key} className="col-md-6">
                  <span className="form-label d-block">
                    {facet.label}
                    {facet.required ? " *" : ""}
                  </span>
                  <label className="form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      {...register(fieldName)}
                    />
                    <span className="form-check-label">Yes</span>
                  </label>
                  {message && (
                    <p className="invalid-feedback d-block mb-0" role="alert">
                      {message}
                    </p>
                  )}
                </div>
              );
            }

            return (
              <div key={facet.key} className="col-md-6">
                <label className="form-label" htmlFor={`facet-${facet.key}`}>
                  {facet.label}
                  {facet.required ? " *" : ""}
                </label>
                {facet.type === "select" ? (
                  <select
                    id={`facet-${facet.key}`}
                    className="form-select"
                    {...register(fieldName)}
                  >
                    <option value="">Choose {facet.label.toLowerCase()}</option>
                    {facet.options.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    id={`facet-${facet.key}`}
                    type={facet.type === "number" ? "number" : "text"}
                    min={facet.type === "number" ? facet.min : undefined}
                    max={
                      facet.type === "number"
                        ? facet.max
                        : facet.type === "text"
                          ? facet.maxLength
                          : undefined
                    }
                    {...register(
                      fieldName,
                      facet.type === "number" ? { valueAsNumber: true } : {},
                    )}
                  />
                )}
                {message && (
                  <p className="invalid-feedback d-block mb-0" role="alert">
                    {message}
                  </p>
                )}
              </div>
            );
          })}

          {error && (
            <p className="alert alert-danger col-12 mb-0" role="alert">
              {error}
            </p>
          )}

          <div className="col-12 d-flex gap-2">
            <Button
              type="submit"
              disabled={submitting || products.length === 0}
            >
              {submitting ? "Saving..." : "Create variant"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={onCancel}
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
