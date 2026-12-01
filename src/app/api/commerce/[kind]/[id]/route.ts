import { handleCommerceWrite } from "@/services/api/commerce-route";

type Context = { params: Promise<{ kind: string; id: string }> };
export async function PUT(request: Request, { params }: Context) {
  const { kind, id } = await params;
  return handleCommerceWrite(request, kind, id);
}
export async function DELETE(request: Request, { params }: Context) {
  const { kind, id } = await params;
  return handleCommerceWrite(request, kind, id);
}
