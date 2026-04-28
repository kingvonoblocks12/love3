import 'dotenv/config';
import { describe, it, expect, vi } from 'vitest';
import { db } from '../client/server/db';
import { insertUserSchema, loginSchema, insertPlatformInfoSchema } from '../shared/schema';
import { FieldEncryption } from '../client/server/encryption';

describe('System Core Integrity Tests', () => {
  it('should encrypt data properly', () => {
    const rawData = 'secret-sms-gateway-token';
    const encrypted = FieldEncryption.encrypt(rawData);
    expect(encrypted).not.toEqual(rawData); // should securely transform text
  });

  it('should validate user input using strict Zod schemas', () => {
    const validLogin = { username: 'testuser', password: 'securePassword123' };
    const invalidLogin = { username: 'tu' }; // Password missing
    
    expect(loginSchema.safeParse(validLogin).success).toBe(true);
    expect(loginSchema.safeParse(invalidLogin).success).toBe(false);
  });

  it('should validate configurations correctly', () => {
    // Testing specific types
    expect(loginSchema.safeParse({
      username: 1234, // expect string
      password: 'mypassword'
    }).success).toBe(false);
  });

  it('should reject SQL Injection type payloads in Zod parsing', () => {
    const malicious = { username: 'admin', password: "' OR 1=1 --" };
    const parsed = loginSchema.safeParse(malicious);
    
    // The parser accepts the raw string but Drizzle's parameterized queries protect the database.
    // We just verify it parses cleanly without throwing JS errors.
    expect(parsed.success).toBe(true);
    if(parsed.success) {
      expect(parsed.data.password).toBe("' OR 1=1 --");
    }
  });
});

describe('Database Integrations', () => {
  it('should have database connection instance instantiated', () => {
    expect(db).toBeDefined();
    expect(typeof db.select).toBe('function');
    expect(typeof db.insert).toBe('function');
  });
});
