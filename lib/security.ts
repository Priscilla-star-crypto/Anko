import { NextRequest } from "next/server";

const RATE_LIMIT_BUCKETS = new Map<string, { count: number; resetAt: number }>();
const MAX_RATE_LIMIT_BUCKETS = 2000;

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "anonymous";
}

export function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();

  if (RATE_LIMIT_BUCKETS.size > MAX_RATE_LIMIT_BUCKETS) {
    for (const [key, entry] of RATE_LIMIT_BUCKETS.entries()) {
      if (entry.resetAt <= now) {
        RATE_LIMIT_BUCKETS.delete(key);
      }
    }
  }

  const existing = RATE_LIMIT_BUCKETS.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    RATE_LIMIT_BUCKETS.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function sanitizeSearchQuery(raw: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

const ALLOWED_IMAGE_AND_CREDIT_HOSTS = new Set([
  "images.unsplash.com",
  "unsplash.com",
  "www.unsplash.com",
  "api.unsplash.com",
  "upload.wikimedia.org",
  "commons.wikimedia.org",
]);

export function sanitizeExternalHttpsUrl(
  rawUrl: string | undefined,
  fallback = "",
  allowedHosts: Set<string> = ALLOWED_IMAGE_AND_CREDIT_HOSTS
): string {
  if (!rawUrl) return fallback;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return fallback;
    if (parsed.port !== "" || parsed.username !== "" || parsed.password !== "") {
      return fallback;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (!allowedHosts.has(hostname)) {
      return fallback;
    }
    return parsed.toString();
  } catch {
    return fallback;
  }
}

const UNSPLASH_DOWNLOAD_PATH_RE = /^\/photos\/[A-Za-z0-9_-]{1,64}\/download\/?$/;

export function parseSafeUnsplashDownloadLocation(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return null;
    if (parsed.hostname.toLowerCase() !== "api.unsplash.com") return null;
    if (parsed.port !== "" || parsed.username !== "" || parsed.password !== "") {
      return null;
    }
    if (!UNSPLASH_DOWNLOAD_PATH_RE.test(parsed.pathname)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
