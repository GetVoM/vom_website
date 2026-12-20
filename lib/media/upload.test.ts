/**
 * Fetching and preparing an image Claude asks the site to upload. Run with `pnpm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { assertPublicHttpsUrl, isPrivateAddress, processImage } from "./upload.ts";

test("private, loopback, link-local and unique-local addresses are refused", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fc00::1", "fd12::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "::a9fe:a9fe", "::127.0.0.1", "64:ff9b::a9fe:a9fe", "64:ff9b::7f00:1", "fec0::1", "2002:a9fe:a9fe::1", "2002:7f00:1::1"]) {
    assert.equal(isPrivateAddress(ip), true, ip);
  }
});

test("public addresses are allowed", () => {
  for (const ip of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "2606:4700:4700::1111"]) assert.equal(isPrivateAddress(ip), false, ip);
});

test("only plain https addresses on port 443 pass", async () => {
  for (const url of ["http://example.com/a.png", "https://localhost/a.png", "https://user:pw@example.com/a.png", "https://example.com:8443/a.png", "https://127.0.0.1/a.png", "https://169.254.169.254/latest/meta-data", "https://[::1]/a.png", "ftp://example.com/a.png", "not a url"]) {
    await assert.rejects(() => assertPublicHttpsUrl(url), Error, url);
  }
});

test("a wide image is capped at 1600 px and encoded as WebP", async () => {
  const input = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#17BAA3" } }).png().toBuffer();
  const { data, width, height } = await processImage(input);
  assert.equal(width, 1600);
  assert.equal(height, 1067);
  assert.equal(data.subarray(0, 4).toString("latin1"), "RIFF");
  assert.equal(data.subarray(8, 12).toString("latin1"), "WEBP");
});

test("a small image is not enlarged", async () => {
  const input = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#FF7300" } }).jpeg().toBuffer();
  const { width, height } = await processImage(input);
  assert.equal(width, 400);
  assert.equal(height, 300);
});

test("bytes that are not an image are refused", async () => {
  await assert.rejects(() => processImage(Buffer.from("<html>not an image</html>")), Error);
});
