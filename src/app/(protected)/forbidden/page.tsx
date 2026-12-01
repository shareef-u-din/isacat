import { ShieldAlert } from "lucide-react";
import Link from "next/link";

export default function ForbiddenPage() {
  return (
    <div className="card workspace-card mx-auto" style={{ maxWidth: "40rem" }}>
      <div className="card-body p-4 p-md-5">
        <ShieldAlert aria-hidden="true" className="text-warning" size={28} />
        <h1 className="h3 mt-3">Access denied</h1>
        <p className="text-secondary">
          Your demo role does not have access to this page. Sign in as Admin to
          view the Admin demonstration.
        </p>
        <Link href="/dashboard" className="btn btn-primary">
          Return to overview
        </Link>
      </div>
    </div>
  );
}
