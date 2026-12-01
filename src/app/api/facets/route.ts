import { NextResponse } from "next/server";
import { authorizeCatalogRequest } from "@/services/api/product-route-auth";
import { facetService } from "@/services/facet-service";

export async function GET() {
  const access = await authorizeCatalogRequest("facet");
  if (access.response) {
    return access.response;
  }

  const facets = await facetService.list();
  return NextResponse.json(
    { facets },
    { headers: { "Cache-Control": "no-store" } },
  );
}
