import { db } from "../client/server/db";
import { messageOwnership, messages } from "../shared/schema";
import { storage } from "../client/server/storage";
import { eq, gte, and } from "drizzle-orm";

async function fixHistory() {
  console.log("Starting historical payout & client name fix...");
  
  // Look back at the last 3 days
  const threeDaysAgo = new Date();
  threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
  
  const recentOwnerships = await db.select({
    id: messageOwnership.id,
    messageId: messageOwnership.messageId,
    clientId: messageOwnership.clientId,
    clientPayout: messageOwnership.clientPayout,
    number: messages.number,
    time: messages.time,
  })
  .from(messageOwnership)
  .innerJoin(messages, eq(messages.id, messageOwnership.messageId))
  .where(gte(messages.time, threeDaysAgo));

  console.log(`Found ${recentOwnerships.length} recent messages to check.`);
  
  let updatedCount = 0;
  for (const row of recentOwnerships) {
    if (!row.number || !row.time) continue;
    
    const correctOwnership = await storage.resolveMessageOwnership(row.number, new Date(row.time));
    
    // Check if we need an update
    const needsUpdate = (correctOwnership.clientId && !row.clientId) || 
                        (correctOwnership.clientPayout !== row.clientPayout && correctOwnership.clientPayout !== "0.00");
    
    if (needsUpdate) {
      await db.update(messageOwnership)
        .set({
          clientId: correctOwnership.clientId,
          clientPayout: correctOwnership.clientPayout,
          ownerUserId: correctOwnership.ownerUserId,
          ownerRole: correctOwnership.ownerRole,
          agentId: correctOwnership.agentId,
          payout: correctOwnership.payout,
          agentPayout: correctOwnership.agentPayout,
        })
        .where(eq(messageOwnership.id, row.id));
      updatedCount++;
    }
  }

  console.log(`Finished! Updated ${updatedCount} records.`);
  process.exit(0);
}

fixHistory().catch(err => {
  console.error("Fix failed:", err);
  process.exit(1);
});
