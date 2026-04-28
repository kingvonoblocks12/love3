import smpp from "smpp";
import { db } from "./db";
import { smppGatewayUsers, smppLogs } from "@shared/schema";
import { eq } from "drizzle-orm";
import { testSmppSms } from "./smpp-service";
import crypto from "crypto";

export function startSmppServer() {
  const port = process.env.SMPP_SERVER_PORT ? parseInt(process.env.SMPP_SERVER_PORT, 10) : 2775;
  const host = "0.0.0.0";

  const server = smpp.createServer(async (session: any) => {
    
    // Auth handler for binds
    const handleBind = async (pdu: any) => {
      session.pause();
      const { system_id, password } = pdu;
      
      try {
        const [user] = await db.select().from(smppGatewayUsers).where(eq(smppGatewayUsers.username, system_id));
        
        if (!user || user.password !== password || !user.isActive) {
          console.warn(`[SMPP Server] Auth failed for system_id: ${system_id}`);
          session.send(pdu.response({ command_status: smpp.ESME_RINVPASWD }));
          session.close();
          return;
        }

        // Attach user info to session
        session.system_id = system_id;
        session.gatewayUser = user;
        
        session.send(pdu.response({ command_status: smpp.ESME_ROK }));
        session.resume();
        console.log(`[SMPP Server] User connected successfully: ${system_id}`);
      } catch (err) {
        console.error("[SMPP Server] Bind database error:", err);
        session.send(pdu.response({ command_status: smpp.ESME_RBINDFAIL }));
        session.close();
      }
    };

    session.on("bind_transceiver", handleBind);
    session.on("bind_transmitter", handleBind);
    session.on("bind_receiver", handleBind);
    
    session.on("submit_sm", async (pdu: any) => {
      const msgId = crypto.randomUUID().slice(0, 8);
      
      // Respond immediately with message_id
      session.send(pdu.response({ message_id: msgId, command_status: smpp.ESME_ROK }));
      
      const destination = pdu.destination_addr;
      const source = pdu.source_addr;
      let messageText = pdu.short_message;
      
      // Handle buffer/object message encoding
      if (typeof messageText === "object" && messageText.message) {
        messageText = messageText.message;
      }
      if (Buffer.isBuffer(messageText)) {
        messageText = messageText.toString("utf8");
      }
      
      const user = session.gatewayUser;
      if (!user) return; 

      try {
        // Log the incoming message
        await db.insert(smppLogs).values({
          providerId: user.providerId || null,
          eventType: "incoming_smpp",
          direction: "incoming",
          sourceAddr: source,
          destAddr: destination,
          messageContent: typeof messageText === "string" ? messageText : JSON.stringify(messageText),
          status: "received",
          messageId: msgId,
          details: `Received via Native SMPP Server from ${user.username}`
        });

        // Route outward if a provider is assigned
        if (user.providerId) {
          const { storage } = await import("./storage");
          const provider = await storage.getSmsProvider(user.providerId);
          if (provider && provider.isActive) {
            testSmppSms({
              host: provider.smppHost || "",
              port: provider.smppPort || "2775",
              systemId: provider.systemId || "",
              password: provider.smscPassword || "",
              bindType: provider.bindType || "transceiver",
              systemType: provider.systemType || undefined,
              interfaceVersion: provider.interfaceVersion || undefined,
              destination: destination,
              message: typeof messageText === "string" ? messageText : String(messageText),
              senderId: source || "Express sms",
              providerId: provider.id,
            }).catch(e => console.error("[SMPP Server] Outbound routing error:", e));
          }
        }
      } catch (err) {
        console.error("[SMPP Server] submit_sm processing error:", err);
      }
    });

    session.on("unbind", (pdu: any) => {
      session.send(pdu.response());
      session.close();
      console.log(`[SMPP Server] User disconnected: ${session.system_id}`);
    });
    
    session.on("error", (err: any) => {
      console.error(`[SMPP Server] Session error for ${session.system_id || "unknown"}:`, err.message);
    });
  });

  server.listen(port, host, () => {
    console.log(`========================================`);
    console.log(`[SMPP Server] NATIVE SMPP RECEIVER ACTIVE`);
    console.log(`[SMPP Server] Listening for connections on ${host}:${port}`);
    console.log(`========================================`);
  });
  
  return server;
}
