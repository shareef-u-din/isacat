"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import {
  loginSchema,
  type LoginCredentials,
} from "@/features/auth/auth-schema";
import { AuthRequestError } from "@/services/api/auth-client";

export function LoginForm() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginCredentials>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(credentials: LoginCredentials) {
    setServerError(null);
    try {
      await signIn(credentials);
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      if (error instanceof AuthRequestError) {
        setServerError(error.message);
      } else {
        console.error("Unexpected sign-in error:", error);
        setServerError("An unexpected error occurred. Please try again.");
      }
    }
  }

  return (
    <form className="d-grid gap-3" noValidate onSubmit={handleSubmit(onSubmit)}>
      <div>
        <label className="form-label" htmlFor="email">
          Email address
        </label>
        <Input
          id="email"
          type="email"
          autoComplete="username"
          placeholder="you@catalog.example"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
        {errors.email && (
          <p id="email-error" className="invalid-feedback d-block" role="alert">
            {errors.email.message}
          </p>
        )}
      </div>

      <div>
        <label className="form-label" htmlFor="password">
          Password
        </label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...register("password")}
        />
        {errors.password && (
          <p
            id="password-error"
            className="invalid-feedback d-block"
            role="alert"
          >
            {errors.password.message}
          </p>
        )}
      </div>

      {serverError && (
        <p className="alert alert-danger mb-0" role="alert">
          {serverError}
        </p>
      )}

      <Button className="w-100" type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Signing in..." : "Sign in"}
        {!isSubmitting && <ArrowRight aria-hidden="true" />}
      </Button>
    </form>
  );
}
