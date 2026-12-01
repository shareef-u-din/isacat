"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  familyInputSchema,
  type ProductFamily,
} from "@/features/families/family-schema";
import { familyServiceClient } from "@/services/api/family-client";
import { FamilyTree } from "./family-tree";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  fetchProducts,
  selectAllProducts,
  selectProductsError,
  selectProductsRequestStatus,
} from "@/store/slices/products-slice";

export function FamiliesWorkspace({ canEdit }: { canEdit: boolean }) {
  const dispatch = useAppDispatch();
  const products = useAppSelector(selectAllProducts);
  const productError = useAppSelector(selectProductsError);
  const productStatus = useAppSelector(selectProductsRequestStatus);
  const [families, setFamilies] = useState<ProductFamily[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [editor, setEditor] = useState<{ family: ProductFamily | null } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [productId, setProductId] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void dispatch(fetchProducts());
    void familyServiceClient
      .list()
      .then((records) => {
        if (active) setFamilies(records);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : typeof cause === "string"
                ? cause
                : "Unable to load families.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dispatch, retry]);
  const selected =
    families.find((family) => family.id === selectedId) ?? families[0];
  const assigned = selected
    ? products.filter((product) => product.familyId === selected.id)
    : [];
  const productCounts = new Map<string, number>();
  for (const product of products) {
    productCounts.set(
      product.familyId,
      (productCounts.get(product.familyId) ?? 0) + 1,
    );
  }
  const isLoading =
    loading || productStatus === "idle" || productStatus === "loading";
  const loadError = error ?? productError;
  async function remove() {
    if (
      !selected ||
      !window.confirm(
        `Delete ${selected.name}? Child families and products must be moved first.`,
      )
    )
      return;
    setBusy(true);
    setError(null);
    try {
      await familyServiceClient.delete(selected.id);
      setRetry((value) => value + 1);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to delete family.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function move() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await familyServiceClient.assignProduct(selected.id, productId);
      await dispatch(fetchProducts()).unwrap();
      setProductId("");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : typeof cause === "string"
            ? cause
            : "Unable to move product.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="container-fluid">
      <header className="d-flex flex-wrap justify-content-between gap-3 mb-4">
        <div>
          <p className="section-eyebrow">Catalog foundation</p>
          <h1 className="h2">Product families</h1>
          <p className="text-secondary">
            Create families first, then products, configurable packs, and fixed
            bundles.
          </p>
        </div>
        {canEdit && (
          <Button
            disabled={isLoading || busy}
            onClick={() => setEditor({ family: null })}
          >
            Create family
          </Button>
        )}
      </header>
      {loadError && (
        <div className="alert alert-danger" role="alert">
          {loadError}{" "}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setRetry((value) => value + 1)}
          >
            Reload
          </Button>
        </div>
      )}
      {editor && (
        <FamilyForm
          key={editor.family?.id ?? "new"}
          family={editor.family}
          families={families}
          busy={busy}
          onCancel={() => setEditor(null)}
          onSave={async (input) => {
            setBusy(true);
            setError(null);
            try {
              const saved = await familyServiceClient.save(
                input,
                editor.family?.id,
              );
              setSelectedId(saved.id);
              setEditor(null);
              setRetry((value) => value + 1);
            } catch (cause) {
              setError(
                cause instanceof Error
                  ? cause.message
                  : "Unable to save family.",
              );
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
      {isLoading ? (
        <p role="status">Loading families...</p>
      ) : (
        <div className="row g-4">
          <section className="col-lg-4">
            <div className="card card-body">
              <h2 className="h5">Family hierarchy</h2>
              {families.length === 0 && (
                <p>Create a family before creating products.</p>
              )}
              <FamilyTree
                families={families}
                selectedFamilyId={selected?.id ?? null}
                productCounts={productCounts}
                onSelect={(id) => {
                  setSelectedId(id);
                  setProductId("");
                }}
              />
            </div>
          </section>
          <section className="col-lg-8">
            <div className="card card-body">
              {selected ? (
                <>
                  <div className="d-flex flex-wrap justify-content-between gap-2">
                    <h2 className="h4">{selected.name}</h2>
                    {canEdit && (
                      <div className="d-flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => setEditor({ family: selected })}
                        >
                          Edit family
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={busy}
                          onClick={() => void remove()}
                        >
                          Delete family
                        </Button>
                      </div>
                    )}
                  </div>
                  <p>{selected.description}</p>
                  {canEdit && (
                    <>
                      <Link
                        className="btn btn-primary align-self-start mb-3"
                        href={`/products/new?familyId=${encodeURIComponent(selected.id)}`}
                      >
                        Create product in this family
                      </Link>
                      <div className="d-flex flex-wrap gap-2 mb-3">
                        <label className="flex-grow-1">
                          Move an existing product here
                          <select
                            className="form-select"
                            value={productId}
                            onChange={(event) =>
                              setProductId(event.currentTarget.value)
                            }
                            disabled={busy}
                          >
                            <option value="">Choose a product</option>
                            {products
                              .filter(
                                (product) => product.familyId !== selected.id,
                              )
                              .map((product) => (
                                <option key={product.id} value={product.id}>
                                  {product.name} ({product.sku})
                                </option>
                              ))}
                          </select>
                        </label>
                        <Button
                          className="align-self-end"
                          disabled={!productId || busy}
                          onClick={() => void move()}
                        >
                          Move product
                        </Button>
                      </div>
                    </>
                  )}
                  <h3 className="h6">Products ({assigned.length})</h3>
                  <ul className="list-group">
                    {assigned.map((product) => (
                      <li key={product.id} className="list-group-item">
                        <Link
                          href={`/products/${encodeURIComponent(product.id)}`}
                        >
                          {product.name}
                        </Link>
                        <span className="small text-secondary ms-2">
                          {product.sku}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {assigned.length === 0 && (
                    <p className="text-secondary">
                      No products in this family.
                    </p>
                  )}
                </>
              ) : (
                <p>No families available.</p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function FamilyForm({
  family,
  families,
  busy,
  onSave,
  onCancel,
}: {
  family: ProductFamily | null;
  families: ProductFamily[];
  busy: boolean;
  onSave: (input: ReturnType<typeof familyInputSchema.parse>) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(family?.name ?? "");
  const [description, setDescription] = useState(family?.description ?? "");
  const [parentId, setParentId] = useState(family?.parentId ?? "");
  const [sortOrder, setSortOrder] = useState(family?.sortOrder ?? 0);
  const [error, setError] = useState<string | null>(null);
  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = familyInputSchema.safeParse({
      name,
      description,
      parentId: parentId || null,
      sortOrder,
    });
    if (!parsed.success) {
      setError(parsed.error.issues.map((issue) => issue.message).join(" "));
      return;
    }
    setError(null);
    void onSave(parsed.data);
  }
  return (
    <form className="card card-body mb-4" onSubmit={submit}>
      <h2 className="h5">{family ? "Edit family" : "Create family"}</h2>
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <fieldset disabled={busy}>
        <div className="row g-3">
          <label className="col-md-6">
            Name
            <input
              className="form-control"
              value={name}
              onChange={(event) => setName(event.currentTarget.value)}
              required
            />
          </label>
          <label className="col-md-6">
            Parent family
            <select
              className="form-select"
              value={parentId}
              onChange={(event) => setParentId(event.currentTarget.value)}
            >
              <option value="">Top-level family</option>
              {families
                .filter((entry) => entry.id !== family?.id)
                .map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="col-12">
            Description
            <textarea
              className="form-control"
              value={description}
              onChange={(event) => setDescription(event.currentTarget.value)}
            />
          </label>
          <label className="col-md-4">
            Sort order
            <input
              className="form-control"
              type="number"
              min={0}
              step={1}
              value={sortOrder}
              onChange={(event) =>
                setSortOrder(event.currentTarget.valueAsNumber)
              }
              required
            />
          </label>
        </div>
        <div className="d-flex gap-2 mt-3">
          <Button type="submit">Save family</Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
