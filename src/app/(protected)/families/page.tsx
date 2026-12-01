import { FamiliesWorkspace } from "@/features/families/components/families-workspace";
import { requireUser } from "@/lib/server-session";

export default async function FamiliesPage() {
  const user = await requireUser();
  const canEdit = user.role === "admin" || user.role === "merchandiser";

  return <FamiliesWorkspace canEdit={canEdit} />;
}
