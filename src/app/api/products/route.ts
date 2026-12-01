import { NextResponse } from "next/server";
import { productInputSchema } from "@/features/products/product-schema";
import { CatalogRuleError } from "@/features/commerce/commerce-rules";
import { authorizeCatalogRequest } from "@/services/api/product-route-auth";
import {
  DuplicateProductSkuError,
  productService,
  UnknownProductFamilyError,
} from "@/services/product-service";

const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  const access = await authorizeCatalogRequest("product");
  if (access.response) {
    return access.response;
  }

  const products = await productService.list();
  return NextResponse.json({ products }, { headers: noStore });
}

export async function POST(request: Request) {
  const access = await authorizeCatalogRequest("product", true);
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

  const input = productInputSchema.safeParse(body);
  if (!input.success) {
    return NextResponse.json(
      { message: "Check the product fields and try again." },
      { status: 400, headers: noStore },
    );
  }

  try {
    const product = await productService.create(input.data);
    return NextResponse.json({ product }, { status: 201, headers: noStore });
  } catch (error) {
    if (error instanceof CatalogRuleError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status, headers: noStore },
      );
    }
    if (error instanceof DuplicateProductSkuError) {
      return NextResponse.json(
        { message: error.message },
        { status: 409, headers: noStore },
      );
    }
    if (error instanceof UnknownProductFamilyError) {
      return NextResponse.json(
        { message: error.message },
        { status: 422, headers: noStore },
      );
    }
    throw error;
  }
}
