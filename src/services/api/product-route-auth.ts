import { NextResponse } from "next/server";
import type { AuthUser } from "@/features/auth/auth-schema";
import { getSessionUser } from "@/lib/server-session";

type CatalogResource =
  "product" | "bundle" | "family" | "facet" | "variant" | "commerce";

const resourceNames: Record<CatalogResource, string> = {
  product: "products",
  bundle: "bundles",
  family: "families",
  facet: "facets",
  variant: "variants",
  commerce: "catalog configuration",
};

type CatalogAccessResult =
  | { user: AuthUser; response?: never }
  | { user?: never; response: NextResponse };

export async function authorizeCatalogRequest(
  resource: CatalogResource,
  canWrite = false,
): Promise<CatalogAccessResult> {
  const user = await getSessionUser();
  if (!user) {
    return {
      response: NextResponse.json(
        { message: `Sign in to access ${resourceNames[resource]}.` },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  if (canWrite && user.role === "analyst") {
    return {
      response: NextResponse.json(
        { message: `Analysts have read-only ${resource} access.` },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  return { user };
}
