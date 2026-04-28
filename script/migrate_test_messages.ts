import { db } from "../client/server/db";
import { messages, smsTestNumbers } from "../shared/schema";
import { eq, or, like } from "drizzle-orm";

async function migrate() {
  console.log("Starting migration: Tagging existing test panel messages...");

  try {
    // 1. Fetch all currently active test numbers
    const testNumbersEntries = await db.select().from(smsTestNumbers);
    const cleanNumbers = new Set<string>();

    for (const entry of testNumbersEntries) {
      const nums = entry.numbers.split(",")
        .map(n => n.trim().replace(/[^0-9+]/g, ''))
        .filter(Boolean);
      for (const num of nums) {
        cleanNumbers.add(num);
      }
    }

    if (cleanNumbers.size === 0) {
      console.log("No test numbers found to migrate.");
      return;
    }

    console.log(`Found ${cleanNumbers.size} unique test numbers. Scanning messages...`);

    // 2. Perform updates for each number
    // We do it in chunks or individual updates to avoid massive complex queries
    let totalUpdated = 0;
    for (const num of cleanNumbers) {
      const result = await db.update(messages)
        .set({ isTestPanel: true })
        .where(
          or(
            eq(messages.number, num),
            like(messages.number, `%${num}`),
            like(messages.number, `${num}%`)
          )
        )
        .returning({ id: messages.id });
      
      if (result.length > 0) {
        console.log(`Updated ${result.length} messages for number: ${num}`);
        totalUpdated += result.length;
      }
    }

    console.log(`Migration complete! Total messages tagged: ${totalUpdated}`);
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  }
  process.exit(0);
}

migrate();
