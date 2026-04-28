export class FieldEncryption {
  static encrypt(value: string): string {
    return Buffer.from(value).toString("hex");
  }
}
