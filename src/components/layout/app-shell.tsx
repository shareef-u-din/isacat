import { CircleUserRound, Layers3 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { AuthUser } from "@/features/auth/auth-schema";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { AppNavigation } from "@/components/layout/app-navigation";

export function AppShell({
  children,
  user,
}: {
  children: ReactNode;
  user: AuthUser;
}) {
  return (
    <div className="app-shell min-vh-100 d-flex flex-column">
      <header className="app-topbar d-flex align-items-center justify-content-between gap-3 px-3 px-lg-4">
        <Link
          href="/dashboard"
          className="app-brand d-flex align-items-center gap-2"
        >
          <Layers3 aria-hidden="true" size={28} />
          <span className="fw-semibold">IsaCat</span>
        </Link>
        <span className="app-topbar-title d-none d-md-inline small text-white-50">
          Catalog administration workspace
        </span>
        <LogoutButton />
      </header>

      <div className="app-workspace flex-grow-1">
        <aside className="app-sidebar">
          <div className="app-sidebar-user">
            <div className="d-flex align-items-center gap-2">
              <CircleUserRound aria-hidden="true" size={18} />
              <span className="text-truncate">{user.name}</span>
            </div>
            <div className="small text-capitalize ps-4">{user.role}</div>
          </div>

          <AppNavigation />

          <div className="mt-auto p-3 d-none d-md-block">
            <div className="alert alert-info mb-0 py-2 small" role="note">
              Demo identities and mock data only. Not for production use.
            </div>
          </div>
        </aside>

        <main className="app-main">{children}</main>
      </div>
    </div>
  );
}
