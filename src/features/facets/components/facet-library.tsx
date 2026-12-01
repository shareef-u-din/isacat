"use client";

import { useEffect, useState } from "react";
import { ListFilter } from "lucide-react";
import type { FacetDefinition } from "@/features/facets/facet-schema";
import { facetServiceClient } from "@/services/api/facet-client";

function facetSummary(facet: FacetDefinition) {
  if (facet.type === "select") {
    return facet.options.join(", ");
  }
  if (facet.type === "number") {
    return `Number${facet.min !== undefined ? ` · min ${facet.min}` : ""}${
      facet.max !== undefined ? ` · max ${facet.max}` : ""
    }`;
  }
  if (facet.type === "text") {
    return `Text · max ${facet.maxLength} characters`;
  }
  return "Boolean";
}

export function FacetLibrary() {
  const [facets, setFacets] = useState<FacetDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void facetServiceClient
      .list()
      .then((definitions) => {
        if (active) {
          setFacets(definitions);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load facet definitions.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [retryCount]);

  return (
    <div className="container-fluid">
      <header>
        <p className="section-eyebrow mb-2">Schema-driven attributes</p>
        <h1 className="h2">Facets</h1>
        <p className="text-secondary">
          These definitions control the fields and validation shown in the
          variant form. Link the relevant definitions to each product using the
          product editor; unassigned facets are not shown on its variants.
        </p>
      </header>

      {error && (
        <div className="alert alert-danger d-flex align-items-center justify-content-between gap-3">
          <p className="mb-0" role="alert">
            {error}
          </p>
          <button
            type="button"
            className="btn btn-sm btn-outline-danger"
            onClick={() => setRetryCount((current) => current + 1)}
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <p
          className="card workspace-card card-body text-center text-secondary"
          role="status"
        >
          Loading facet definitions...
        </p>
      ) : (
        <ul className="row g-3 list-unstyled">
          {facets.map((facet) => (
            <li key={facet.key} className="col-md-6">
              <article className="card workspace-card h-100">
                <div className="card-body">
                  <div className="d-flex align-items-start gap-3">
                    <span className="d-flex align-items-center justify-content-center rounded bg-success-subtle text-success p-2">
                      <ListFilter aria-hidden="true" size={16} />
                    </span>
                    <div className="min-w-0">
                      <h2 className="h5 mb-1">{facet.label}</h2>
                      <p className="font-monospace small text-secondary mb-0">
                        {facet.key}
                      </p>
                    </div>
                    <span className="badge text-bg-light text-capitalize ms-auto">
                      {facet.type}
                    </span>
                  </div>
                  <p className="mt-3 mb-2">{facetSummary(facet)}</p>
                  <p className="small text-secondary mb-0">
                    {facet.required ? "Required" : "Optional"}
                  </p>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
