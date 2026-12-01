import { CommerceWorkspace } from "@/features/commerce/components/commerce-workspace";
import { requireUser } from "@/lib/server-session";

export default async function MarketsPage() {
  const user = await requireUser();
  return (
    <CommerceWorkspace section="markets" canEdit={user.role !== "analyst"} />
  );
}
