import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './shared/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: 'postgresql://engabdelrahmanmarzouk@127.0.0.1:5432/sms_db?connect_timeout=10&statement_timeout=30000',
  },
  verbose: true,
  strict: true,
});
