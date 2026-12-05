import { describe, expect, it } from "vitest";
import { isPublicIPv4, resolveSafeTarget } from "./safeTarget";

describe("resolveSafeTarget", () => {
  it("rejects non-HTTP protocols", async () => {
    await expect(resolveSafeTarget("file:///etc/passwd")).rejects.toThrow(/HTTP and HTTPS/);
  });
  it("rejects localhost", async () => {
    await expect(resolveSafeTarget("http://localhost:5000")).rejects.toThrow(/Local hostnames/);
  });
  it("rejects URL credentials", async () => {
    await expect(resolveSafeTarget("https://user:pass@example.com")).rejects.toThrow(/credentials/);
  });
  it("rejects IP-literal destinations", async () => {
    await expect(resolveSafeTarget("http://8.8.8.8")).rejects.toThrow(/IP-literal/);
  });
});

describe("public IPv4 classification", () => {
  it.each([
    "10.0.0.1",
    "127.0.0.1",
    "169.254.10.20",
    "172.16.0.5",
    "192.168.1.1",
    "100.64.0.1",
    "192.0.2.10",
    "192.31.196.1",
    "198.18.0.1",
    "198.51.100.25",
    "203.0.113.7",
    "224.0.0.1",
    "240.0.0.1",
  ])("rejects non-public address %s", (address) => {
    expect(isPublicIPv4(address)).toBe(false);
  });

  it.each(["1.1.1.1", "8.8.8.8", "93.184.216.34"])(
    "accepts public address %s",
    (address) => {
      expect(isPublicIPv4(address)).toBe(true);
    },
  );

  it("rejects malformed values", () => {
    expect(isPublicIPv4("not-an-ip")).toBe(false);
    expect(isPublicIPv4("::1")).toBe(false);
  });
});
