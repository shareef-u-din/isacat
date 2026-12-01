import { NextResponse } from "next/server";
import { authorizeCatalogRequest } from "@/services/api/product-route-auth";
import { commerceNoStore } from "@/services/api/commerce-route";
import { commerceService } from "@/services/commerce-service";

export async function GET() {
  const access = await authorizeCatalogRequest("commerce");
  if (access.response) return access.response;
  return NextResponse.json(await commerceService.snapshot(), {
    headers: commerceNoStore,
  });
}
