export class AuditLogger {
  static async log(userId: string, action: string, resource: string) {
    console.log(`[AUDIT] ${action}`);
  }
}
