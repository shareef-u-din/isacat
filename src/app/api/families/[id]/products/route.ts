import { NextResponse } from "next/server";
import { familyAssignmentSchema } from "@/features/families/family-schema";
import { authorizeCatalogRequest } from "@/services/api/product-route-auth";
import { FamilyNotFoundError, familyService } from "@/services/family-service";

type FamilyProductsRouteContext = { params: Promise<{ id: string }> };
const noStore = { "Cache-Control": "no-store" };

export async function POST(
  request: Request,
  { params }: FamilyProductsRouteContext,
) {
  const access = await authorizeCatalogRequest("family", true);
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

  const assignment = familyAssignmentSchema.safeParse(body);
  if (!assignment.success) {
    return NextResponse.json(
      { message: "Choose a product to assign." },
      { status: 400, headers: noStore },
    );
  }

  const { id: familyId } = await params;
  try {
    const product = await familyService.assignProduct(
      familyId,
      assignment.data.productId,
    );
    if (!product) {
      return NextResponse.json(
        { message: "Product not found." },
        { status: 404, headers: noStore },
      );
    }
    return NextResponse.json({ product }, { headers: noStore });
  } catch (error) {
    if (error instanceof FamilyNotFoundError) {
      return NextResponse.json(
        { message: error.message },
        { status: 404, headers: noStore },
      );
    }
    throw error;
  }
}
