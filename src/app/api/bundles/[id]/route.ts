import { NextResponse } from "next/server";
import { bundleInputSchema } from "@/features/bundles/bundle-schema";
import { CatalogRuleError } from "@/features/commerce/commerce-rules";
import { authorizeCatalogRequest } from "@/services/api/product-route-auth";
import {
  bundleService,
  DuplicateBundleSkuError,
  UnknownBundleProductsError,
} from "@/services/bundle-service";

const noStore = { "Cache-Control": "no-store" };
type BundleRouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: BundleRouteContext) {
  const access = await authorizeCatalogRequest("bundle");
  if (access.response) {
    return access.response;
  }

  const { id } = await params;
  const bundle = await bundleService.getById(id);
  if (!bundle) {
    return NextResponse.json(
      { message: "Bundle not found." },
      { status: 404, headers: noStore },
    );
  }
  return NextResponse.json({ bundle }, { headers: noStore });
}

export async function PUT(request: Request, { params }: BundleRouteContext) {
  const access = await authorizeCatalogRequest("bundle", true);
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

  const input = bundleInputSchema.safeParse(body);
  if (!input.success) {
    return NextResponse.json(
      { message: input.error.issues[0]?.message ?? "Check the bundle fields." },
      { status: 400, headers: noStore },
    );
  }

  try {
    const bundle = await bundleService.update(id, input.data);
    if (!bundle) {
      return NextResponse.json(
        { message: "Bundle not found." },
        { status: 404, headers: noStore },
      );
    }
    return NextResponse.json({ bundle }, { headers: noStore });
  } catch (error) {
    if (error instanceof DuplicateBundleSkuError) {
      return NextResponse.json(
        { message: error.message },
        { status: 409, headers: noStore },
      );
    }
    if (error instanceof UnknownBundleProductsError) {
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
  { params }: BundleRouteContext,
) {
  const access = await authorizeCatalogRequest("bundle", true);
  if (access.response) {
    return access.response;
  }

  const { id } = await params;
  let deleted: boolean;
  try {
    deleted = await bundleService.delete(id);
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
      { message: "Bundle not found." },
      { status: 404, headers: noStore },
    );
  }
  return new NextResponse(null, { status: 204, headers: noStore });
}
