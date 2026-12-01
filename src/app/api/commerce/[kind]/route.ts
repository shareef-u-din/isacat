import { handleCommerceWrite } from "@/services/api/commerce-route";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ kind: string }> },
) {
  const { kind } = await params;
  return handleCommerceWrite(request, kind);
}
