import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";
const { Pool } = pg;
const connectionString = process.env.DATABASE_URL || process.env.SUPABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL or SUPABASE_URL is not set");
}
const isSupabase = connectionString.includes("supabase.com") || connectionString.includes("supabase.co");
const pool = new Pool({
  connectionString,
  ssl: isSupabase ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});
pool.on("error", (err) => {
  console.error("[DB] Pool error:", err.message);
});
export const db = drizzle(pool, { schema });
