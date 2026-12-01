import { FacetLibrary } from "@/features/facets/components/facet-library";
import { requireUser } from "@/lib/server-session";

export default async function FacetsPage() {
  await requireUser();
  return <FacetLibrary />;
}
