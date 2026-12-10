import { Injectable, Optional } from '@nestjs/common';
import { ApiProblem } from '../../../../common/http/filters/api-problem';

const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;
const PAIR_MAX_FAILURES = 5;
const IP_MAX_FAILURES = 30;
const MAX_KEYS = 10_000;

interface CounterEntry {
  timestamps: number[];
  blockedUntil: number;
}

@Injectable()
export class AuthRateLimiterService {
  private readonly pairCounters = new Map<string, CounterEntry>();
  private readonly ipCounters = new Map<string, CounterEntry>();
  private readonly now: () => number;

  constructor(@Optional() nowProvider?: () => number) {
    this.now = nowProvider ?? (() => Date.now());
  }

  private normalizeIp(ip?: string): string {
    const trimmed = ip?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : 'unknown';
  }

  private pairKey(ip: string, identifier: string): string {
    return `${ip}:${identifier.trim().toLowerCase()}`;
  }

  private pruneAndCheck(map: Map<string, CounterEntry>, key: string, now: number): number | null {
    const entry = map.get(key);
    if (!entry) return null;
    if (entry.blockedUntil > now) {
      return Math.max(1, Math.ceil((entry.blockedUntil - now) / 1000));
    }
    entry.blockedUntil = 0;
    entry.timestamps = entry.timestamps.filter(ts => now - ts < WINDOW_MS);
    if (entry.timestamps.length === 0) {
      map.delete(key);
    }
    return null;
  }

  private recordInMap(
    map: Map<string, CounterEntry>,
    key: string,
    limit: number,
    now: number,
  ): void {
    let entry = map.get(key);
    if (!entry) {
      if (map.size >= MAX_KEYS) {
        this.evictExpired(map, now);
      }
      entry = { timestamps: [], blockedUntil: 0 };
      map.set(key, entry);
    }
    if (entry.blockedUntil > now) return;
    entry.timestamps = entry.timestamps.filter(ts => now - ts < WINDOW_MS);
    entry.timestamps.push(now);
    if (entry.timestamps.length >= limit) {
      entry.blockedUntil = now + BLOCK_MS;
      entry.timestamps = [];
    }
  }

  private evictExpired(map: Map<string, CounterEntry>, now: number): void {
    for (const [k, entry] of map.entries()) {
      if (entry.blockedUntil <= now) {
        const recent = entry.timestamps.filter(ts => now - ts < WINDOW_MS);
        if (recent.length === 0) map.delete(k);
        else entry.timestamps = recent;
      }
    }
  }

  assertAllowed(ip: string | undefined, identifier: string): void {
    const now = this.now();
    const normalizedIp = this.normalizeIp(ip);
    const ipRetry = this.pruneAndCheck(this.ipCounters, normalizedIp, now);
    const pairRetry = this.pruneAndCheck(this.pairCounters, this.pairKey(normalizedIp, identifier), now);
    const retryAfter = Math.max(ipRetry ?? 0, pairRetry ?? 0);
    if (retryAfter > 0) {
      throw new ApiProblem('RATE_LIMIT_EXCEEDED', retryAfter);
    }
  }

  recordFailure(ip: string | undefined, identifier: string): void {
    const now = this.now();
    const normalizedIp = this.normalizeIp(ip);
    this.recordInMap(this.pairCounters, this.pairKey(normalizedIp, identifier), PAIR_MAX_FAILURES, now);
    this.recordInMap(this.ipCounters, normalizedIp, IP_MAX_FAILURES, now);
  }

  recordSuccess(ip: string | undefined, identifier: string): void {
    const normalizedIp = this.normalizeIp(ip);
    this.pairCounters.delete(this.pairKey(normalizedIp, identifier));
  }
}
