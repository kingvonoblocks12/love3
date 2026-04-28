// @ts-nocheck
import { createRequire } from "module";
const _require = createRequire(import.meta.url);
const smpp = _require("smpp");

interface SmppConnectionResult {
  success: boolean;
  status: "connected" | "failed" | "timeout" | "error";
  message: string;
  details: {
    host: string;
    port: number;
    systemId: string;
    bindType: string;
    interfaceVersion?: string;
    systemType?: string;
    connectTime?: number;
    bindTime?: number;
    serverSystemId?: string;
    tlvs?: Record<string, any>;
    scInterfaceVersion?: string;
    errorCode?: number;
    errorMessage?: string;
  };
}

interface SmppTestSmsResult {
  success: boolean;
  status: string;
  message: string;
  messageId?: string;
  details: {
    source: string;
    destination: string;
    messageLength: number;
    encoding: string;
    submitTime?: number;
    errorCode?: number;
    errorMessage?: string;
  };
}

const activeConnections: Map<string, any> = new Map();

const COMMAND_STATUS: Record<number, string> = {
  0x00000000: "ESME_ROK (Success)",
  0x00000001: "ESME_RINVMSGLEN (Invalid message length)",
  0x00000002: "ESME_RINVCMDLEN (Invalid command length)",
  0x00000003: "ESME_RINVCMDID (Invalid command ID)",
  0x00000004: "ESME_RINVBNDSTS (Incorrect BIND status)",
  0x00000005: "ESME_RALYBND (Already in bound state)",
  0x00000006: "ESME_RINVPRTFLG (Invalid priority flag)",
  0x00000007: "ESME_RINVREGDLVFLG (Invalid registered delivery flag)",
  0x00000008: "ESME_RSYSERR (System error)",
  0x0000000A: "ESME_RINVSRCADR (Invalid source address)",
  0x0000000B: "ESME_RINVDSTADR (Invalid destination address)",
  0x0000000C: "ESME_RINVMSGID (Invalid message ID)",
  0x0000000D: "ESME_RBINDFAIL (Bind failed)",
  0x0000000E: "ESME_RINVPASWD (Invalid password)",
  0x0000000F: "ESME_RINVSYSID (Invalid System ID)",
  0x00000014: "ESME_RCANCELFAIL (Cancel SM failed)",
  0x00000045: "ESME_RINVSCHED (Invalid scheduled delivery time)",
  0x00000058: "ESME_RTHROTTLED (Throttling error)",
  0x00000061: "ESME_RINVDFTMSGID (Invalid default message ID)",
  0x00000088: "ESME_RSERTYPUNAUTH (ESME not authorised for this service_type)",
};

function getStatusDescription(code: number): string {
  return COMMAND_STATUS[code] || `Unknown error (0x${code.toString(16).padStart(8, '0')})`;
}

export async function testSmppBind(config: {
  host: string;
  port: string | number;
  systemId?: string;   // Optional - connection works without credentials
  password?: string;   // Optional - connection works without credentials
  bindType?: string;
  systemType?: string;
  interfaceVersion?: string;
  providerId?: string;
}): Promise<SmppConnectionResult> {
  const host = config.host;
  const port = typeof config.port === 'string' ? parseInt(config.port, 10) : config.port;
  const bindType = config.bindType || "transceiver";
  const connectStartTime = Date.now();

  return new Promise((resolve) => {
    let session: any = null;
    let resolved = false;

    const safeResolve = (result: SmppConnectionResult) => {
      if (resolved) return;
      resolved = true;
      resolve(result);
    };

    const timeout = setTimeout(() => {
      if (session) { try { session.close(); } catch (e) {} }
      safeResolve({
        success: false,
        status: "timeout",
        message: `Connection timed out after 15 seconds to ${host}:${port}`,
        details: {
          host,
          port,
          systemId: config.systemId,
          bindType,
          connectTime: Date.now() - connectStartTime,
          errorMessage: "Connection timed out - server did not respond within 15 seconds",
        },
      });
    }, 15000);

    try {
      const url = `smpp://${host}:${port}`;
      session = smpp.connect({ url, auto_enquire_link_period: 0 }, function() {
        const connectTime = Date.now() - connectStartTime;
        const bindStartTime = Date.now();

        const bindMethod = bindType === "transmitter"
          ? "bind_transmitter"
          : bindType === "receiver"
            ? "bind_receiver"
            : "bind_transceiver";

        // Always include the keys as empty strings if not provided for valid SMPP PDU
        const bindParams: Record<string, unknown> = {
          system_id: config.systemId || "",
          password: config.password || ""
        };

        if (config.systemType) {
          bindParams.system_type = config.systemType;
        }

        if (config.interfaceVersion) {
          const ver = parseFloat(config.interfaceVersion);
          if (ver === 3.4) bindParams.interface_version = 0x34;
          else if (ver === 5.0) bindParams.interface_version = 0x50;
          else bindParams.interface_version = 0x34;
        }

        (session as any)[bindMethod](bindParams, function(pdu: any) {
          clearTimeout(timeout);
          const bindTime = Date.now() - bindStartTime;

          if (pdu.command_status === 0) {
            const result: SmppConnectionResult = {
              success: true,
              status: "connected",
              message: `Successfully bound to ${host}:${port} as ${bindType}`,
              details: {
                host,
                port,
                systemId: config.systemId,
                bindType,
                connectTime,
                bindTime,
                serverSystemId: pdu.system_id || undefined,
                scInterfaceVersion: pdu.sc_interface_version
                  ? `${(pdu.sc_interface_version >> 4) & 0xF}.${pdu.sc_interface_version & 0xF}`
                  : undefined,
              },
            };

            if (config.providerId) {
              activeConnections.set(config.providerId, session);
            } else {
              try { session.close(); } catch (e) {}
            }

            safeResolve(result);
          } else {
            try { session.close(); } catch (e) {}
            safeResolve({
              success: false,
              status: "failed",
              message: `Bind failed: ${getStatusDescription(pdu.command_status)}`,
              details: {
                host,
                port,
                systemId: config.systemId,
                bindType,
                connectTime,
                bindTime,
                errorCode: pdu.command_status,
                errorMessage: getStatusDescription(pdu.command_status),
              },
            });
          }
        });
      });

      session.on("error", (err: unknown) => {
        clearTimeout(timeout);
        try { session.close(); } catch (e) {}
        const errorMsg = err.code === "ECONNREFUSED"
          ? `Connection refused - no SMPP server at ${host}:${port}`
          : err.code === "ENOTFOUND"
            ? `Host not found - ${host} does not exist or cannot be resolved`
            : err.code === "ETIMEDOUT"
              ? `Network timeout connecting to ${host}:${port}`
              : err.code === "ECONNRESET"
                ? `Connection reset by ${host}:${port}`
                : `Connection error: ${err.message || err.code || "Unknown error"}`;

        safeResolve({
          success: false,
          status: "error",
          message: errorMsg,
          details: {
            host,
            port,
            systemId: config.systemId,
            bindType,
            connectTime: Date.now() - connectStartTime,
            errorCode: err.errno,
            errorMessage: errorMsg,
          },
        });
      });

      session.on("close", () => {
        if (config.providerId) {
          activeConnections.delete(config.providerId);
        }
      });

    } catch (err: unknown) {
      clearTimeout(timeout);
      safeResolve({
        success: false,
        status: "error",
        message: `Failed to initiate connection: ${err.message}`,
        details: {
          host,
          port,
          systemId: config.systemId,
          bindType,
          connectTime: Date.now() - connectStartTime,
          errorMessage: err.message,
        },
      });
    }
  });
}

export async function testSmppSms(config: {
  host: string;
  port: string | number;
  systemId?: string;   // Optional
  password?: string;   // Optional
  bindType?: string;
  systemType?: string;
  interfaceVersion?: string;
  destination: string;
  message: string;
  senderId?: string;
  providerId?: string;
}): Promise<SmppTestSmsResult> {
  const senderId = config.senderId || "TEST";

  const existingSession = config.providerId ? activeConnections.get(config.providerId) : null;

  if (existingSession) {
    return sendSmsOnSession(existingSession, config.destination, config.message, senderId);
  }

  const tempId = config.providerId || `_temp_sms_${Date.now()}`;

  const bindResult = await testSmppBind({
    host: config.host,
    port: config.port,
    systemId: config.systemId,
    password: config.password,
    bindType: config.bindType || "transceiver",
    systemType: config.systemType,
    interfaceVersion: config.interfaceVersion,
    providerId: tempId,
  });

  if (!bindResult.success) {
    return {
      success: false,
      status: "bind_failed",
      message: `Cannot send SMS - bind failed: ${bindResult.message}`,
      details: {
        source: senderId,
        destination: config.destination,
        messageLength: config.message.length,
        encoding: "GSM",
        errorCode: bindResult.details.errorCode,
        errorMessage: bindResult.message,
      },
    };
  }

  const session = activeConnections.get(tempId);
  if (!session) {
    return {
      success: false,
      status: "no_session",
      message: "Failed to establish session for SMS sending",
      details: {
        source: senderId,
        destination: config.destination,
        messageLength: config.message.length,
        encoding: "GSM",
        errorMessage: "No active session available after successful bind",
      },
    };
  }

  const result = await sendSmsOnSession(session, config.destination, config.message, senderId);

  if (!config.providerId) {
    activeConnections.delete(tempId);
    try { session.close(); } catch (e) {}
  }

  return result;
}

function detectEncoding(message: string): { encoding: string; dataCoding: number; messageBuffer: Buffer } {
  const hasNonGsm = /[^\x00-\x7f\u00c0-\u00ff]/.test(message);
  const hasArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(message);
  const hasChinese = /[\u4e00-\u9fff]/.test(message);

  if (hasArabic || hasChinese || hasNonGsm) {
    const messageBuffer = Buffer.from(message, 'ucs2');
    const swapped = Buffer.alloc(messageBuffer.length);
    for (let i = 0; i < messageBuffer.length; i += 2) {
      swapped[i] = messageBuffer[i + 1];
      swapped[i + 1] = messageBuffer[i];
    }
    return { encoding: "UCS2", dataCoding: 8, messageBuffer: swapped };
  }

  return { encoding: "GSM", dataCoding: 0, messageBuffer: Buffer.from(message, 'ascii') };
}

function sendSmsOnSession(session: any, destination: string, message: string, senderId: string): Promise<SmppTestSmsResult> {
  return new Promise((resolve) => {
    const submitStartTime = Date.now();
    const { encoding, dataCoding, messageBuffer } = detectEncoding(message);

    const timeout = setTimeout(() => {
      resolve({
        success: false,
        status: "timeout",
        message: "SMS submission timed out after 10 seconds",
        details: {
          source: senderId,
          destination,
          messageLength: message.length,
          encoding,
          submitTime: Date.now() - submitStartTime,
          errorMessage: "Submit SM timed out",
        },
      });
    }, 10000);

    try {
      const submitParams: Record<string, unknown> = {
        source_addr: senderId,
        destination_addr: destination,
        short_message: messageBuffer,
        data_coding: dataCoding,
        registered_delivery: 1,
      };

      session.submit_sm(submitParams, function(pdu: any) {
        clearTimeout(timeout);
        const submitTime = Date.now() - submitStartTime;

        if (pdu.command_status === 0) {
          resolve({
            success: true,
            status: "submitted",
            message: `SMS submitted successfully to ${destination} (${encoding})`,
            messageId: pdu.message_id || `MSG-${Date.now()}`,
            details: {
              source: senderId,
              destination,
              messageLength: message.length,
              encoding,
              submitTime,
            },
          });
        } else {
          resolve({
            success: false,
            status: "rejected",
            message: `SMS rejected: ${getStatusDescription(pdu.command_status)}`,
            details: {
              source: senderId,
              destination,
              messageLength: message.length,
              encoding,
              submitTime,
              errorCode: pdu.command_status,
              errorMessage: getStatusDescription(pdu.command_status),
            },
          });
        }
      });
    } catch (err: unknown) {
      clearTimeout(timeout);
      resolve({
        success: false,
        status: "error",
        message: `Failed to submit SMS: ${err.message}`,
        details: {
          source: senderId,
          destination,
          messageLength: message.length,
          encoding,
          errorMessage: err.message,
        },
      });
    }
  });
}

export function disconnectSmppSession(providerId: string): boolean {
  const session = activeConnections.get(providerId);
  if (session) {
    try {
      session.unbind();
      setTimeout(() => {
        try { session.close(); } catch (e) {}
      }, 2000);
    } catch (e) {
      try { session.close(); } catch (e2) {}
    }
    activeConnections.delete(providerId);
    return true;
  }
  return false;
}

export function getActiveConnections(): string[] {
  return Array.from(activeConnections.keys());
}

export function isProviderConnected(providerId: string): boolean {
  return activeConnections.has(providerId);
}
