import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { test } from "node:test";
import { importPKCS8 } from "jose";
import { isEventPrivateKeyPath, normalizeEventPrivateKey } from "../src/server/event-key";

test("normalizes multiline, escaped, and space-flattened PKCS#8 keys", async () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const versions = [pem, pem.replace(/\n/g, "\\n"), pem.replace(/\n/g, " ")];
  for (const version of versions) {
    const normalized = normalizeEventPrivateKey(version);
    assert.ok(await importPKCS8(normalized, "RS256"));
  }
});

test("rejects PKCS#1 inline keys without exposing their contents", () => {
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs1", format: "pem" }).toString().replace(/\n/g, " ");
  assert.equal(isEventPrivateKeyPath(pem), false);
  assert.throws(() => normalizeEventPrivateKey(pem), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /PKCS#8/);
    assert.ok(!error.message.includes(pem.slice(32, 60)));
    return true;
  });
});
