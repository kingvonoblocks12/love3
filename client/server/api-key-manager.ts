import crypto from "crypto";
export class ApiKeyManager {
  static generateKey(): string {
    return crypto.randomBytes(32).toString("hex");
  }
}
