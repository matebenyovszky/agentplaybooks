import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { reencryptSecretsForTransfer, SecretReencryptionError } from "@/lib/playbook-ownership";

const OLD = "00000000-0000-4000-8000-0000000000a1";
const NEW = "00000000-0000-4000-8000-0000000000b1";
const PLAYBOOK = "00000000-0000-4000-8000-0000000000c3";

describe("re-encrypting a vault for a new primary owner", () => {
  const original = process.env.SECRETS_ENCRYPTION_KEY;
  beforeEach(() => { process.env.SECRETS_ENCRYPTION_KEY = "0123456789abcdef".repeat(4); });
  afterEach(() => {
    if (original === undefined) delete process.env.SECRETS_ENCRYPTION_KEY;
    else process.env.SECRETS_ENCRYPTION_KEY = original;
  });

  it("produces ciphertext only the new owner's key opens, and remembers what it replaced", async () => {
    const context = { playbookId: PLAYBOOK, secretName: "API_TOKEN" };
    const stored = await encryptSecret("s3cret", OLD, context);
    const [moved] = await reencryptSecretsForTransfer([{ id: "s1", name: "API_TOKEN", ...stored }], PLAYBOOK, OLD, NEW);

    expect(moved.id).toBe("s1");
    expect(moved.previous_encrypted_value).toBe(stored.encrypted_value);
    expect(moved.encrypted_value).not.toBe(stored.encrypted_value);
    expect(await decryptSecret(moved, NEW, context)).toBe("s3cret");
    await expect(decryptSecret(moved, OLD, context)).rejects.toThrow();
  });

  it("refuses the whole transfer when one secret cannot be decrypted", async () => {
    const good = await encryptSecret("a", OLD, { playbookId: PLAYBOOK, secretName: "A" });
    const foreign = await encryptSecret("b", NEW, { playbookId: PLAYBOOK, secretName: "B" });
    await expect(reencryptSecretsForTransfer([
      { id: "s1", name: "A", ...good },
      { id: "s2", name: "B", ...foreign },
    ], PLAYBOOK, OLD, NEW)).rejects.toBeInstanceOf(SecretReencryptionError);
  });

  it("has nothing to do for an empty vault", async () => {
    expect(await reencryptSecretsForTransfer([], PLAYBOOK, OLD, NEW)).toEqual([]);
  });
});
