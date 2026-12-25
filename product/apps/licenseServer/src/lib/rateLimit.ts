import { LicenseError } from "@/lib/licenseError";

export interface LoginRateLimiter {
  consume(key: string, now: number): void;
}

// ACT: 单实例内存固定窗口限流，只防同一来源的短时暴力尝试；重启后清零，多实例部署时不共享。
export function createLoginRateLimiter(limit: number, windowMs: number): LoginRateLimiter {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return {
    consume(key, now) {
      if (limit <= 0) return;
      const bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        if (buckets.size > 10000) {
          for (const [bucketKey, value] of buckets) if (value.resetAt <= now) buckets.delete(bucketKey);
        }
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return;
      }
      if (bucket.count >= limit) {
        throw new LicenseError("TOO_MANY_REQUESTS", "请求过于频繁，请稍后重试", 429, { retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000) });
      }
      bucket.count += 1;
    },
  };
}
