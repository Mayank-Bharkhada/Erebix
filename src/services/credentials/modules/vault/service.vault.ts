// VAULT MODULE — AES-256-GCM ENCRYPT/DECRYPT

/*----------------------------------
- IMPORTS
----------------------------------*/

// NODE
import crypto from "crypto";

// CONFIGS
import envConfig from "@/configs/env.config";

// UTILS
import { Logger } from "@/shared/utils/logger.util";

/*----------------------------------
- TYPES
----------------------------------*/

export type EncryptedPayload = {
  encryptedValue: string;
  iv: string;
  authTag: string;
};

/*----------------------------------
- VAULT
----------------------------------*/

// Singleton vault module — encrypts/decrypts using AES-256-GCM
// Key is read from env at init time, never stored alongside encrypted data
class VaultModule {
  private key: Buffer;

  constructor() {
    // CREDENTIAL_ENCRYPTION_KEY is a 64+ char hex string (32+ bytes)
    // We take the first 32 bytes for AES-256
    this.key = Buffer.from(envConfig.credentials.encryptionKey, "hex").subarray(0, 32);
    Logger.info("VaultModule initialised — AES-256-GCM ready");
  }

  // Encrypt plaintext → { encryptedValue, iv, authTag }
  encrypt(plaintext: string): EncryptedPayload {
    const iv = crypto.randomBytes(12); // 96-bit IV for GCM
    const cipher = crypto.createCipheriv("aes-256-gcm", this.key, iv);
    const encrypted = cipher.update(plaintext, "utf8", "hex") + cipher.final("hex");
    const authTag = cipher.getAuthTag();
    return {
      encryptedValue: encrypted,
      iv: iv.toString("hex"),
      authTag: authTag.toString("hex"),
    };
  }

  // Decrypt { encryptedValue, iv, authTag } → plaintext
  // Throws on tampered ciphertext (auth tag mismatch) or corrupted data
  decrypt(payload: EncryptedPayload): string {
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      this.key,
      Buffer.from(payload.iv, "hex"),
    );
    decipher.setAuthTag(Buffer.from(payload.authTag, "hex"));
    try {
      const plain =
        decipher.update(payload.encryptedValue, "hex", "utf8") +
        decipher.final("utf8");
      return plain;
    } catch (error) {
      // Never log plaintext — only the error type
      Logger.error("VaultModule: decryption failed — ciphertext may be tampered or key mismatch");
      throw new Error("CredentialDecryptionError: unable to decrypt — data may be tampered");
    }
  }
}

export default new VaultModule();
