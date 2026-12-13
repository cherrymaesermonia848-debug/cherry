import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import rateLimit, { getClientIp } from "@/lib/rate_limit";

const request = (ipHeaders: Record<string, string> = {}) =>
  new NextRequest("http://localhost/test", { headers: ipHeaders });
let ipSequence = 0;
const uniqueIp = () => `unit-test-${++ipSequence}`;

describe("getClientIp", () => {
  it("uses the first forwarded IP when the proxy supplies a chain", () => {
    expect(getClientIp(request({ "x-forwarded-for": "203.0.113.4, 10.0.0.2" }))).toBe("203.0.113.4");
  });

  it("falls back to x-real-ip and then unknown", () => {
    expect(getClientIp(request({ "x-real-ip": "198.51.100.8" }))).toBe("198.51.100.8");
    expect(getClientIp(request())).toBe("unknown");
  });
});

describe("rateLimit", () => {
  afterEach(() => vi.useRealTimers());

  it("allows exactly max requests and then denies additional requests", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const req = request({ "x-real-ip": uniqueIp() });

    expect(rateLimit(req, { windowMs: 1000, max: 2, keyPrefix: "limit-test" }).allowed).toBe(true);
    expect(rateLimit(req, { windowMs: 1000, max: 2, keyPrefix: "limit-test" }).allowed).toBe(true);
    expect(rateLimit(req, { windowMs: 1000, max: 2, keyPrefix: "limit-test" })).toMatchObject({
      allowed: false,
      remaining: 0,
    });
  });

  it("starts a fresh window exactly at resetAt", () => {
    vi.useFakeTimers();
    const startedAt = new Date("2026-01-01T00:00:00Z");
    vi.setSystemTime(startedAt);
    const req = request({ "x-real-ip": uniqueIp() });
    const first = rateLimit(req, { windowMs: 1000, max: 1, keyPrefix: "boundary-test" });

    vi.setSystemTime(new Date(first.resetAt));
    expect(rateLimit(req, { windowMs: 1000, max: 1, keyPrefix: "boundary-test" })).toMatchObject({
      allowed: true,
      remaining: 0,
    });
  });

  it("keeps clients and prefixes in separate buckets", () => {
    const firstIp = request({ "x-real-ip": uniqueIp() });
    const otherIp = request({ "x-real-ip": uniqueIp() });

    expect(rateLimit(firstIp, { windowMs: 1000, max: 1, keyPrefix: "scope-a" }).allowed).toBe(true);
    expect(rateLimit(otherIp, { windowMs: 1000, max: 1, keyPrefix: "scope-a" }).allowed).toBe(true);
    expect(rateLimit(firstIp, { windowMs: 1000, max: 1, keyPrefix: "scope-b" }).allowed).toBe(true);
  });
});
