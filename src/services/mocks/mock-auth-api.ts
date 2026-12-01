import "server-only";

import users from "@/mock-data/users.json";

const DEMO_DELAY_MS = 350;

export const mockAuthApi = {
  async getUsers(): Promise<unknown> {
    await new Promise((resolve) => setTimeout(resolve, DEMO_DELAY_MS));
    return users;
  },
};
