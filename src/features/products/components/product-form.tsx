"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  productInputSchema,
  PRODUCT_STATUSES,
  type Product,
  type ProductInput,
  type ValidatedProductInput,
} from "@/features/products/product-schema";
import type { ProductFamily } from "@/features/families/family-schema";
import { MARKET_CODES } from "@/features/markets/market-schema";

export function ProductForm({
  product,
  families,
  initialFamilyId,
  submitting,
  error,
  onSubmit,
  onCancel,
}: {
  product: Product | null;
  families: ProductFamily[];
  initialFamilyId?: string;
  submitting: boolean;
  error: string | null;
  onSubmit: (input: ProductInput) => Promise<void>;
  onCancel: () => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProductInput, unknown, ValidatedProductInput>({
    resolver: zodResolver(productInputSchema),
    defaultValues: {
      sku: product?.sku ?? "",
      name: product?.name ?? "",
      description: product?.description ?? "",
      productType: "Product",
      familyId: product?.familyId ?? initialFamilyId ?? "",
      status: product?.status ?? "draft",
      facetKeys: product?.facetKeys ?? [],
      marketCodes: product?.marketCodes ?? [...MARKET_CODES],
    },
  });
  return (
    <form
      className="card card-body workspace-card mb-4"
      onSubmit={handleSubmit(onSubmit)}
      noValidate
    >
      <h2 className="h5">{product ? "Product details" : "Create product"}</h2>
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <fieldset disabled={submitting}>
        <div className="row g-3">
          <div className="col-md-6">
            <label className="form-label" htmlFor="product-sku">
              SKU
            </label>
            <input
              id="product-sku"
              className="form-control"
              {...register("sku")}
              aria-invalid={Boolean(errors.sku)}
            />
            {errors.sku && (
              <p className="text-danger small">{errors.sku.message}</p>
            )}
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="product-name">
              Name
            </label>
            <input
              id="product-name"
              className="form-control"
              {...register("name")}
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name && (
              <p className="text-danger small">{errors.name.message}</p>
            )}
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="product-family">
              Product family
            </label>
            <select
              id="product-family"
              className="form-select"
              {...register("familyId")}
              aria-invalid={Boolean(errors.familyId)}
            >
              <option value="">Choose a family first</option>
              {families.map((family) => (
                <option key={family.id} value={family.id}>
                  {family.name}
                </option>
              ))}
            </select>
            {errors.familyId && (
              <p className="text-danger small">{errors.familyId.message}</p>
            )}
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="product-status">
              Status
            </label>
            <select
              id="product-status"
              className="form-select"
              {...register("status")}
            >
              {PRODUCT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
          <div className="col-12">
            <label className="form-label" htmlFor="product-description">
              Description
            </label>
            <textarea
              id="product-description"
              className="form-control"
              rows={4}
              {...register("description")}
            />
            {errors.description && (
              <p className="text-danger small">{errors.description.message}</p>
            )}
          </div>
        </div>
        <div className="d-flex gap-2 mt-3">
          <Button type="submit">
            {submitting
              ? "Saving..."
              : product
                ? "Save changes"
                : "Create product"}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Back to products
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
