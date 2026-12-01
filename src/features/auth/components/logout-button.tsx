"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { AuthRequestError } from "@/services/api/auth-client";

export function LogoutButton() {
  const router = useRouter();
  const { signOut } = useAuth();
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSignOut() {
    setPending(true);
    setErrorMessage(null);
    try {
      await signOut();
      router.replace("/login");
      router.refresh();
    } catch (error) {
      if (error instanceof AuthRequestError) {
        setErrorMessage(error.message);
      } else {
        console.error("Unexpected sign-out error:", error);
        setErrorMessage("Unable to sign out. Please try again.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="d-flex flex-column align-items-end">
      <Button
        variant="outline"
        size="sm"
        type="button"
        disabled={pending}
        onClick={handleSignOut}
      >
        <LogOut aria-hidden="true" />
        {pending ? "Signing out..." : "Sign out"}
      </Button>
      {errorMessage && (
        <p className="small text-end mb-0 mt-1" role="alert">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
