"use client";

import {
  Boxes,
  LayoutDashboard,
  Network,
  PackageSearch,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
  Globe,
  Package,
  CreditCard,
  CalendarX,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/families", label: "Families", icon: Network },
  { href: "/products", label: "Products", icon: PackageSearch },
  { href: "/packs", label: "Packs", icon: Package },
  { href: "/bundles", label: "Bundles", icon: Boxes },
  { href: "/markets", label: "Markets", icon: Globe },
  { href: "/pricing", label: "Price cards", icon: CreditCard },
  { href: "/availability", label: "Unavailability", icon: CalendarX },
  { href: "/variants", label: "Variants", icon: Tags },
  { href: "/facets", label: "Facets", icon: SlidersHorizontal },
  { href: "/admin", label: "Admin access", icon: ShieldCheck },
];

export function AppNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main navigation" className="app-nav">
      {navigation.map(({ href, label, icon: Icon }) => {
        const active =
          pathname === href ||
          (href !== "/dashboard" && pathname.startsWith(`${href}/`));

        return (
          <Link
            key={href}
            href={href}
            className="app-nav-link"
            aria-current={active ? "page" : undefined}
          >
            <Icon aria-hidden="true" size={16} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
