import "dotenv/config";
import express, { type Request, Response, NextFunction } from "express";
import cors from 'cors';
import helmet from "helmet";
import compression from "compression";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { db } from "./db";
import { storage } from "./storage";
import { messages, messageOwnership, withdrawRequests, auditLogs, apiConnections, platformInfo, users, httpIncomingProviders, systemFlags } from "@shared/schema";
import { sql, eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import crypto from "crypto";
import path from "path";
import { spawnSync } from "child_process";
import { backgroundWorker } from "./services/background-worker";

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
    requestId: string;
  }
}

declare module "express-session" {
  interface SessionData {
    userId: string;
    userRole: string;
    lastActiveTS?: number;
  }
}

const app = express();
app.use(compression());

// Security Headers Global Middleware - Temporarily disabled for troubleshooting blank page
/*
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "blob:"], // unsafe-eval required by xlsx/jspdf/vite
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      connectSrc: ["'self'", "ws:", "wss:"],
      frameSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  xssFilter: true, // X-XSS-Protection
  noSniff: true,   // X-Content-Type-Options
  frameguard: { action: 'deny' }, // Clickjacking protection
}));
*/

app.set("trust proxy", 1); // Trust 1 proxy hop (Nginx)
app.set("etag", false);
const httpServer = createServer(app);

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/mgs_migration.sql", (_req, res) => {
  const filePath = path.join(process.cwd(), "public", "mgs_migration.sql");
  res.setHeader("Content-Disposition", "attachment; filename=mgs_migration.sql");
  res.setHeader("Content-Type", "application/sql");
  res.sendFile(filePath);
});

app.get("/migration_part1_tables.sql", (_req, res) => {
  const filePath = path.join(process.cwd(), "public", "migration_part1_tables.sql");
  res.setHeader("Content-Disposition", "attachment; filename=migration_part1_tables.sql");
  res.setHeader("Content-Type", "application/sql");
  res.sendFile(filePath);
});

app.get("/migration_part2_data.sql", (_req, res) => {
  const filePath = path.join(process.cwd(), "public", "migration_part2_data.sql");
  res.setHeader("Content-Disposition", "attachment; filename=migration_part2_data.sql");
  res.setHeader("Content-Type", "application/sql");
  res.sendFile(filePath);
});

app.get("/migration_part3_constraints.sql", (_req, res) => {
  const filePath = path.join(process.cwd(), "public", "migration_part3_constraints.sql");
  res.setHeader("Content-Disposition", "attachment; filename=migration_part3_constraints.sql");
  res.setHeader("Content-Type", "application/sql");
  res.sendFile(filePath);
});

let appReady = false;
app.get("/", (req, res, next) => {
  if (!appReady) {
    return res.status(200).send("Starting...");
  }
  next();
});



// Request ID — attached early so every handler/log can reference it
app.use((req, _res, next) => {
  req.requestId = crypto.randomUUID();
  next();
});

// ── /incoming: raw body reader — runs BEFORE global parsers ───────────────
// Some IPRN providers send no Content-Type or text/plain. We intercept the
// raw stream, parse manually (JSON → URL-encoded → leave as-is), then hand off.
app.use("/incoming", (req: any, _res: any, next: any) => {
  // If body was already parsed by a previous middleware, skip
  if (req.body) return next();
  let raw = "";
  req.on("data", (chunk: Buffer) => { raw += chunk.toString("utf8"); });
  req.on("end", () => {
    if (!raw.trim()) return next();
    // 1. Try JSON
    try {
      req.body = JSON.parse(raw);
      return next();
    } catch {}
    // 2. Try URL-encoded (key=val&key2=val2)
    try {
      const params = new URLSearchParams(raw);
      const obj: Record<string, string> = {};
      params.forEach((v: string, k: string) => { obj[k] = v; });
      if (Object.keys(obj).length > 0) {
        req.body = obj;
        return next();
      }
    } catch {}
    // 3. Fallback: store raw text so handler can inspect it
    req.body = { _raw: raw };
    next();
  });
  req.on("error", () => next());
});

app.use(
  express.json({
    limit: "5mb", // Payload limit to prevent DoS via massive JSON
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);
app.use(express.urlencoded({ limit: "5mb", extended: true })); // Payload limit for url-encoded

app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
app.use("/images", express.static(path.join(process.cwd(), "client", "public", "images")));

// Disable caching on API responses
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

// Global API rate limit
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP to 1000 requests per 15 mins (increased from 500)
  message: { message: "Too many requests from this IP, please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api", apiLimiter);

// CORS - ضروري للكوكيز
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));

// Session
const PgSession = connectPgSimple(session);
const sessionSecret = process.env.SESSION_SECRET
  || (process.env.NODE_ENV === "production"
    ? (() => { throw new Error("SESSION_SECRET is required in production"); })()
    : crypto.randomBytes(32).toString("hex"));

const pgSessionStore = new PgSession({
  conString: process.env.DATABASE_URL || process.env.SUPABASE_URL,
  createTableIfMissing: true,
  errorLog: (err: Error) => {
    console.error("[session-store] Error:", err.message);
  },
});

pgSessionStore.on("error", (err: Error) => {
  console.error("[session-store] Store error:", err.message);
});

app.use(
  session({
    store: pgSessionStore,
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    proxy: true,
    rolling: false, 
    cookie: {
      secure: "auto",
      httpOnly: true,
      maxAge: undefined, // Ensures session clears when browser is closed
      sameSite: "lax",
    },
  })
);

// Custom session timeout based on role (Inactivity check)
app.use((req, res, next) => {
  if (req.session && req.session.userId) {
    const now = Date.now();
    const isNodeAdmin = req.session.userRole === "admin";
    const maxIdleMs = isNodeAdmin ? 24 * 60 * 60 * 1000 : 5 * 60 * 1000;

    // Check if session has expired due to inactivity
    if (req.session.lastActiveTS && (now - req.session.lastActiveTS > maxIdleMs)) {
      req.session.destroy((err) => {
        if (err) console.error("Session destroy error:", err);
        res.clearCookie("connect.sid");
        if (req.path.startsWith("/api/")) {
          return res.status(401).json({ message: "Session expired due to inactivity" });
        }
        return res.redirect("/login");
      });
      return;
    }

    // Update lastActive timestamp on each request to reset the timer
    req.session.lastActiveTS = now;
  }
  next();
});


// Rate limiting on auth endpoints
const rateLimitWindowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS || "900000", 10);
const authLimiter = rateLimit({
  windowMs: rateLimitWindowMs,
  max: parseInt(process.env.RATE_LIMIT_MAX || "20", 10),
  message: { message: `Too many attempts, try again in ${Math.round(rateLimitWindowMs / 60000)} min` },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);

// Structured logger
export function log(message: string, source = "express") {
  const ts = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  console.log(`${ts} [${source}] ${message}`);
}

// Request logging
const SENSITIVE_PATHS = [
  "/api/auth", "/api/admin/users", "/api/admin/system-accounts",
  "/api/credit-requests", "/api/telegram-bot-config",
  "/api/payment-methods", "/api/support", "/api/admin/support", "/api/clients",
];

app.use((req, res, next) => {
  const start = Date.now();
  const reqPath = req.path;
  let capturedBody: Record<string, any> | undefined;

  const origJson = res.json;
  res.json = function (body, ...args) {
    capturedBody = body;
    return origJson.apply(res, [body, ...args]);
  };

  res.on("finish", () => {
    if (!reqPath.startsWith("/api")) return;

    const ms = Date.now() - start;
    let line = `${req.requestId?.slice(0, 8)} ${req.method} ${reqPath} ${res.statusCode} ${ms}ms`;

    const isSensitive = SENSITIVE_PATHS.some(p => reqPath.startsWith(p));
    if (capturedBody && !isSensitive && process.env.NODE_ENV !== "production") {
      const json = JSON.stringify(capturedBody);
      line += ` :: ${json.length > 200 ? json.slice(0, 200) + "…" : json}`;
    }

    log(line);
  });

  next();
});

// Skip automatic schema sync in production if drizzle-kit is not available (devDependency)
if (process.env.NODE_ENV !== "production") {
  try {
    console.log("[db-sync] Running schema sync...");
    const result = spawnSync("npx", ["drizzle-kit", "push", "--force"], {
      env: { ...process.env },
      encoding: "utf8",
      timeout: 60000,
    });
    if (result.status === 0) {
      console.log("[db-sync] Schema sync complete");
    } else {
      console.warn("[db-sync] Schema sync exited with code", result.status, result.stderr?.slice(0, 300));
    }
  } catch (syncErr: any) {
    console.warn("[db-sync] Schema sync skipped:", syncErr.message);
  }
} else {
  console.log("[db-sync] Skipping schema sync in production (assets are pre-built)");
}

const port = parseInt(process.env.PORT || "5000", 10);
httpServer.listen({ port, host: "127.0.0.1" }, () => {
  log(`serving on port ${port} (accepting health checks)`);

  (async () => {
    try {
      await registerRoutes(httpServer, app);
      backgroundWorker.start();

      app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
        if (res.headersSent) return;

        // PostgreSQL unique constraint
        if (err?.code === "23505" || err?.message?.includes("unique") || err?.message?.includes("duplicate")) {
          const msg = err.message || "";
          if (msg.includes("username")) return res.status(400).json({ message: "Username already exists" });
          if (msg.includes("email")) return res.status(400).json({ message: "Email already exists" });
          return res.status(400).json({ message: "Username or email already exists" });
        }

        if (err?.name === "ZodError" || Array.isArray(err?.errors)) {
          return res.status(400).json({ message: err.errors[0]?.message || "Validation error" });
        }

        const status = err.status || err.statusCode || 500;
        const message = err.message || "Internal Server Error";
        console.error(`[${status}] ${message}`, err.stack);
        res.status(status).json({ message });
      });

      if (process.env.NODE_ENV === "production") {
        serveStatic(app);
      } else {
        try {
          const { setupVite } = await import("./vite");
          await setupVite(httpServer, app);
        } catch (viteErr: any) {
          if (viteErr.message?.includes("not available in production")) {
            serveStatic(app);
          } else {
            throw viteErr;
          }
        }
      }

      // Static files & catch-all — MUST come AFTER all API routes are registered
      app.use(express.static(path.join(process.cwd(), "dist", "public"), {
        maxAge: '1y',
        etag: true
      }));
      app.use((req, res) => {
        if (req.path.startsWith("/api/")) {
          return res.status(404).json({ message: "API route not found" });
        }
        res.sendFile(path.join(process.cwd(), "dist", "public", "index.html"));
      });

      appReady = true;
      log(`application fully ready`);

      // Start the native SMPP server for receiving inbound connections
      try {
        const { startSmppServer } = await import("./smpp-server-service");
        startSmppServer();
      } catch (smppErr: any) {
        console.error("[SMPP Server] Failed to start:", smppErr.message);
      }

      // Sync all agent balances from CDR data on every startup
      storage.recalculateAgentBalances()
        .then(() => log("[balance-sync] Agent balances recalculated from CDR data"))
        .catch((err: Error) => console.error("[balance-sync] Failed:", err.message));

      const { initAutoFetchService } = await import("./api-auto-fetch");
      initAutoFetchService();

      // Default seed accounts are disabled — only the designated admin (Mgs2026eg) is allowed.

      // Fix flysms provider IP whitelist
      try {
        const FLYSMS_IPS = "197.192.196.96,156.203.170.71,197.192.192.182";
        const flysmsProviders = await db.select().from(httpIncomingProviders)
          .where(sql`LOWER(${httpIncomingProviders.name}) = 'flysms'`);
        for (const provider of flysmsProviders) {
          const currentIps = (provider.ipAddresses || "").trim();
          const currentSet = new Set(currentIps.split(/[,\n;]/).map(s => s.trim()).filter(Boolean));
          const requiredIps = FLYSMS_IPS.split(",");
          const allPresent = requiredIps.every(ip => currentSet.has(ip));
          if (!allPresent) {
            const merged = Array.from(new Set([...requiredIps, ...currentSet])).filter(ip => !ip.startsWith("http")).join(",");
            await db.update(httpIncomingProviders)
              .set({ ipAddresses: merged })
              .where(eq(httpIncomingProviders.id, provider.id));
            console.log(`[seed] flysms provider IPs updated to: ${merged}`);
          } else {
            console.log("[seed] flysms provider IPs already correct, skipping");
          }
        }
      } catch (seedErr) {
        console.error("[seed] Failed:", seedErr);
      }

      setTimeout(async () => {
        try {
          await db.execute(sql`
            CREATE TABLE IF NOT EXISTS system_flags (
              key TEXT PRIMARY KEY,
              done_at TIMESTAMP DEFAULT NOW()
            )
          `);
          const existing = await db.select().from(systemFlags).where(eq(systemFlags.key, 'stats_reset_v2')).limit(1);
          if (existing.length === 0) {
            await db.delete(messageOwnership);
            await db.delete(messages).where(eq(messages.isTestPanel, false));
            await db.delete(withdrawRequests);
            await db.delete(auditLogs);
            await db.delete(apiConnections);
            await db.insert(systemFlags).values({ key: 'stats_reset_v2' }).onConflictDoNothing();
            console.log(`[cleanup] One-time reset v2 complete: all data and API connections deleted`);
          } else {
            console.log(`[cleanup] Already reset v2, skipping`);
          }
        } catch (err) {
          console.error("[cleanup] Reset failed:", err);
        }
      }, 5000);
    } catch (err: any) {
      console.error("=".repeat(60));
      console.error("STARTUP ERROR:", err.message);
      if (err.routine === "aclcheck_error") {
        console.error("");
        console.error("Database permission error detected.");
        console.error("Run this SQL on your database to fix:");
        console.error("");
        console.error("  GRANT ALL PRIVILEGES ON DATABASE yourdb TO youruser;");
        console.error("  GRANT ALL ON SCHEMA public TO youruser;");
        console.error("");
        console.error("Or create the session table manually:");
        console.error("");
        console.error('  CREATE TABLE IF NOT EXISTS "session" (');
        console.error('    "sid" varchar NOT NULL PRIMARY KEY,');
        console.error("    \"sess\" json NOT NULL,");
        console.error('    "expire" timestamp(6) NOT NULL');
        console.error("  );");
        console.error('  CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");');
      }
      console.error("=".repeat(60));
      process.exit(1);
    }
  })();
});

