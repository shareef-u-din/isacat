import axios from "axios";
import { z } from "zod";
import {
  authUserSchema,
  type LoginCredentials,
} from "@/features/auth/auth-schema";

const client = axios.create({
  baseURL: "/api/auth",
  timeout: 10_000,
});

const loginResponseSchema = z.object({ user: authUserSchema });
const errorResponseSchema = z.object({ message: z.string() });

export class AuthRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthRequestError";
  }
}

function rethrowRequestError(error: unknown): never {
  if (axios.isAxiosError(error)) {
    const response = errorResponseSchema.safeParse(error.response?.data);
    throw new AuthRequestError(
      response.success
        ? response.data.message
        : error.response
          ? "The authentication service is unavailable. Try again."
          : "Unable to reach the authentication service. Try again.",
    );
  }
  throw error;
}

export const authClient = {
  async signIn(credentials: LoginCredentials) {
    try {
      const response = await client.post<unknown>("/login", credentials);
      return loginResponseSchema.parse(response.data).user;
    } catch (error) {
      rethrowRequestError(error);
    }
  },

  async signOut() {
    try {
      await client.post("/logout");
    } catch (error) {
      rethrowRequestError(error);
    }
  },
};
