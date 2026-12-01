import { NextResponse } from "next/server";
import { authorizeCatalogRequest } from "@/services/api/product-route-auth";
import { CatalogRuleError } from "@/features/commerce/commerce-rules";
import {
  FamilyNotFoundError,
  familyService,
  ProductNotAssignedToFamilyError,
} from "@/services/family-service";

type FamilyProductRouteContext = {
  params: Promise<{ id: string; productId: string }>;
};
const noStore = { "Cache-Control": "no-store" };

export async function DELETE(
  _request: Request,
  { params }: FamilyProductRouteContext,
) {
  const access = await authorizeCatalogRequest("family", true);
  if (access.response) {
    return access.response;
  }

  const { id: familyId, productId } = await params;
  try {
    const product = await familyService.removeProduct(familyId, productId);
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
    if (error instanceof FamilyNotFoundError) {
      return NextResponse.json(
        { message: error.message },
        { status: 404, headers: noStore },
      );
    }
    if (error instanceof ProductNotAssignedToFamilyError) {
      return NextResponse.json(
        { message: error.message },
        { status: 409, headers: noStore },
      );
    }
    throw error;
  }
}
