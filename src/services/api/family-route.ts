import { NextResponse } from "next/server";
import { familyInputSchema } from "@/features/families/family-schema";
import { CatalogRuleError } from "@/features/commerce/commerce-rules";
import { authorizeCatalogRequest } from "@/services/api/product-route-auth";
import { familyService } from "@/services/family-service";

export async function handleFamilyWrite(request: Request, id?: string) {
  const access = await authorizeCatalogRequest("family", true);
  if (access.response) return access.response;
  const headers = { "Cache-Control": "no-store" };
  try {
    if (request.method === "DELETE" && id) {
      if (!(await familyService.delete(id)))
        throw new CatalogRuleError("Family not found.", 404);
      return new NextResponse(null, { status: 204, headers });
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid request body." },
        { status: 400, headers },
      );
    }
    const parsed = familyInputSchema.safeParse(body);
    if (!parsed.success)
      return NextResponse.json(
        {
          message:
            parsed.error.issues[0]?.message ?? "Check the family fields.",
        },
        { status: 400, headers },
      );
    const family = await familyService.save(parsed.data, id);
    return NextResponse.json({ family }, { status: id ? 200 : 201, headers });
  } catch (error) {
    if (error instanceof CatalogRuleError)
      return NextResponse.json(
        { message: error.message },
        { status: error.status, headers },
      );
    throw error;
  }
}
