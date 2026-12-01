"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Search, SquarePen, Trash2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  productStatusFilterSchema,
  type Product,
  type ProductStatusFilter,
} from "@/features/products/product-schema";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  deleteProduct,
  fetchProducts,
  selectFilteredProducts,
  selectProductsError,
  selectProductsRequestStatus,
} from "@/store/slices/products-slice";

const PAGE_SIZE = 8;

export function ProductsWorkspace({ canEdit }: { canEdit: boolean }) {
  const dispatch = useAppDispatch();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ProductStatusFilter>("all");
  const [page, setPage] = useState(1);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const products = useAppSelector((state) =>
    selectFilteredProducts(state, search, status),
  );
  const requestStatus = useAppSelector(selectProductsRequestStatus);
  const loadError = useAppSelector(selectProductsError);
  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const pageProducts = products.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    void dispatch(fetchProducts());
  }, [dispatch]);

  useEffect(() => {
    setPage(1);
  }, [search, status]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  async function removeProduct(product: Product) {
    if (
      !window.confirm(
        `Delete ${product.name} (${product.sku})? This cannot be undone.`,
      )
    ) {
      return;
    }

    setMutationError(null);
    try {
      await dispatch(deleteProduct(product.id)).unwrap();
    } catch (error) {
      setMutationError(
        typeof error === "string" ? error : "Unable to delete this product.",
      );
    }
  }

  const isLoading = requestStatus === "idle" || requestStatus === "loading";

  return (
    <div className="container-fluid">
      <header className="d-flex flex-column flex-sm-row align-items-sm-end justify-content-between gap-3 mb-4">
        <div>
          <p className="section-eyebrow mb-2">Catalog management</p>
          <h1 className="h2 mb-2">Products</h1>
          <p className="text-secondary mb-0">
            Search, review, and manage catalog product records.
          </p>
        </div>
        {canEdit && (
          <Link className="btn btn-primary" href="/products/new">
            Create product
          </Link>
        )}
      </header>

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
              aria-label="Search products"
              placeholder="Search name, SKU, or description"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
            />
          </div>
          <label className="d-flex align-items-center gap-2 small text-secondary">
            Status
            <select
              className="form-select form-select-sm"
              value={status}
              onChange={(event) => {
                const parsed = productStatusFilterSchema.safeParse(
                  event.currentTarget.value,
                );
                if (parsed.success) {
                  setStatus(parsed.data);
                }
              }}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </label>
        </div>

        {mutationError && (
          <p className="alert alert-danger rounded-0 mb-0" role="alert">
            {mutationError}
          </p>
        )}

        {loadError && (
          <div className="alert alert-danger rounded-0 mb-0 d-flex flex-wrap align-items-center justify-content-between gap-3">
            <p className="mb-0" role="alert">
              {loadError}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void dispatch(fetchProducts())}
            >
              Retry
            </Button>
          </div>
        )}

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light text-uppercase small">
              <tr>
                <th scope="col">Product</th>
                <th scope="col">Family</th>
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
                    colSpan={canEdit ? 5 : 4}
                    role="status"
                  >
                    Loading products...
                  </td>
                </tr>
              ) : pageProducts.length === 0 ? (
                <tr>
                  <td
                    className="py-5 text-center text-secondary"
                    colSpan={canEdit ? 5 : 4}
                  >
                    No products match your search.
                  </td>
                </tr>
              ) : (
                pageProducts.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <Link
                        className="fw-semibold link-dark link-underline-opacity-0 link-underline-opacity-75-hover"
                        href={`/products/${encodeURIComponent(product.id)}`}
                      >
                        {product.name}
                      </Link>
                      <p className="small text-secondary mb-0 mt-1">
                        {product.sku}
                      </p>
                    </td>
                    <td className="text-secondary">{product.familyId}</td>
                    <td>
                      <span
                        className={`badge ${product.status === "active" ? "text-bg-success" : product.status === "draft" ? "text-bg-warning" : "text-bg-secondary"}`}
                      >
                        {product.status}
                      </span>
                    </td>
                    <td className="text-secondary">
                      <time dateTime={product.updatedAt}>
                        {product.updatedAt.slice(0, 10)}
                      </time>
                    </td>
                    {canEdit && (
                      <td>
                        <div className="d-flex justify-content-end gap-1">
                          <Link
                            href={`/products/${encodeURIComponent(product.id)}`}
                            className="btn btn-light btn-icon"
                            aria-label={`Edit ${product.name}`}
                          >
                            <SquarePen aria-hidden="true" />
                          </Link>
                          <Button
                            aria-label={`Delete ${product.name}`}
                            size="icon"
                            variant="ghost"
                            onClick={() => void removeProduct(product)}
                          >
                            <Trash2 aria-hidden="true" />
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
            {products.length === 0
              ? "0 products"
              : `${(page - 1) * PAGE_SIZE + 1}–${Math.min(
                  page * PAGE_SIZE,
                  products.length,
                )} of ${products.length} products`}
          </p>
          <div className="d-flex align-items-center gap-2">
            <Button
              aria-label="Previous page"
              size="icon"
              variant="outline"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((current) => current - 1)}
            >
              <ArrowUp aria-hidden="true" className="rotate-[-90deg]" />
            </Button>
            <span className="text-center small text-secondary">
              Page {page} of {totalPages}
            </span>
            <Button
              aria-label="Next page"
              size="icon"
              variant="outline"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((current) => current + 1)}
            >
              <ArrowDown aria-hidden="true" className="rotate-[-90deg]" />
            </Button>
          </div>
        </footer>
      </section>
    </div>
  );
}
