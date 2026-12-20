import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { test } from "node:test";
import { importSPKI } from "jose";
import { isEventPublicKeyPath, normalizeEventPublicKey } from "../src/event-key";

test("normalizes multiline, escaped, and space-flattened public keys", async () => {
  const { publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = publicKey.export({ type: "spki", format: "pem" }).toString();
  for (const version of [pem, pem.replace(/\n/g, "\\n"), pem.replace(/\n/g, " ")]) {
    assert.ok(await importSPKI(normalizeEventPublicKey(version), "RS256"));
  }
});

test("rejects malformed inline keys without interpreting them as paths", () => {
  const malformed = "-----BEGIN PUBLIC KEY----- invalid -----END PUBLIC KEY-----";
  assert.equal(isEventPublicKeyPath(malformed), false);
  assert.throws(() => normalizeEventPublicKey(malformed), /SPKI PEM/);
});
