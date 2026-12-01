import { ShieldCheck } from "lucide-react";
import { requireRole } from "@/lib/server-session";

export default async function AdminPage() {
  await requireRole("admin");

  return (
    <div className="container-fluid">
      <p className="section-eyebrow mb-2">Access control</p>
      <h1 className="h2">Admin access</h1>
      <div className="card workspace-card mt-4">
        <div className="card-body">
          <ShieldCheck aria-hidden="true" className="text-success" size={24} />
          <h2 className="h5 mt-3">Admin-only demonstration</h2>
          <p className="text-secondary mb-0">
            This page checks the signed session and role on the server. Other
            roles are redirected to an access-denied page.
          </p>
        </div>
      </div>
    </div>
  );
}
