import { decryptSecret, encryptSecret, type EncryptedData } from "@/lib/crypto";

/**
 * Re-encrypting a playbook's vault for a new primary owner.
 *
 * Every secret is encrypted under a key derived from the primary owner's
 * account id, which is also bound into the ciphertext as additional data
 * (src/lib/crypto.ts). Handing a playbook to a co-owner therefore means
 * decrypting each secret under the old owner and encrypting it under the new
 * one. The database function transfer_playbook_ownership() then swaps the
 * ciphertext and the owner in one transaction, and only if every secret still
 * carries the ciphertext read here (`previous_encrypted_value`), so a write
 * that lands meanwhile is never overwritten or lost.
 */

export type VaultSecretRow = EncryptedData & { id: string; name: string };

export type ReencryptedSecret = EncryptedData & {
  id: string;
  previous_encrypted_value: string;
};

export class SecretReencryptionError extends Error {
  constructor(readonly secretName: string) {
    super(`Secret "${secretName}" could not be decrypted for the transfer. Nothing was changed.`);
    this.name = "SecretReencryptionError";
  }
}

export async function reencryptSecretsForTransfer(
  rows: VaultSecretRow[],
  playbookId: string,
  fromUserId: string,
  toUserId: string,
): Promise<ReencryptedSecret[]> {
  const out: ReencryptedSecret[] = [];
  for (const row of rows) {
    const context = { playbookId, secretName: row.name };
    let plaintext: string;
    try {
      plaintext = await decryptSecret(row, fromUserId, context);
    } catch {
      throw new SecretReencryptionError(row.name);
    }
    const encrypted = await encryptSecret(plaintext, toUserId, context);
    out.push({ id: row.id, previous_encrypted_value: row.encrypted_value, ...encrypted });
  }
  return out;
}
