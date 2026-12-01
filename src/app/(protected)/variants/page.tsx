import { VariantsWorkspace } from "@/features/variants/components/variants-workspace";
import { requireUser } from "@/lib/server-session";

export default async function VariantsPage() {
  const user = await requireUser();
  const canEdit = user.role === "admin" || user.role === "merchandiser";

  return <VariantsWorkspace canEdit={canEdit} />;
}
