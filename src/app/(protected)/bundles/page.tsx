import { BundlesWorkspace } from "@/features/bundles/components/bundles-workspace";
import { requireUser } from "@/lib/server-session";

export default async function BundlesPage() {
  const user = await requireUser();
  const canEdit = user.role === "admin" || user.role === "merchandiser";

  return <BundlesWorkspace canEdit={canEdit} />;
}
