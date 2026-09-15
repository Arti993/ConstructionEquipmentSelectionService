import { readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
const example = await readFile(".env.example", "utf8");
try {
  await writeFile(
    ".env.local",
    example.replace(
      /^SESSION_SECRET=.*$/m,
      "SESSION_SECRET=" + randomBytes(48).toString("hex"),
    ),
    { flag: "wx", mode: 0o600 },
  );
  console.log("Created .env.local with a random session secret");
} catch (error) {
  if (error.code === "EEXIST") console.log("Kept existing .env.local");
  else throw error;
}
