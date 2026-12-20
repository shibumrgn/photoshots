import assert from "node:assert/strict";
import test from "node:test";
import { runPasswordCheck } from "../src/server/login-verification.ts";

test("password checks are bounded and release capacity", async () => {
  const release = [];
  const blockedCheck = () => new Promise((resolve) => release.push(resolve));
  const checks = Array.from({ length: 8 }, (_, index) =>
    runPasswordCheck(`user${index}@example.com`, blockedCheck));
  assert.equal(await runPasswordCheck("user0@example.com", async () => true), null);
  assert.equal(await runPasswordCheck("extra@example.com", async () => true), null);
  release.forEach((resolve) => resolve(false));
  assert.deepEqual(await Promise.all(checks), Array(8).fill(false));
  assert.equal(await runPasswordCheck("extra@example.com", async () => true), true);
});

test("failed checks release capacity", async () => {
  await assert.rejects(runPasswordCheck("user@example.com", async () => { throw new Error("hash failure"); }));
  assert.equal(await runPasswordCheck("user@example.com", async () => true), true);
});
