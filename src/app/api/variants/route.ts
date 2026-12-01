import { NextResponse } from "next/server";
import { authorizeCatalogRequest } from "@/services/api/product-route-auth";
import {
  DuplicateVariantSkuError,
  InvalidVariantInputError,
  UnknownVariantProductError,
  variantService,
} from "@/services/variant-service";

const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  const access = await authorizeCatalogRequest("variant");
  if (access.response) {
    return access.response;
  }

  const variants = await variantService.list();
  return NextResponse.json({ variants }, { headers: noStore });
}

export async function POST(request: Request) {
  const access = await authorizeCatalogRequest("variant", true);
  if (access.response) {
    return access.response;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request body." },
      { status: 400, headers: noStore },
    );
  }

  try {
    const variant = await variantService.create(body);
    return NextResponse.json({ variant }, { status: 201, headers: noStore });
  } catch (error) {
    if (error instanceof InvalidVariantInputError) {
      return NextResponse.json(
        { message: error.message },
        { status: 400, headers: noStore },
      );
    }
    if (error instanceof UnknownVariantProductError) {
      return NextResponse.json(
        { message: error.message },
        { status: 404, headers: noStore },
      );
    }
    if (error instanceof DuplicateVariantSkuError) {
      return NextResponse.json(
        { message: error.message },
        { status: 409, headers: noStore },
      );
    }
    throw error;
  }
}
