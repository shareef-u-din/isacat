import { NextResponse } from "next/server";
import { authorizeCatalogRequest } from "@/services/api/product-route-auth";
import { familyService } from "@/services/family-service";
import { handleFamilyWrite } from "@/services/api/family-route";

export async function POST(request: Request) {
  return handleFamilyWrite(request);
}

export async function GET() {
  const access = await authorizeCatalogRequest("family");
  if (access.response) {
    return access.response;
  }

  const families = await familyService.list();
  return NextResponse.json(
    { families },
    { headers: { "Cache-Control": "no-store" } },
  );
}
