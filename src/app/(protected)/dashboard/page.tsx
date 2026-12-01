import { ArrowRight, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { requireUser } from "@/lib/server-session";

export default async function DashboardPage() {
  const user = await requireUser();

  return (
    <div className="container-fluid">
      <section
        className="card workspace-card mx-auto mt-4"
        style={{ maxWidth: "42rem" }}
      >
        <div className="card-body p-4 p-md-5">
          <div className="text-center">
            <ShieldCheck
              aria-hidden="true"
              className="text-success mb-3"
              size={28}
            />
            <p className="section-eyebrow mb-2">Workspace overview</p>
            <h1 className="h3">Catalog workspace</h1>
            <p className="text-secondary">
              You are signed in to the learning environment.
            </p>
          </div>

          <dl className="row g-3 border-top mt-3 pt-3 mb-4">
            <div className="col-sm-6">
              <dt className="small text-secondary">Access role</dt>
              <dd className="mb-0 text-capitalize">{user.role}</dd>
            </div>
            <div className="col-sm-6">
              <dt className="small text-secondary">Workspace</dt>
              <dd className="mb-0">Catalog administration</dd>
            </div>
          </dl>

          <Link href="/products" className="btn btn-primary w-100">
            Open product catalog
            <ArrowRight aria-hidden="true" className="ms-2" size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}
