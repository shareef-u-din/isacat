import "server-only";

import { z } from "zod";
import { authUserSchema } from "@/features/auth/auth-schema";
import { mockAuthApi } from "@/services/mocks/mock-auth-api";

const demoUserSchema = authUserSchema.extend({
  demoPassword: z.string().min(1),
});

export const demoUserRepository = {
  async findByEmail(email: string) {
    const users = z.array(demoUserSchema).parse(await mockAuthApi.getUsers());
    return users.find((user) => user.email.toLowerCase() === email) ?? null;
  },
};
