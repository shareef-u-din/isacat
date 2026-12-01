import { z } from "zod";

export const USER_ROLES = ["admin", "merchandiser", "analyst"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export const authUserSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.email(),
  role: z.enum(USER_ROLES),
}) satisfies z.ZodType<AuthUser>;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email address.")
    .max(254, "Email address is too long.")
    .pipe(z.email("Enter a valid email address."))
    .transform((email) => email.toLowerCase()),
  password: z
    .string()
    .min(1, "Enter your password.")
    .max(128, "Password is too long."),
});

export type LoginCredentials = z.infer<typeof loginSchema>;
