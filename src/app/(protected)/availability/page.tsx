import { CommerceWorkspace } from "@/features/commerce/components/commerce-workspace";
import { requireUser } from "@/lib/server-session";

export default async function AvailabilityPage() {
  const user = await requireUser();
  return (
    <CommerceWorkspace
      section="availability"
      canEdit={user.role !== "analyst"}
    />
  );
}
