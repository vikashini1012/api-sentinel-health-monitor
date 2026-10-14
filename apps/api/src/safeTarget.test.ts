import { describe, expect, it } from "vitest";
import { resolveSafeTarget } from "./safeTarget";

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
