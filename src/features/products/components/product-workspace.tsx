"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ProductForm } from "./product-form";
import { CommerceWorkspace } from "@/features/commerce/components/commerce-workspace";
import { ProductPromotions } from "@/features/commerce/components/product-promotions";
import type { Product, ProductInput } from "@/features/products/product-schema";
import type { ProductFamily } from "@/features/families/family-schema";
import type { FacetDefinition } from "@/features/facets/facet-schema";
import { MARKETS } from "@/features/markets/market-schema";
import { useAppDispatch } from "@/store/hooks";
import { createProduct, updateProduct } from "@/store/slices/products-slice";

const TABS = [
  "Details",
  "Markets",
  "Price Cards",
  "Facets",
  "Promotions",
  "Availability",
] as const;
type ProductTab = (typeof TABS)[number];

export function ProductCreate({
  families,
  initialFamilyId,
}: {
  families: ProductFamily[];
  initialFamilyId?: string;
}) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="container-fluid">
      <h1 className="h2 mb-4">New product</h1>
      {families.length === 0 ? (
        <p className="alert alert-warning">
          Create a <Link href="/families">product family</Link> first.
        </p>
      ) : (
        <ProductForm
          product={null}
          families={families}
          initialFamilyId={initialFamilyId}
          submitting={busy}
          error={error}
          onCancel={() => router.push("/products")}
          onSubmit={async (input) => {
            setBusy(true);
            setError(null);
            try {
              const saved = await dispatch(createProduct(input)).unwrap();
              router.push(`/products/${encodeURIComponent(saved.id)}`);
            } catch (cause) {
              setError(
                typeof cause === "string" ? cause : "Unable to create product.",
              );
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
    </div>
  );
}

export function ProductWorkspace({
  initialProduct,
  families,
  facets,
  canEdit,
}: {
  initialProduct: Product;
  families: ProductFamily[];
  facets: FacetDefinition[];
  canEdit: boolean;
}) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [product, setProduct] = useState(initialProduct);
  const [tab, setTab] = useState<ProductTab>("Details");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  async function save(input: ProductInput) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      setProduct(
        await dispatch(updateProduct({ id: product.id, input })).unwrap(),
      );
      setNotice("Product saved.");
    } catch (cause) {
      setError(typeof cause === "string" ? cause : "Unable to save product.");
    } finally {
      setBusy(false);
    }
  }
  const target = { kind: "product" as const, id: product.id };
  return (
    <div className="container-fluid">
      <Link href="/products" className="btn btn-outline-secondary mb-3">
        Back to products
      </Link>
      <header className="mb-4">
        <p className="section-eyebrow">Product workspace</p>
        <h1 className="h2">{product.name}</h1>
        <p className="text-secondary">
          SKU: {product.sku} · Family:{" "}
          {families.find((family) => family.id === product.familyId)?.name} ·{" "}
          {product.status}
        </p>
      </header>
      <div
        className="nav nav-tabs flex-nowrap overflow-x-auto mb-4"
        role="tablist"
        aria-label="Product sections"
      >
        {TABS.map((name, index) => (
          <button
            key={name}
            type="button"
            className={`nav-link text-nowrap ${tab === name ? "active" : ""}`}
            id={`product-tab-${index}`}
            role="tab"
            aria-selected={tab === name}
            aria-controls={`product-panel-${index}`}
            tabIndex={tab === name ? 0 : -1}
            disabled={busy}
            onKeyDown={(event) => {
              let next: number;
              if (event.key === "ArrowRight") next = (index + 1) % TABS.length;
              else if (event.key === "ArrowLeft")
                next = (index + TABS.length - 1) % TABS.length;
              else if (event.key === "Home") next = 0;
              else if (event.key === "End") next = TABS.length - 1;
              else return;
              event.preventDefault();
              setTab(TABS[next]);
              setError(null);
              setNotice(null);
              document.getElementById(`product-tab-${next}`)?.focus();
            }}
            onClick={() => {
              setTab(name);
              setError(null);
              setNotice(null);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="alert alert-success" role="status">
          {notice}
        </p>
      )}
      <section
        role="tabpanel"
        id={`product-panel-${TABS.indexOf(tab)}`}
        aria-labelledby={`product-tab-${TABS.indexOf(tab)}`}
        tabIndex={0}
      >
        {tab === "Details" &&
          (canEdit ? (
            <ProductForm
              key={product.updatedAt}
              product={product}
              families={families}
              submitting={busy}
              error={null}
              onSubmit={save}
              onCancel={() => router.push("/products")}
            />
          ) : (
            <div className="card card-body">
              <h2 className="h5">Product details</h2>
              <p>{product.description || "No description provided."}</p>
              <dl>
                <dt>Product type</dt>
                <dd>{product.productType}</dd>
                <dt>Updated</dt>
                <dd>{product.updatedAt}</dd>
              </dl>
            </div>
          ))}
        {(tab === "Markets" || tab === "Facets") && (
          <ProductAssignments
            key={`${tab}-${product.updatedAt}`}
            product={product}
            facets={facets}
            section={tab}
            canEdit={canEdit}
            busy={busy}
            onSave={save}
          />
        )}
        {tab === "Price Cards" && (
          <CommerceWorkspace
            section="pricing"
            canEdit={canEdit}
            scopeTarget={target}
            embedded
          />
        )}
        {tab === "Promotions" && (
          <ProductPromotions productId={product.id} canEdit={canEdit} />
        )}
        {tab === "Availability" && (
          <CommerceWorkspace
            section="availability"
            canEdit={canEdit}
            scopeTarget={target}
            embedded
          />
        )}
      </section>
    </div>
  );
}

function ProductAssignments({
  product,
  facets,
  section,
  canEdit,
  busy,
  onSave,
}: {
  product: Product;
  facets: FacetDefinition[];
  section: "Markets" | "Facets";
  canEdit: boolean;
  busy: boolean;
  onSave: (input: ProductInput) => Promise<void>;
}) {
  const [marketCodes, setMarketCodes] = useState(product.marketCodes);
  const [facetKeys, setFacetKeys] = useState(product.facetKeys);
  return (
    <form
      className="card card-body"
      onSubmit={(event) => {
        event.preventDefault();
        void onSave({ ...product, marketCodes, facetKeys });
      }}
    >
      <h2 className="h5">
        {section === "Markets" ? "Available markets" : "Linked product facets"}
      </h2>
      <p className="small text-secondary">
        {section === "Markets"
          ? "Enable countries where this product can be sold. Dated exclusions are managed in Availability."
          : "Only linked facets can be used by this product's variants. Changes must preserve existing variants."}
      </p>
      <fieldset disabled={!canEdit || busy}>
        <legend className="visually-hidden">{section}</legend>
        {section === "Markets"
          ? MARKETS.map((market) => (
              <label key={market.code} className="form-check">
                <input
                  type="checkbox"
                  className="form-check-input"
                  checked={marketCodes.includes(market.code)}
                  onChange={(event) =>
                    setMarketCodes(
                      event.currentTarget.checked
                        ? [...marketCodes, market.code]
                        : marketCodes.filter((code) => code !== market.code),
                    )
                  }
                />
                {market.name} ({market.code} / {market.currency})
              </label>
            ))
          : facets.map((facet) => (
              <label key={facet.key} className="form-check">
                <input
                  type="checkbox"
                  className="form-check-input"
                  checked={facetKeys.includes(facet.key)}
                  onChange={(event) =>
                    setFacetKeys(
                      event.currentTarget.checked
                        ? [...facetKeys, facet.key]
                        : facetKeys.filter((key) => key !== facet.key),
                    )
                  }
                />
                {facet.label} ({facet.type}
                {facet.required ? ", required on variants" : ""})
              </label>
            ))}
        {canEdit && (
          <Button className="mt-3" type="submit">
            {busy ? "Saving..." : `Save ${section.toLowerCase()}`}
          </Button>
        )}
      </fieldset>
    </form>
  );
}
