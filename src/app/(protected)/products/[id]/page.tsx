import { notFound } from "next/navigation";
import { ProductWorkspace } from "@/features/products/components/product-workspace";
import { requireUser } from "@/lib/server-session";
import { productService } from "@/services/product-service";
import { familyService } from "@/services/family-service";
import { facetService } from "@/services/facet-service";

export default async function ProductDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const [product, families, facets] = await Promise.all([
    productService.getById(id),
    familyService.list(),
    facetService.list(),
  ]);
  if (!product) notFound();
  return (
    <ProductWorkspace
      initialProduct={product}
      families={families}
      facets={facets}
      canEdit={user.role === "admin" || user.role === "merchandiser"}
    />
  );
}
