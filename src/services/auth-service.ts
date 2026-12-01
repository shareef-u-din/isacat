import "server-only";

import type { AuthUser, LoginCredentials } from "@/features/auth/auth-schema";
import { demoUserRepository } from "@/services/repositories/demo-user-repository";

export async function authenticateDemoUser(
  credentials: LoginCredentials,
): Promise<AuthUser | null> {
  const user = await demoUserRepository.findByEmail(credentials.email);

  // These are public fixtures, not a password verification strategy for real users.
  if (!user || user.demoPassword !== credentials.password) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}
