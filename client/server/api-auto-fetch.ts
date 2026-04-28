import { storage } from "./storage";
import type { ApiConnection } from "@shared/schema";
import { triggerHttpForwarding } from "./lib/http-forwarding";

const numberFields = ['num', 'number', 'phone', 'phoneNumber', 'phone_number', 'to', 'dest', 'destination', 'mobile', 'msisdn', 'recipient', 'tel'];
const senderFields = ['cllr', 'cli', 'sender', 'caller', 'from', 'senderId', 'sender_id', 'source', 'originator', 'src'];
const messageFields = ['sms', 'content', 'message', 'text', 'body', 'msg', 'sms_text', 'sms_content', 'sms_body'];
const countryFields = ['country', 'range', 'region', 'countryCode', 'country_code', 'mcc'];
const dateFields = ['dt', 'date', 'time', 'datetime', 'timestamp', 'created_at', 'createdAt', 'sent_at', 'sentAt'];

function findFieldValue(item: Record<string, unknown>, fieldNames: string[]): string {
  for (const field of fieldNames) {
    if (item[field] !== undefined && item[field] !== null && item[field] !== '') {
      return String(item[field]);
    }
  }
  return '';
}

// ── In-memory dedup cache per connection (avoids full DB scan every cycle) ──
const dedupCache = new Map<string, Set<string>>();

async function getOrInitDedupCache(connectionId: string, providerName: string): Promise<Set<string>> {
  if (!dedupCache.has(connectionId)) {
    try {
      const set = await storage.getMessageDedupKeysByProvider(providerName);
      dedupCache.set(connectionId, set);
    } catch {
      dedupCache.set(connectionId, new Set());
    }
  }
  return dedupCache.get(connectionId)!;
}

// ── Parallel batch processor ──
async function runInBatches<T>(items: T[], batchSize: number, fn: (item: T) => Promise<void>): Promise<void> {
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    await Promise.all(batch.map(fn));
  }
}

async function fetchFromConnection(connection: ApiConnection): Promise<{ added: number; lastDate: string }> {
  const headers: Record<string, string> = { 'Accept': 'application/json' };
  if (connection.apiToken && connection.apiToken.trim().length > 0) {
    headers['Authorization'] = `Bearer ${connection.apiToken}`;
  }

  let fetchUrl = connection.apiUrl;
  try {
    const parsedUrl = new URL(fetchUrl);
    if (connection.apiToken && !parsedUrl.searchParams.has('token')) {
      parsedUrl.searchParams.set('token', connection.apiToken);
      fetchUrl = parsedUrl.toString();
    }
  } catch {
    throw new Error('Invalid URL format');
  }

  const response = await fetch(fetchUrl, {
    method: 'GET',
    headers,
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const responseText = await response.text();
  let data: unknown;
  try {
    data = JSON.parse(responseText);
  } catch {
    throw new Error('Response is not valid JSON');
  }

  let records: unknown[] = [];
  if (Array.isArray(data)) {
    records = data;
  } else if (data && typeof data === 'object') {
    const dataObj = data as Record<string, unknown>;
    for (const key of Object.keys(dataObj)) {
      if (Array.isArray(dataObj[key]) && (dataObj[key] as unknown[]).length > 0) {
        records = dataObj[key] as unknown[];
        break;
      }
    }
    if (records.length === 0) {
      const hasRelevantField = numberFields.some(f => dataObj[f]) || messageFields.some(f => dataObj[f]);
      if (hasRelevantField) records = [data];
    }
  }

  if (records.length === 0) return { added: 0, lastDate: '' };

  // ── Use in-memory dedup cache ──
  const existingDedupSet = await getOrInitDedupCache(connection.id, connection.name);

  // ── Parse records and skip already-seen ones ──
  type ParsedRecord = { destNumber: string; cllr: string; smsContent: string; country: string; messageTime: Date | undefined; dateStr: string; dedupKey: string };
  const newRecords: ParsedRecord[] = [];
  let latestDate = connection.lastFetchedRecordDate || '';

  for (const item of records) {
    if (!item || typeof item !== 'object') continue;

    const dateStr = findFieldValue(item as Record<string, unknown>, dateFields);
    const number = findFieldValue(item as Record<string, unknown>, numberFields);
    const cllr = findFieldValue(item as Record<string, unknown>, senderFields);
    const smsContent = findFieldValue(item as Record<string, unknown>, messageFields);
    const country = findFieldValue(item as Record<string, unknown>, countryFields) || connection.name;

    if (dateStr && dateStr > latestDate) latestDate = dateStr;
    if (!number && !smsContent) continue;

    let messageTime: Date | undefined;
    if (dateStr) {
      const parsed = new Date(dateStr);
      if (!isNaN(parsed.getTime())) messageTime = parsed;
    }

    const destNumber = number || 'unknown';
    const timeMs = messageTime ? messageTime.getTime() : 0;
    const dedupKey = `${destNumber}|${cllr || 'API'}|${(smsContent || '').substring(0, 100)}|${timeMs}`;

    if (existingDedupSet.has(dedupKey)) continue;

    existingDedupSet.add(dedupKey); // Mark as seen immediately to avoid duplicate inserts within same batch
    newRecords.push({ destNumber, cllr: cllr || 'API', smsContent, country, messageTime, dateStr, dedupKey });
  }

  if (newRecords.length === 0) return { added: 0, lastDate: latestDate };

  // ── Bulk-fetch number registration info (single DB roundtrip) ──
  const uniqueNumbers = [...new Set(newRecords.map(r => r.destNumber))];
  const numInfoMap = await storage.getBulkNumberRegistrationInfo(uniqueNumbers);

  let addedCount = 0;

  // ── Process in parallel batches of 15 ──
  await runInBatches(newRecords, 15, async (rec) => {
    try {
      const numInfo = numInfoMap.get(rec.destNumber);
      const receivedAt = rec.messageTime || new Date();

      const msg = await storage.createMessage({
        country: rec.country,
        number: rec.destNumber,
        cllr: rec.cllr,
        content: rec.smsContent || null,
        time: receivedAt,
        payout: numInfo?.payout || '0.00',
        clientPayout: numInfo?.clientPayout || '0.00',
        provider: connection.name,
        type: 'API',
        userId: numInfo?.userId || null,
        clientId: numInfo?.clientId || null,
        range: numInfo?.rangeName || null,
        clientName: numInfo?.clientName || null,
        agentName: numInfo?.agentName || null,
      });

      try {
        const ownership = await storage.resolveMessageOwnership(rec.destNumber, receivedAt);
        await storage.createMessageOwnership({
          messageId: msg.id,
          ownerUserId: ownership.ownerUserId,
          ownerRole: ownership.ownerRole,
          agentId: ownership.agentId,
          clientId: ownership.clientId,
          rangeId: ownership.rangeId,
          rangeName: ownership.rangeName,
          numberId: ownership.numberId,
          payout: ownership.payout,
          agentPayout: ownership.agentPayout,
          clientPayout: ownership.clientPayout,
          currency: ownership.currency,
        });
        if (ownership.agentId) {
          setImmediate(() => triggerHttpForwarding(ownership.agentId!, {
            message_id: msg.id,
            number: msg.number,
            cli: msg.cllr,
            content: msg.content,
            received_at: msg.time,
            range: msg.range,
            provider: msg.provider,
          }));
        }
      } catch {}

      addedCount++;
    } catch {}
  });

  return { added: addedCount, lastDate: latestDate };
}

const connectionTimers = new Map<string, NodeJS.Timeout>();
const connectionLocks = new Map<string, boolean>();
const consecutiveErrors = new Map<string, number>();
const activeFetchers = new Set<string>();

const MAX_BACKOFF_SECONDS = 300; // 5 minutes max backoff (never permanently disable)

function getBackoffInterval(connectionId: string, baseIntervalMs: number): number {
  const errors = consecutiveErrors.get(connectionId) || 0;
  if (errors === 0) return baseIntervalMs;
  // Use at least 1000ms as the base for backoff even when interval is 0
  const effectiveBase = Math.max(baseIntervalMs, 1000);
  const backoffMs = Math.min(effectiveBase * Math.pow(2, errors), MAX_BACKOFF_SECONDS * 1000);
  return backoffMs;
}

async function runAutoFetch(connection: ApiConnection) {
  if (connectionLocks.get(connection.id)) return;
  connectionLocks.set(connection.id, true);

  try {
    const { added, lastDate } = await fetchFromConnection(connection);

    await storage.updateApiConnectionStatus(connection.id, 'online');
    consecutiveErrors.set(connection.id, 0);

    if (lastDate) {
      await storage.updateApiConnectionFetchInfo(connection.id, lastDate, added);
    } else if (added > 0) {
      await storage.updateApiConnectionFetchInfo(connection.id, '', added);
    }

    if (added > 0) {
      console.log(`[auto-fetch] ${connection.name}: fetched ${added} new record(s)`);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Auto-fetch failed';
    await storage.updateApiConnectionStatus(connection.id, 'error', msg);

    const errorCount = (consecutiveErrors.get(connection.id) || 0) + 1;
    consecutiveErrors.set(connection.id, errorCount);

    const nextDelay = getBackoffInterval(connection.id, ((connection.fetchIntervalSeconds ?? 0)) * 1000);
    console.log(`[auto-fetch] ${connection.name}: error - ${msg} (retry #${errorCount} in ${Math.round(nextDelay / 1000)}s)`);
    // NOTE: Connection is NEVER permanently disabled - it will keep retrying with backoff
  } finally {
    connectionLocks.set(connection.id, false);
  }
}

function scheduleNext(connectionId: string, delayMs: number) {
  if (!activeFetchers.has(connectionId)) return;

  const timer = setTimeout(async () => {
    if (!activeFetchers.has(connectionId)) return;

    try {
      const latest = await storage.getApiConnection(connectionId);
      if (!latest || !latest.isActive || !latest.autoFetch) {
        stopConnectionTimer(connectionId);
        return;
      }

      await runAutoFetch(latest);

      const baseInterval = ((latest.fetchIntervalSeconds ?? 0)) * 1000;
      const nextDelay = getBackoffInterval(connectionId, baseInterval);
      scheduleNext(connectionId, nextDelay);
    } catch (err) {
      console.log(`[auto-fetch] Timer error for ${connectionId}:`, err instanceof Error ? err.message : String(err));
      scheduleNext(connectionId, 30000);
    }
  }, delayMs);

  connectionTimers.set(connectionId, timer);
}

function startConnectionTimer(connection: ApiConnection) {
  stopConnectionTimer(connection.id);
  activeFetchers.add(connection.id);
  const baseInterval = ((connection.fetchIntervalSeconds ?? 0)) * 1000;

  runAutoFetch(connection).then(() => {
    const nextDelay = getBackoffInterval(connection.id, baseInterval);
    scheduleNext(connection.id, nextDelay);
  });

  console.log(`[auto-fetch] Started auto-fetch for "${connection.name}" every ${connection.fetchIntervalSeconds ?? 0}s`);
}

function stopConnectionTimer(id: string) {
  activeFetchers.delete(id);
  const timer = connectionTimers.get(id);
  if (timer) {
    clearTimeout(timer);
    connectionTimers.delete(id);
  }
  connectionLocks.delete(id);
  consecutiveErrors.delete(id);
  dedupCache.delete(id); // Clear dedup cache on stop so it re-initializes fresh on restart
}

export function stopAutoFetch(connectionId: string) {
  stopConnectionTimer(connectionId);
}

export function startAutoFetch(connection: ApiConnection) {
  if (connection.isActive && connection.autoFetch) {
    startConnectionTimer(connection);
  }
}

export async function restartAutoFetch(connectionId: string) {
  stopConnectionTimer(connectionId);
  const connection = await storage.getApiConnection(connectionId);
  if (connection && connection.isActive && connection.autoFetch) {
    startConnectionTimer(connection);
  }
}

export async function initAutoFetchService() {
  try {
    const connections = await storage.getActiveAutoFetchConnections();
    if (connections.length > 0) {
      console.log(`[auto-fetch] Starting ${connections.length} auto-fetch connection(s)...`);
      for (const conn of connections) {
        startConnectionTimer(conn);
      }
      console.log(`[auto-fetch] All ${connections.length} connection(s) started successfully`);
    } else {
      console.log('[auto-fetch] No active auto-fetch connections found');
    }
  } catch (err) {
    console.log('[auto-fetch] Failed to initialize:', err);
  }
}

export function stopAllAutoFetch() {
  connectionTimers.forEach((_, id) => {
    stopConnectionTimer(id);
  });
}
