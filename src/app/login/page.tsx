import { Layers3, PackageCheck, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/components/login-form";
import { getSessionUser } from "@/lib/server-session";

export default async function LoginPage() {
  if (await getSessionUser()) {
    redirect("/dashboard");
  }

  return (
    <main className="container-fluid min-vh-100 bg-body-tertiary">
      <div className="row min-vh-100">
        <section className="login-panel col-lg-5 d-none d-lg-flex flex-column justify-content-between p-5">
          <div className="d-flex align-items-center gap-3">
            <span className="d-flex align-items-center justify-content-center rounded bg-white bg-opacity-10 p-2">
              <Layers3 aria-hidden="true" size={24} />
            </span>
            <div>
              <p className="fs-5 fw-semibold mb-0">IsaCat</p>
              <p className="small text-white-50 mb-0">CATALOG ADMINISTRATION</p>
            </div>
          </div>

          <div className="login-content">
            <p className="small fw-semibold text-uppercase text-info mb-3">
              A clearer view of your catalog
            </p>
            <p className="display-5 fw-semibold lh-sm">
              Keep your catalog moving with confidence.
            </p>
            <p className="lead text-white-50">
              A learning workspace for the people, products, and decisions
              behind a well-managed catalog.
            </p>
            <div className="d-flex flex-wrap gap-4 pt-3 small">
              <span className="d-flex align-items-center gap-2">
                <PackageCheck aria-hidden="true" size={16} />
                Organized catalog
              </span>
              <span className="d-flex align-items-center gap-2">
                <ShieldCheck aria-hidden="true" size={16} />
                Role-aware access
              </span>
            </div>
          </div>

          <p className="small text-white-50 mb-0">
            Learning edition &middot; Mock data only
          </p>
        </section>

        <section className="col-lg-7 d-flex align-items-center justify-content-center p-4 p-md-5">
          <div className="login-card">
            <div className="d-flex align-items-center gap-2 mb-4 d-lg-none">
              <span className="d-flex align-items-center justify-content-center rounded bg-primary text-white p-2">
                <Layers3 aria-hidden="true" size={20} />
              </span>
              <span className="fw-semibold">IsaCat</span>
            </div>

            <p className="section-eyebrow mb-2">Catalog workspace</p>
            <h1 className="h2 mb-2">Welcome back</h1>
            <p className="text-secondary mb-4">
              Sign in with a demo account to explore role-based access.
            </p>

            <LoginForm />

            <div className="card workspace-card mt-4">
              <div className="card-body">
                <p className="fw-semibold mb-1">Demo accounts</p>
                <p className="small text-secondary">
                  These public credentials are for learning only.
                </p>
                <ul className="list-unstyled small mb-3">
                  <li className="mb-1">
                    <span className="fw-semibold">Admin:</span>{" "}
                    admin@catalog.example
                  </li>
                  <li className="mb-1">
                    <span className="fw-semibold">Merchandiser:</span>{" "}
                    merchandiser@catalog.example
                  </li>
                  <li className="mb-1">
                    <span className="fw-semibold">Analyst:</span>{" "}
                    analyst@catalog.example
                  </li>
                </ul>
                <p className="border-top pt-3 small mb-0">
                  Password for all accounts:{" "}
                  <code className="fw-semibold">catalog-demo-2022</code>
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
