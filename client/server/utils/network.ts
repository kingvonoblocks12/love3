import type { Request } from "express";

/**
 * Robust IP extraction helper that accounts for various proxy headers.
 */
export function getClientIp(req: Request): string {
  // Common headers sent by proxies (Cloudflare, Nginx, etc.)
  const cfIp = req.headers['cf-connecting-ip'];
  const trueClientIp = req.headers['true-client-ip'];
  const forwardedFor = req.headers['x-forwarded-for'];
  const realIp = req.headers['x-real-ip'];
  
  // 1. Prioritize Cloudflare/CDN specific headers
  if (cfIp) return cfIp.toString();
  if (trueClientIp) return trueClientIp.toString();
  
  // 2. Standard X-Forwarded-For (can be a comma-separated list: "client, proxy1, proxy2")
  if (typeof forwardedFor === 'string') {
    return forwardedFor.split(',')[0].trim();
  } else if (Array.isArray(forwardedFor)) {
    return forwardedFor[0].trim();
  }
  
  // 3. Nginx X-Real-IP
  if (realIp) return realIp.toString();
  
  // 4. Express req.ip (populated if "trust proxy" is set)
  if (req.ip) return req.ip;
  
  // 5. Fallback to socket remote address
  return req.socket?.remoteAddress || 'unknown';
}
