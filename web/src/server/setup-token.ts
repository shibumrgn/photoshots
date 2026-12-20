import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, open, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { setTimeout } from "node:timers/promises";

const TOKEN_PATTERN = /^[0-9a-f]{64}$/;
let announced = false;

export const setupTokenPath = (configPath: string) =>
  join(dirname(configPath), "setup-token");

export const getOrCreateSetupToken = async (configPath: string) => {
  const path = setupTokenPath(configPath);
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  try {
    const file = await open(path, "wx", 0o600);
    try {
      await file.writeFile(randomBytes(32).toString("hex"));
    } finally {
      await file.close();
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }

  let token = "";
  for (let attempt = 0; attempt < 5; attempt++) {
    token = (await readFile(path, "utf8")).trim();
    if (TOKEN_PATTERN.test(token)) break;
    await setTimeout(20);
  }
  if (!TOKEN_PATTERN.test(token)) throw new Error("Invalid setup token file.");
  if (!announced) {
    console.info(`Photoshots setup code: ${token}`);
    announced = true;
  }
  return token;
};

export const verifySetupToken = async (configPath: string, submitted: unknown) => {
  if (typeof submitted !== "string" || !TOKEN_PATTERN.test(submitted)) return false;
  const expected = await getOrCreateSetupToken(configPath);
  return timingSafeEqual(Buffer.from(submitted, "hex"), Buffer.from(expected, "hex"));
};
