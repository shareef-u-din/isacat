import { NextResponse } from "next/server";
import { bundleInputSchema } from "@/features/bundles/bundle-schema";
import { authorizeCatalogRequest } from "@/services/api/product-route-auth";
import {
  bundleService,
  DuplicateBundleSkuError,
  UnknownBundleProductsError,
} from "@/services/bundle-service";

const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  const access = await authorizeCatalogRequest("bundle");
  if (access.response) {
    return access.response;
  }

  const bundles = await bundleService.list();
  return NextResponse.json({ bundles }, { headers: noStore });
}

export async function POST(request: Request) {
  const access = await authorizeCatalogRequest("bundle", true);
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

  const input = bundleInputSchema.safeParse(body);
  if (!input.success) {
    return NextResponse.json(
      { message: input.error.issues[0]?.message ?? "Check the bundle fields." },
      { status: 400, headers: noStore },
    );
  }

  try {
    const bundle = await bundleService.create(input.data);
    return NextResponse.json({ bundle }, { status: 201, headers: noStore });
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
