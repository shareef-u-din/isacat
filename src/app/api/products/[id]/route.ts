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
type ProductRouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: ProductRouteContext) {
  const access = await authorizeCatalogRequest("product");
  if (access.response) {
    return access.response;
  }

  const { id } = await params;
  const product = await productService.getById(id);
  if (!product) {
    return NextResponse.json(
      { message: "Product not found." },
      { status: 404, headers: noStore },
    );
  }
  return NextResponse.json({ product }, { headers: noStore });
}

export async function PUT(request: Request, { params }: ProductRouteContext) {
  const access = await authorizeCatalogRequest("product", true);
  if (access.response) {
    return access.response;
  }

  const { id } = await params;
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
    const product = await productService.update(id, input.data);
    if (!product) {
      return NextResponse.json(
        { message: "Product not found." },
        { status: 404, headers: noStore },
      );
    }
    return NextResponse.json({ product }, { headers: noStore });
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

export async function DELETE(
  _request: Request,
  { params }: ProductRouteContext,
) {
  const access = await authorizeCatalogRequest("product", true);
  if (access.response) {
    return access.response;
  }

  const { id } = await params;
  let deleted: boolean;
  try {
    deleted = await productService.delete(id);
  } catch (error) {
    if (error instanceof CatalogRuleError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status, headers: noStore },
      );
    }
    throw error;
  }
  if (!deleted) {
    return NextResponse.json(
      { message: "Product not found." },
      { status: 404, headers: noStore },
    );
  }
  return new NextResponse(null, { status: 204, headers: noStore });
}
