import { requireUser } from "@/lib/server-session";
import { ProductsWorkspace } from "@/features/products/components/products-workspace";

export default async function ProductsPage() {
  const user = await requireUser();
  const canEdit = user.role === "admin" || user.role === "merchandiser";

  return <ProductsWorkspace canEdit={canEdit} />;
}
