import { CommerceWorkspace } from "@/features/commerce/components/commerce-workspace";
import { requireUser } from "@/lib/server-session";

export default async function PricingPage() {
  const user = await requireUser();
  return (
    <CommerceWorkspace section="pricing" canEdit={user.role !== "analyst"} />
  );
}
