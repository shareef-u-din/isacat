import { NextResponse } from "next/server";
import {
  commerceKindSchema,
  commerceMutationSchema,
} from "@/features/commerce/commerce-schema";
import { CatalogRuleError } from "@/features/commerce/commerce-rules";
import { authorizeCatalogRequest } from "@/services/api/product-route-auth";
import { commerceService } from "@/services/commerce-service";

export const commerceNoStore = { "Cache-Control": "no-store" };

export async function handleCommerceWrite(
  request: Request,
  kind: string,
  id?: string,
) {
  const access = await authorizeCatalogRequest("commerce", true);
  if (access.response) return access.response;
  const parsedKind = commerceKindSchema.safeParse(kind);
  if (!parsedKind.success) {
    return NextResponse.json(
      { message: "Unknown catalog configuration type." },
      { status: 404, headers: commerceNoStore },
    );
  }
  try {
    if (request.method === "DELETE" && id) {
      const records = commerceService.delete(parsedKind.data, id);
      return NextResponse.json({ records }, { headers: commerceNoStore });
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Invalid request body." },
        { status: 400, headers: commerceNoStore },
      );
    }
    const mutation = commerceMutationSchema.safeParse({
      kind: parsedKind.data,
      input: body,
    });
    if (!mutation.success) {
      return NextResponse.json(
        {
          message:
            mutation.error.issues[0]?.message ??
            "Check the catalog configuration fields.",
        },
        { status: 400, headers: commerceNoStore },
      );
    }
    const records = await commerceService.save(mutation.data, id);
    return NextResponse.json(
      { records },
      { status: id ? 200 : 201, headers: commerceNoStore },
    );
  } catch (error) {
    if (error instanceof CatalogRuleError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status, headers: commerceNoStore },
      );
    }
    throw error;
  }
}
