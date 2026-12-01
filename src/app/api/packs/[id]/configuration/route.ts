import { NextResponse } from "next/server";
import { packConfigurationSchema } from "@/features/packs/pack-schema";
import { createPackQuote } from "@/features/packs/pack-pricing";
import { CatalogRuleError } from "@/features/commerce/commerce-rules";
import { authorizeCatalogRequest } from "@/services/api/product-route-auth";
import { commerceService } from "@/services/commerce-service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const access = await authorizeCatalogRequest("commerce");
  if (access.response) return access.response;
  const headers = { "Cache-Control": "no-store" };
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid request body." },
      { status: 400, headers },
    );
  }
  const parsed = packConfigurationSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { message: "Check the market, date, and group selections." },
      { status: 400, headers },
    );
  try {
    const { id } = await params;
    const quote = createPackQuote(
      await commerceService.snapshot(),
      id,
      parsed.data,
    );
    return NextResponse.json({ quote }, { headers });
  } catch (error) {
    if (error instanceof CatalogRuleError)
      return NextResponse.json(
        { message: error.message },
        { status: error.status, headers },
      );
    throw error;
  }
}
