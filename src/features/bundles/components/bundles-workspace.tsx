"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  PackagePlus,
  Search,
  SquarePen,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BundleForm } from "@/features/bundles/components/bundle-form";
import type { Bundle, BundleInput } from "@/features/bundles/bundle-schema";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  createBundle,
  deleteBundle,
  fetchBundles,
  selectAllBundles,
  selectBundlesError,
  selectBundlesRequestStatus,
  updateBundle,
} from "@/store/slices/bundles-slice";
import {
  fetchProducts,
  selectAllProducts,
  selectProductsError,
  selectProductsRequestStatus,
} from "@/store/slices/products-slice";

const PAGE_SIZE = 8;

export function BundlesWorkspace({ canEdit }: { canEdit: boolean }) {
  const dispatch = useAppDispatch();
  const bundles = useAppSelector(selectAllBundles);
  const bundleStatus = useAppSelector(selectBundlesRequestStatus);
  const bundleError = useAppSelector(selectBundlesError);
  const products = useAppSelector(selectAllProducts);
  const productStatus = useAppSelector(selectProductsRequestStatus);
  const productError = useAppSelector(selectProductsError);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [formBundle, setFormBundle] = useState<Bundle | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void dispatch(fetchBundles());
    void dispatch(fetchProducts());
  }, [dispatch]);

  const filteredBundles = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return bundles;
    }
    return bundles.filter(
      (bundle) =>
        bundle.name.toLowerCase().includes(query) ||
        bundle.sku.toLowerCase().includes(query),
    );
  }, [bundles, search]);

  const totalPages = Math.max(1, Math.ceil(filteredBundles.length / PAGE_SIZE));
  const pageBundles = filteredBundles.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );
  const productsLoading =
    productStatus === "idle" || productStatus === "loading";
  const isLoading = bundleStatus === "idle" || bundleStatus === "loading";

  useEffect(() => {
    setPage(1);
  }, [search]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  function openCreateForm() {
    setFormBundle(null);
    setFormError(null);
    setFormOpen(true);
  }

  function openEditForm(bundle: Bundle) {
    setFormBundle(bundle);
    setFormError(null);
    setFormOpen(true);
  }

  async function saveBundle(input: BundleInput) {
    setSubmitting(true);
    setFormError(null);
    try {
      if (formBundle) {
        await dispatch(updateBundle({ id: formBundle.id, input })).unwrap();
      } else {
        await dispatch(createBundle(input)).unwrap();
      }
      setFormOpen(false);
      setFormBundle(null);
    } catch (error) {
      setFormError(
        typeof error === "string" ? error : "Unable to save this bundle.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function removeBundle(bundle: Bundle) {
    if (
      !window.confirm(
        `Delete ${bundle.name} (${bundle.sku})? This cannot be undone.`,
      )
    ) {
      return;
    }

    setMutationError(null);
    try {
      await dispatch(deleteBundle(bundle.id)).unwrap();
    } catch (error) {
      setMutationError(
        typeof error === "string" ? error : "Unable to delete this bundle.",
      );
    }
  }

  return (
    <div className="container-fluid">
      <header className="d-flex flex-column flex-sm-row align-items-sm-end justify-content-between gap-3 mb-4">
        <div>
          <p className="section-eyebrow mb-2">Catalog composition</p>
          <h1 className="h2 mb-2">Bundles</h1>
          <p className="text-secondary mb-0">
            Build non-configurable packs with fixed product quantities and
            market SKUs.
          </p>
        </div>
        {canEdit && (
          <Button
            disabled={productsLoading || products.length === 0}
            onClick={openCreateForm}
          >
            <PackagePlus aria-hidden="true" size={17} />
            Create bundle
          </Button>
        )}
      </header>

      {productError && (
        <p className="alert alert-warning" role="alert">
          Products could not be loaded: {productError}
        </p>
      )}

      {formOpen && (
        <BundleForm
          key={formBundle?.id ?? "new-bundle"}
          bundle={formBundle}
          products={products}
          submitting={submitting}
          error={formError}
          onCancel={() => setFormOpen(false)}
          onSubmit={saveBundle}
        />
      )}

      <section className="card workspace-card overflow-hidden">
        <div className="card-header bg-white d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3 p-3">
          <div className="input-group w-100" style={{ maxWidth: "28rem" }}>
            <span className="input-group-text bg-white">
              <Search
                aria-hidden="true"
                className="product-search-icon"
                size={16}
              />
            </span>
            <Input
              aria-label="Search bundles"
              placeholder="Search bundle name or SKU"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
            />
          </div>
          <span className="small text-secondary">
            {bundles.length} bundle{bundles.length === 1 ? "" : "s"}
          </span>
        </div>

        {mutationError && (
          <p className="alert alert-danger rounded-0 mb-0" role="alert">
            {mutationError}
          </p>
        )}

        {bundleError && (
          <div className="alert alert-danger rounded-0 mb-0 d-flex flex-wrap align-items-center justify-content-between gap-3">
            <p className="mb-0" role="alert">
              {bundleError}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void dispatch(fetchBundles())}
            >
              Retry
            </Button>
          </div>
        )}

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light text-uppercase small">
              <tr>
                <th scope="col">Bundle</th>
                <th scope="col">Products</th>
                <th scope="col">Markets</th>
                <th scope="col">Status</th>
                <th scope="col">Updated</th>
                {canEdit && (
                  <th scope="col" className="text-end">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td
                    className="py-5 text-center text-secondary"
                    colSpan={canEdit ? 6 : 5}
                    role="status"
                  >
                    Loading bundles...
                  </td>
                </tr>
              ) : pageBundles.length === 0 ? (
                <tr>
                  <td
                    className="py-5 text-center text-secondary"
                    colSpan={canEdit ? 6 : 5}
                  >
                    No bundles match your search.
                  </td>
                </tr>
              ) : (
                pageBundles.map((bundle) => (
                  <tr key={bundle.id}>
                    <td>
                      <p className="fw-semibold mb-0">{bundle.name}</p>
                      <p className="small text-secondary mb-0 mt-1">
                        {bundle.sku}
                      </p>
                      <details className="small mt-2">
                        <summary>Fixed contents</summary>
                        <ul className="mt-2 mb-1">
                          {bundle.items.map((item) => (
                            <li key={item.id}>
                              {products.find(
                                (product) => product.id === item.productId,
                              )?.name ?? item.productId}{" "}
                              × {item.quantity}
                            </li>
                          ))}
                        </ul>
                        {bundle.markets.map((market) => (
                          <div key={market.id}>
                            {market.marketCode}: {market.sku} /{" "}
                            {market.currency} (
                            {market.enabled ? "enabled" : "disabled"})
                          </div>
                        ))}
                      </details>
                    </td>
                    <td>{bundle.items.length} products</td>
                    <td>{bundle.markets.length}</td>
                    <td>
                      <span
                        className={`badge ${bundle.status === "active" ? "text-bg-success" : "text-bg-warning"}`}
                      >
                        {bundle.status}
                      </span>
                    </td>
                    <td className="text-secondary">
                      <time dateTime={bundle.updatedAt}>
                        {bundle.updatedAt.slice(0, 10)}
                      </time>
                    </td>
                    {canEdit && (
                      <td>
                        <div className="d-flex justify-content-end gap-1">
                          <Button
                            type="button"
                            aria-label={`Edit ${bundle.name}`}
                            size="icon"
                            variant="ghost"
                            onClick={() => openEditForm(bundle)}
                          >
                            <SquarePen aria-hidden="true" size={16} />
                          </Button>
                          <Button
                            type="button"
                            aria-label={`Delete ${bundle.name}`}
                            size="icon"
                            variant="ghost"
                            onClick={() => void removeBundle(bundle)}
                          >
                            <Trash2 aria-hidden="true" size={16} />
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <footer className="card-footer bg-white d-flex flex-wrap align-items-center justify-content-between gap-3 small">
          <p className="text-secondary mb-0">
            {filteredBundles.length === 0
              ? "0 bundles"
              : `${(page - 1) * PAGE_SIZE + 1}–${Math.min(
                  page * PAGE_SIZE,
                  filteredBundles.length,
                )} of ${filteredBundles.length} bundles`}
          </p>
          <div className="d-flex align-items-center gap-2">
            <Button
              type="button"
              aria-label="Previous page"
              size="icon"
              variant="outline"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((current) => current - 1)}
            >
              <ChevronLeft aria-hidden="true" size={16} />
            </Button>
            <span className="text-center small text-secondary">
              Page {page} of {totalPages}
            </span>
            <Button
              type="button"
              aria-label="Next page"
              size="icon"
              variant="outline"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((current) => current + 1)}
            >
              <ChevronRight aria-hidden="true" size={16} />
            </Button>
          </div>
        </footer>
      </section>
    </div>
  );
}
