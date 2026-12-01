import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/contexts/auth-context";
import { getSessionUser } from "@/lib/server-session";
import { StoreProvider } from "@/store/provider";
import "bootstrap/dist/css/bootstrap.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "IsaCat | Catalog Administration",
  description: "A learning project for enterprise catalog administration.",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getSessionUser();

  return (
    <html lang="en">
      <body>
        <AuthProvider
          key={user ? `${user.id}:${user.role}` : "guest"}
          initialUser={user}
        >
          <StoreProvider>{children}</StoreProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
