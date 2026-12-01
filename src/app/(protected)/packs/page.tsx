import { CommerceWorkspace } from "@/features/commerce/components/commerce-workspace";
import { requireUser } from "@/lib/server-session";

export default async function PacksPage() {
  const user = await requireUser();
  return (
    <CommerceWorkspace section="packs" canEdit={user.role !== "analyst"} />
  );
}
