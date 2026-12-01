import { redirect } from "next/navigation";
import { ProductCreate } from "@/features/products/components/product-workspace";
import { requireUser } from "@/lib/server-session";
import { familyService } from "@/services/family-service";

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<{ familyId?: string }>;
}) {
  const user = await requireUser();
  if (user.role !== "admin" && user.role !== "merchandiser")
    redirect("/products");
  const [families, query] = await Promise.all([
    familyService.list(),
    searchParams,
  ]);
  return (
    <ProductCreate
      families={families}
      initialFamilyId={
        families.find((family) => family.id === query.familyId)?.id
      }
    />
  );
}
