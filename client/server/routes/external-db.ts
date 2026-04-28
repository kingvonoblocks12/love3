// @ts-nocheck
import { Router } from "express";
import { db } from "../db";
import { externalDbConnections, externalDbSyncLogs, messages, smsNumbers, smsRanges, users } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";
import { storage } from "../storage";
import mysql from "mysql2/promise";
import { MongoClient } from "mongodb";
import pg from "pg";

export function registerExternalDbRoutes(router: Router) {
  async function requireAdmin(req: any, res: any, next: () => void) {
    if (!req.session?.userId) return res.status(401).json({ message: "Unauthorized" });
    const user = await storage.getUser(req.session.userId);
    if (!user || (user.role !== "admin" && user.role !== "tester")) {
      return res.status(403).json({ message: "Admin access required" });
    }
    next();
  }

  router.get("/external-db/connections", requireAuth, requireAdmin, async (_req, res) => {
    try {
      const connections = await db.select().from(externalDbConnections).orderBy(desc(externalDbConnections.createdAt));
      const safe = connections.map(c => ({ ...c, password: "••••••••" }));
      return res.json(safe);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get connections" });
    }
  });

  router.get("/external-db/connections/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const [conn] = await db.select().from(externalDbConnections).where(eq(externalDbConnections.id, req.params.id as string as string));
      if (!conn) return res.status(404).json({ message: "Connection not found" });
      return res.json({ ...conn, password: "••••••••" });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get connection" });
    }
  });

  router.post("/external-db/connections", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { name, dbType, host, port, database, username, password, sslEnabled, syncType, syncInterval, tableMappings } = req.body;
      if (!name || !dbType || !host || !port || !database || !username || !password) {
        return res.status(400).json({ message: "All connection fields are required" });
      }
      if (!["mysql", "postgresql", "mongodb"].includes(dbType)) {
        return res.status(400).json({ message: "Invalid database type" });
      }
      const [newConn] = await db.insert(externalDbConnections).values({
        name,
        dbType,
        host,
        port: parseInt(port),
        database,
        username,
        password,
        sslEnabled: sslEnabled || false,
        syncType: syncType || "manual",
        syncInterval: syncInterval || 0,
        tableMappings: tableMappings || "{}",
        createdBy: req.session?.userId || null,
      }).returning();
      return res.json({ ...newConn, password: "••••••••" });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to create connection" });
    }
  });

  router.put("/external-db/connections/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { name, dbType, host, port, database, username, password, sslEnabled, syncType, syncInterval, tableMappings, isActive } = req.body;
      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      if (name !== undefined) updateData.name = name;
      if (dbType !== undefined) updateData.dbType = dbType;
      if (host !== undefined) updateData.host = host;
      if (port !== undefined) updateData.port = parseInt(port);
      if (database !== undefined) updateData.database = database;
      if (username !== undefined) updateData.username = username;
      if (password !== undefined && password !== "••••••••") updateData.password = password;
      if (sslEnabled !== undefined) updateData.sslEnabled = sslEnabled;
      if (syncType !== undefined) updateData.syncType = syncType;
      if (syncInterval !== undefined) updateData.syncInterval = syncInterval;
      if (tableMappings !== undefined) updateData.tableMappings = tableMappings;
      if (isActive !== undefined) updateData.isActive = isActive;

      const [updated] = await db.update(externalDbConnections)
        .set(updateData)
        .where(eq(externalDbConnections.id, req.params.id as string as string))
        .returning();
      if (!updated) return res.status(404).json({ message: "Connection not found" });
      return res.json({ ...updated, password: "••••••••" });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to update connection" });
    }
  });

  router.delete("/external-db/connections/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      await db.delete(externalDbSyncLogs).where(eq(externalDbSyncLogs.connectionId, req.params.id as string));
      const [deleted] = await db.delete(externalDbConnections).where(eq(externalDbConnections.id, req.params.id as string as string)).returning();
      if (!deleted) return res.status(404).json({ message: "Connection not found" });
      return res.json({ message: "Connection deleted" });
    } catch (error: any) {
      res.status(500).json({ message: "Failed to delete connection" });
    }
  });

  router.post("/external-db/connections/:id/test", requireAuth, requireAdmin, async (req, res) => {
    try {
      const [conn] = await db.select().from(externalDbConnections).where(eq(externalDbConnections.id, req.params.id as string as string));
      if (!conn) return res.status(404).json({ message: "Connection not found" });

      const result = await testConnection(conn as any);

      await db.update(externalDbConnections)
        .set({
          status: result.success ? "connected" : "error",
          lastTestedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(externalDbConnections.id, req.params.id as string as string));

      return res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message || "Test failed" });
    }
  });

  router.post("/external-db/test-connection", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { dbType, host, port, database, username, password, sslEnabled } = req.body;
      const result = await testConnection({
        dbType, host, port: parseInt(port), database, username, password, sslEnabled: sslEnabled || false
      } as any);
      return res.json(result);
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message || "Test failed" });
    }
  });

  router.post("/external-db/connections/:id/sync", requireAuth, requireAdmin, async (req, res) => {
    try {
      const [conn] = await db.select().from(externalDbConnections).where(eq(externalDbConnections.id, req.params.id as string as string));
      if (!conn) return res.status(404).json({ message: "Connection not found" });

      const [logEntry] = await db.insert(externalDbSyncLogs).values({
        connectionId: conn.id,
        syncType: "manual",
        status: "running",
      }).returning();

      try {
        const result = await syncData(conn);

        await db.update(externalDbSyncLogs)
          .set({
            status: "completed",
            recordsImported: result.imported,
            recordsFailed: result.failed,
            details: JSON.stringify(result.details),
            completedAt: new Date(),
          })
          .where(eq(externalDbSyncLogs.id, logEntry.id));

        await db.update(externalDbConnections)
          .set({ lastSyncAt: new Date(), updatedAt: new Date() })
          .where(eq(externalDbConnections.id, conn.id));

        return res.json({ success: true, imported: result.imported, failed: result.failed, details: result.details });
      } catch (syncError: any) {
        await db.update(externalDbSyncLogs)
          .set({
            status: "failed",
            errorMessage: syncError.message,
            completedAt: new Date(),
          })
          .where(eq(externalDbSyncLogs.id, logEntry.id));
        return res.status(500).json({ success: false, message: syncError.message });
      }
    } catch (error: any) {
      res.status(500).json({ message: "Sync failed" });
    }
  });

  router.get("/external-db/connections/:id/logs", requireAuth, requireAdmin, async (req, res) => {
    try {
      const logs = await db.select().from(externalDbSyncLogs)
        .where(eq(externalDbSyncLogs.connectionId, req.params.id as string))
        .orderBy(desc(externalDbSyncLogs.startedAt))
        .limit(50);
      return res.json(logs);
    } catch (error: any) {
      res.status(500).json({ message: "Failed to get sync logs" });
    }
  });

  router.post("/external-db/connections/:id/schema", requireAuth, requireAdmin, async (req, res) => {
    try {
      const [conn] = await db.select().from(externalDbConnections).where(eq(externalDbConnections.id, req.params.id as string as string));
      if (!conn) return res.status(404).json({ message: "Connection not found" });

      const schema = await getExternalSchema(conn);
      return res.json(schema);
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to get schema" });
    }
  });

  router.post("/external-db/connections/:id/fetch-numbers", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { rangeId, count } = req.body;
      if (!rangeId || !count || count < 1) {
        return res.status(400).json({ message: "Range and count are required" });
      }

      const safeCount = Math.min(Math.max(1, parseInt(count)), 10000);

      const [range] = await db.select().from(smsRanges).where(eq(smsRanges.id, rangeId));
      if (!range) return res.status(400).json({ message: "Invalid range selected" });

      const [conn] = await db.select().from(externalDbConnections).where(eq(externalDbConnections.id, req.params.id as string as string));
      if (!conn) return res.status(404).json({ message: "Connection not found" });

      let mappings: Record<string, unknown> = {};
      try { mappings = JSON.parse((conn.tableMappings as string) || "{}"); } catch { mappings = {}; }

      const safeIdentifier = /^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/;
      const numbersTable = (((mappings.numbersTable as any) as string) || ((mappings.phoneNumbersTable as any) as string) || "phone_numbers") as string;
      const numberField = (((mappings.numberField as any) as string) || "number") as string;

      if (!safeIdentifier.test(numbersTable) || !safeIdentifier.test(numberField)) {
        return res.status(400).json({ message: "Invalid table or field name in connection mappings" });
      }

      const fetchedNumbers: string[] = [];

      if (conn.dbType === "mysql") {
        let connection;
        try {
          connection = await mysql.createConnection({
            host: conn.host as string, port: conn.port as number, database: conn.database as string,
            user: conn.username as string, password: conn.password as string,
            ssl: (conn.sslEnabled as boolean) ? { rejectUnauthorized: false } : undefined,
          });
          const [rows] = await connection.query(
            `SELECT \`${numbersTable}\`.\`${numberField}\` FROM \`${numbersTable}\` LIMIT ?`, [safeCount]
          );
          for (const row of (rows as any[])) {
            const num = row[numberField];
            if (num) fetchedNumbers.push(String(num).trim());
          }
        } finally {
          if (connection) await connection.end();
        }
      } else if (conn.dbType === "postgresql") {
        const client = new pg.Client({
          host: conn.host as string, port: conn.port as number, database: conn.database as string,
          user: conn.username as string, password: conn.password as string,
          ssl: (conn.sslEnabled as boolean) ? { rejectUnauthorized: false } : undefined,
        });
        try {
          await client.connect();
          const result = await client.query(
            `SELECT "${numberField}" FROM "${numbersTable}" LIMIT $1`, [safeCount]
          );
          for (const row of result.rows) {
            const num = row[numberField];
            if (num) fetchedNumbers.push(String(num).trim());
          }
        } finally {
          await client.end();
        }
      } else if (conn.dbType === "mongodb") {
        let mongoClient: MongoClient | null = null;
        try {
          const uri = `mongodb://${conn.username as string}:${encodeURIComponent(conn.password as string)}@${conn.host as string}:${conn.port as number}/${conn.database as string}`;
          mongoClient = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
          await mongoClient.connect();
          const mdb = mongoClient.db(conn.database as string);
          const docs = await mdb.collection(numbersTable).find().limit(safeCount).toArray();
          for (const doc of docs) {
            const num = doc[numberField];
            if (num) fetchedNumbers.push(String(num).trim());
          }
        } finally {
          if (mongoClient) await mongoClient.close();
        }
      }

      if (fetchedNumbers.length === 0) {
        return res.json({ imported: 0, skipped: 0, total: 0, message: "No numbers found in external database" });
      }

      let imported = 0;
      let skipped = 0;
      for (const number of fetchedNumbers) {
        try {
          const result = await db.insert(smsNumbers).values({
            rangeId,
            number,
            isTest: false,
          }).onConflictDoNothing().returning();
          if (result.length > 0) {
            imported++;
          } else {
            skipped++;
          }
        } catch {
          skipped++;
        }
      }

      return res.json({ imported, skipped, total: fetchedNumbers.length, message: `Imported ${imported} numbers, ${skipped} skipped` });
    } catch (error: any) {
      res.status(500).json({ message: error.message || "Failed to fetch numbers from external database" });
    }
  });
}

async function testConnection(conn: { dbType: string; host: string; port: number; database: string; username: string; password: string; sslEnabled: boolean }): Promise<{ success: boolean; message: string; version?: string }> {
  const timeout = 10000;

  if (conn.dbType === "mysql") {
    let connection;
    try {
      connection = await mysql.createConnection({
        host: conn.host as string, port: conn.port as number, database: conn.database as string,
        user: conn.username as string, password: conn.password as string,
        ssl: (conn.sslEnabled as boolean) ? { rejectUnauthorized: false } : undefined,
        connectTimeout: timeout,
      });
      const [rows] = await connection.query("SELECT VERSION() as version");
      const version = (rows as any)[0]?.version || "Unknown";
      return { success: true, message: `Connected successfully to MySQL ${version}`, version };
    } catch (err: any) {
      return { success: false, message: err.message || "MySQL connection failed" };
    } finally {
      if (connection) await connection.end();
    }
  }

  if (conn.dbType === "postgresql") {
    const client = new pg.Client({
      host: conn.host as string, port: conn.port as number, database: conn.database as string,
      user: conn.username as string, password: conn.password as string,
      ssl: (conn.sslEnabled as boolean) ? { rejectUnauthorized: false } : undefined,
      connectionTimeoutMillis: timeout,
    });
    try {
      await client.connect();
      const result = await client.query("SELECT version()");
      const version = result.rows[0]?.version || "Unknown";
      return { success: true, message: `Connected successfully to PostgreSQL`, version };
    } catch (err: any) {
      return { success: false, message: err.message || "PostgreSQL connection failed" };
    } finally {
      await client.end();
    }
  }

  if (conn.dbType === "mongodb") {
    let mongoClient: MongoClient | null = null;
    try {
      const uri = `mongodb://${conn.username as string}:${encodeURIComponent(conn.password as string)}@${conn.host as string}:${conn.port as number}/${conn.database as string}`;
      mongoClient = new MongoClient(uri, {
        serverSelectionTimeoutMS: timeout,
        connectTimeoutMS: timeout,
      });
      await mongoClient.connect();
      const adminDb = mongoClient.db(conn.database);
      const info = await adminDb.command({ buildInfo: 1 });
      return { success: true, message: `Connected successfully to MongoDB ${info.version}`, version: info.version };
    } catch (err: any) {
      return { success: false, message: err.message || "MongoDB connection failed" };
    } finally {
      if (mongoClient) await mongoClient.close();
    }
  }

  return { success: false, message: "Unsupported database type" };
}

async function getExternalSchema(conn: Record<string, unknown>): Promise<{ tables: { name: string; columns: string[] }[] }> {
  if (conn.dbType === "mysql") {
    let connection;
    try {
      connection = await mysql.createConnection({
        host: conn.host as string, port: conn.port as number, database: conn.database as string,
        user: conn.username as string, password: conn.password as string,
        ssl: (conn.sslEnabled as boolean) ? { rejectUnauthorized: false } : undefined,
      });
      const [tables] = await connection.query("SHOW TABLES") as any;
      const result: { name: string; columns: string[] }[] = [];
      for (const row of (tables as any[])) {
        const tableName = Object.values(row)[0] as string;
        const [cols] = await connection.query(`SHOW COLUMNS FROM \`${tableName}\``);
        result.push({ name: tableName, columns: (cols as any[]).map((c: any) => c.Field) });
      }
      return { tables: result };
    } finally {
      if (connection) await connection.end();
    }
  }

  if (conn.dbType === "postgresql") {
    const client = new pg.Client({
      host: conn.host as string, port: conn.port as number, database: conn.database as string,
      user: conn.username as string, password: conn.password as string,
      ssl: (conn.sslEnabled as boolean) ? { rejectUnauthorized: false } : undefined,
    });
    try {
      await client.connect();
      const tablesResult = await client.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
      );
      const result: { name: string; columns: string[] }[] = [];
      for (const row of tablesResult.rows) {
        const colsResult = await client.query(
          "SELECT column_name FROM information_schema.columns WHERE table_name = $1",
          [row.table_name]
        );
        result.push({ name: row.table_name, columns: colsResult.rows.map(c => c.column_name) });
      }
      return { tables: result };
    } finally {
      await client.end();
    }
  }

  if (conn.dbType === "mongodb") {
    let mongoClient: MongoClient | null = null;
    try {
      const uri = `mongodb://${conn.username as string}:${encodeURIComponent(conn.password as string)}@${conn.host as string}:${conn.port as number}/${conn.database as string}`;
      mongoClient = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
      await mongoClient.connect();
      const mdb = mongoClient.db(conn.database as string);
      const collections = await mdb.listCollections().toArray();
      const result: { name: string; columns: string[] }[] = [];
      for (const col of collections) {
        const sample = await mdb.collection(col.name).findOne();
        result.push({ name: col.name, columns: sample ? Object.keys(sample) : [] });
      }
      return { tables: result };
    } finally {
      if (mongoClient) await mongoClient.close();
    }
  }

  return { tables: [] };
}

async function syncData(conn: Record<string, unknown>): Promise<{ imported: number; failed: number; details: string[] }> {
  let mappings: Record<string, unknown> = {};
  try {
    mappings = JSON.parse((conn.tableMappings as string) || "{}");
  } catch { mappings = {}; }

  const details: string[] = [];
  let imported = 0;
  let failed = 0;

  if (conn.dbType === "mysql") {
    let connection;
    try {
      connection = await mysql.createConnection({
        host: conn.host as string, port: conn.port as number, database: conn.database as string,
        user: conn.username as string, password: conn.password as string,
        ssl: (conn.sslEnabled as boolean) ? { rejectUnauthorized: false } : undefined,
      });

      if (((mappings.messagesTable as any) as any)) {
        try {
          const [rows] = await connection.query(`SELECT * FROM \`${((mappings.messagesTable as any) as any)}\` LIMIT 10000`);
          const msgRows = rows as any[];
          for (const row of msgRows) {
            try {
              await db.insert(messages).values({
                time: row[((mappings.timeField as any) as any) || "time"] ? new Date(row[((mappings.timeField as any) as any) || "time"]) : new Date(),
                country: row[((mappings.countryField as any) as any) || "country"] || "",
                number: row[((mappings.numberField as any) as string) || "number"] || "",
                cllr: row[((mappings.cliField as any) as any) || "cli"] || row[((mappings.cliField as any) as any) || "cllr"] || "",
                content: row[((mappings.contentField as any) as any) || "content"] || row[((mappings.contentField as any) as any) || "message"] || "",
                provider: row[((mappings.providerField as any) as any) || "provider"] || conn.name,
              }).onConflictDoNothing();
              imported++;
            } catch {
              failed++;
            }
          }
          details.push(`Messages: ${msgRows.length} rows processed`);
        } catch (e: any) {
          details.push(`Messages sync error: ${e.message}`);
        }
      }
    } finally {
      if (connection) await connection.end();
    }
  }

  if (conn.dbType === "postgresql") {
    const client = new pg.Client({
      host: conn.host as string, port: conn.port as number, database: conn.database as string,
      user: conn.username as string, password: conn.password as string,
      ssl: (conn.sslEnabled as boolean) ? { rejectUnauthorized: false } : undefined,
    });
    try {
      await client.connect();

      if (((mappings.messagesTable as any) as any)) {
        try {
          const result = await client.query(`SELECT * FROM "${((mappings.messagesTable as any) as any)}" LIMIT 10000`);
          for (const row of result.rows) {
            try {
              await db.insert(messages).values({
                time: row[((mappings.timeField as any) as any) || "time"] ? new Date(row[((mappings.timeField as any) as any) || "time"]) : new Date(),
                country: row[((mappings.countryField as any) as any) || "country"] || "",
                number: row[((mappings.numberField as any) as string) || "number"] || "",
                cllr: row[((mappings.cliField as any) as any) || "cli"] || row[((mappings.cliField as any) as any) || "cllr"] || "",
                content: row[((mappings.contentField as any) as any) || "content"] || row[((mappings.contentField as any) as any) || "message"] || "",
                provider: row[((mappings.providerField as any) as any) || "provider"] || conn.name,
              }).onConflictDoNothing();
              imported++;
            } catch {
              failed++;
            }
          }
          details.push(`Messages: ${result.rows.length} rows processed`);
        } catch (e: any) {
          details.push(`Messages sync error: ${e.message}`);
        }
      }
    } finally {
      await client.end();
    }
  }

  if (conn.dbType === "mongodb") {
    let mongoClient: MongoClient | null = null;
    try {
      const uri = `mongodb://${conn.username as string}:${encodeURIComponent(conn.password as string)}@${conn.host as string}:${conn.port as number}/${conn.database as string}`;
      mongoClient = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
      await mongoClient.connect();
      const mdb = mongoClient.db(conn.database as string);

      if (((mappings.messagesCollection as any) as any)) {
        try {
          const docs = await mdb.collection(((mappings.messagesCollection as any) as any)).find().limit(10000).toArray();
          for (const doc of docs) {
            try {
              await db.insert(messages).values({
                time: doc[((mappings.timeField as any) as any) || "time"] ? new Date(doc[((mappings.timeField as any) as any) || "time"]) : new Date(),
                country: doc[((mappings.countryField as any) as any) || "country"] || "",
                number: doc[((mappings.numberField as any) as string) || "number"] || "",
                cllr: doc[((mappings.cliField as any) as any) || "cli"] || doc[((mappings.cliField as any) as any) || "cllr"] || "",
                content: doc[((mappings.contentField as any) as any) || "content"] || doc[((mappings.contentField as any) as any) || "message"] || "",
                provider: doc[((mappings.providerField as any) as any) || "provider"] || conn.name,
              }).onConflictDoNothing();
              imported++;
            } catch {
              failed++;
            }
          }
          details.push(`Messages: ${docs.length} documents processed`);
        } catch (e: any) {
          details.push(`Messages sync error: ${e.message}`);
        }
      }
    } finally {
      if (mongoClient) await mongoClient.close();
    }
  }

  if (!((mappings.messagesTable as any) as any) && !((mappings.messagesCollection as any) as any)) {
    details.push("No table mappings configured. Please configure field mappings first.");
  }

  return { imported, failed, details };
}
