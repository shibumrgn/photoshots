import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  getOrCreateSetupToken,
  setupTokenPath,
  verifySetupToken,
} from "../src/server/setup-token.ts";

test("setup requires the server's persistent secret, not a localhost claim", async () => {
  const dir = await mkdtemp(join(tmpdir(), "photoshots-setup-"));
  const configPath = join(dir, "config.json");
  const originalInfo = console.info;
  console.info = () => {};
  try {
    const token = await getOrCreateSetupToken(configPath);
    assert.match(token, /^[0-9a-f]{64}$/);
    assert.equal(await getOrCreateSetupToken(configPath), token);
    assert.equal(await readFile(setupTokenPath(configPath), "utf8"), token);
    assert.equal((await stat(setupTokenPath(configPath))).mode & 0o077, 0);
    assert.equal(await verifySetupToken(configPath, token), true);
    assert.equal(await verifySetupToken(configPath, "0".repeat(64)), false);
    assert.equal(await verifySetupToken(configPath, "not-a-token"), false);
    assert.equal(await verifySetupToken(configPath, undefined), false);
  } finally {
    console.info = originalInfo;
    await rm(dir, { recursive: true, force: true });
  }
});
