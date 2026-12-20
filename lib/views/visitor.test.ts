/**
 * Telling visitors apart for the view counter. Run with `pnpm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bloomPositions, clientIp, isBot, visitorHash } from "./visitor.ts";

const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";

test("the same visitor gives the same hash and the same bit positions", () => {
  const a = visitorHash("1.2.3.4", SAFARI, "secret");
  const b = visitorHash("1.2.3.4", SAFARI, "secret");
  assert.deepEqual(a, b);
  assert.deepEqual(bloomPositions(a), bloomPositions(b));
});

test("a different user agent, address or secret gives a different hash", () => {
  const base = visitorHash("1.2.3.4", SAFARI, "secret");
  assert.notDeepEqual(base, visitorHash("1.2.3.4", CHROME, "secret"));
  assert.notDeepEqual(base, visitorHash("1.2.3.5", SAFARI, "secret"));
  assert.notDeepEqual(base, visitorHash("1.2.3.4", SAFARI, "other"));
});

test("bit positions are three integers inside the 65,536-bit filter", () => {
  for (const ip of ["1.1.1.1", "8.8.8.8", "2606:4700::1111", "203.0.113.9"]) {
    const positions = bloomPositions(visitorHash(ip, CHROME, "secret"));
    assert.equal(positions.length, 3);
    for (const position of positions) assert.ok(Number.isInteger(position) && position >= 0 && position < 65536, String(position));
  }
});

test("crawlers, scripts and empty agents are bots", () => {
  for (const agent of ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "Mozilla/5.0 (compatible; bingbot/2.0)", "Mozilla/5.0 (compatible; AhrefsBot/7.0)", "Mozilla/5.0 HeadlessChrome/120.0", "curl/8.4.0", "python-requests/2.31", ""]) {
    assert.equal(isBot(agent), true, agent);
  }
});

test("ordinary browsers are not bots", () => {
  assert.equal(isBot(SAFARI), false);
  assert.equal(isBot(CHROME), false);
});

test("the address is the first one in x-forwarded-for, else x-real-ip", () => {
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" })), "1.2.3.4");
  assert.equal(clientIp(new Headers({ "x-real-ip": "9.9.9.9" })), "9.9.9.9");
  assert.equal(clientIp(new Headers()), null);
});
