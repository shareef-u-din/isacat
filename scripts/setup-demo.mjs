import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";

const environmentFile = new URL("../.env.local", import.meta.url);
const secret = randomBytes(32).toString("base64url");

try {
  await writeFile(environmentFile, `SESSION_SECRET=${secret}\n`, {
    flag: "wx",
    mode: 0o600,
  });
  console.log("Created .env.local with a local demo session key.");
} catch (error) {
  if (error instanceof Error && "code" in error && error.code === "EEXIST") {
    console.error(
      ".env.local already exists and was not changed. Ensure SESSION_SECRET is set.",
    );
    process.exitCode = 1;
  } else {
    throw error;
  }
}
