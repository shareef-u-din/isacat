"use client";

import { useEffect, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VariantForm } from "@/features/variants/components/variant-form";
import type { FacetDefinition } from "@/features/facets/facet-schema";
import type {
  ProductVariant,
  VariantInput,
} from "@/features/variants/variant-schema";
import { facetServiceClient } from "@/services/api/facet-client";
import { variantServiceClient } from "@/services/api/variant-client";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  fetchProducts,
  selectAllProducts,
  selectProductsError,
  selectProductsRequestStatus,
} from "@/store/slices/products-slice";

export function VariantsWorkspace({ canEdit }: { canEdit: boolean }) {
  const dispatch = useAppDispatch();
  const products = useAppSelector(selectAllProducts);
  const productError = useAppSelector(selectProductsError);
  const productStatus = useAppSelector(selectProductsRequestStatus);
  const [facets, setFacets] = useState<FacetDefinition[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.all([facetServiceClient.list(), variantServiceClient.list()])
      .then(([facetResults, variantResults]) => {
        if (active) {
          setFacets(facetResults);
          setVariants(variantResults);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load variants and facets.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    void dispatch(fetchProducts());
    return () => {
      active = false;
    };
  }, [dispatch, retryCount]);

  const productNames = new Map(
    products.map((product) => [product.id, product.name]),
  );

  async function createVariant(input: VariantInput) {
    setSubmitting(true);
    setFormError(null);
    try {
      const variant = await variantServiceClient.create(input);
      setVariants((current) => [variant, ...current]);
      setFormOpen(false);
    } catch (cause) {
      setFormError(
        cause instanceof Error ? cause.message : "Unable to create variant.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container-fluid">
      <header className="d-flex flex-column flex-sm-row align-items-sm-end justify-content-between gap-3 mb-4">
        <div>
          <p className="section-eyebrow mb-2">Catalog configuration</p>
          <h1 className="h2 mb-2">Variants</h1>
          <p className="text-secondary mb-0">
            Create SKU-level product variants using the configured facet fields.
          </p>
        </div>
        <div className="d-flex gap-2">
          <Button
            size="icon"
            variant="outline"
            aria-label="Refresh variants"
            disabled={loading}
            onClick={() => setRetryCount((current) => current + 1)}
          >
            <RefreshCw aria-hidden="true" />
          </Button>
          {canEdit && (
            <Button
              disabled={
                loading ||
                productStatus !== "succeeded" ||
                products.length === 0 ||
                error !== null
              }
              onClick={() => {
                setFormError(null);
                setFormOpen(true);
              }}
            >
              <Plus aria-hidden="true" />
              Create variant
            </Button>
          )}
        </div>
      </header>

      {(error || productError) && (
        <p className="alert alert-danger" role="alert">
          {error || productError}
        </p>
      )}

      {formOpen && (
        <VariantForm
          key="new-variant"
          facets={facets}
          products={products}
          error={formError}
          submitting={submitting}
          onCancel={() => setFormOpen(false)}
          onSubmit={createVariant}
        />
      )}

      <section className="card workspace-card overflow-hidden">
        <div className="card-header bg-white">
          <h2 className="h5 mb-1">Variant catalog</h2>
          <p className="small text-secondary mb-0">
            {variants.length} variant{variants.length === 1 ? "" : "s"}
          </p>
        </div>
        {loading ? (
          <p
            className="card-body text-center text-secondary mb-0"
            role="status"
          >
            Loading variant data...
          </p>
        ) : variants.length === 0 ? (
          <p className="card-body text-center text-secondary mb-0">
            No variants are available yet.
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light text-uppercase small">
                <tr>
                  <th scope="col">Variant SKU</th>
                  <th scope="col">Product</th>
                  <th scope="col">Facet values</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((variant) => (
                  <tr key={variant.id}>
                    <td className="fw-semibold">{variant.sku}</td>
                    <td>
                      {productNames.get(variant.productId) ?? "Unknown product"}
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-2">
                        {Object.entries(variant.attributes).map(
                          ([key, value]) => {
                            const facet = facets.find(
                              (definition) => definition.key === key,
                            );
                            return (
                              <span key={key} className="badge text-bg-light">
                                {facet?.label ?? key}: {String(value)}
                              </span>
                            );
                          },
                        )}
                      </div>
                    </td>
                    <td>
                      <span className="badge text-bg-secondary text-capitalize">
                        {variant.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
