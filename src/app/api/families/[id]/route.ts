import { handleFamilyWrite } from "@/services/api/family-route";

type Context = { params: Promise<{ id: string }> };
export async function PUT(request: Request, { params }: Context) {
  return handleFamilyWrite(request, (await params).id);
}
export async function DELETE(request: Request, { params }: Context) {
  return handleFamilyWrite(request, (await params).id);
}
