import http from "node:http";
import https from "node:https";
import { performance } from "node:perf_hooks";
import { resolveSafeTarget } from "./safeTarget";

function requestPinned(url: URL, ipv4: string[], timeoutMs: number): Promise<{ statusCode: number; latencyMs: number }> {
  return new Promise((resolve, reject) => {
    const started = performance.now();
    let settled = false;
    const finishError = (err: Error) => { if (!settled) { settled = true; reject(err); } };
    const transport = url.protocol === "https:" ? https : http;
    let index = 0;
    const req = transport.request(url, {
      method: "GET",
      timeout: timeoutMs,
      headers: { "User-Agent": "API-Sentinel/0.1", "Accept": "*/*", "Connection": "close" },
      // Pin the request to the addresses validated above to reduce DNS-rebinding exposure.
      lookup: (_hostname, options, callback: any) => {
        if (options && options.all) {
          callback(null, ipv4.map(address => ({ address, family: 4 })));
        } else {
          const address = ipv4[index++ % ipv4.length];
          callback(null, address, 4);
        }
      }
    }, res => {
      if (settled) return;
      settled = true;
      // Health checks need response headers, not the full response body. Destroying
      // the response here prevents a target from making the monitor download an
      // unbounded payload. Latency therefore measures time to response headers.
      const statusCode = res.statusCode ?? 0;
      const latencyMs = Math.round(performance.now() - started);
      res.destroy();
      resolve({ statusCode, latencyMs });
    });
    req.on("timeout", () => req.destroy(new Error(`Request timed out after ${timeoutMs} ms.`)));
    req.on("error", finishError);
    req.end();
  });
}

export async function executeCheck(endpoint: { url: string; expectedStatus: number; timeoutMs: number }) {
  const checkedAt = new Date();
  try {
    const target = await resolveSafeTarget(endpoint.url);
    const result = await requestPinned(target.url, target.ipv4, endpoint.timeoutMs);
    return {
      checkedAt,
      success: result.statusCode === endpoint.expectedStatus,
      statusCode: result.statusCode,
      latencyMs: result.latencyMs,
      error: result.statusCode === endpoint.expectedStatus ? null : `Expected HTTP ${endpoint.expectedStatus}, received HTTP ${result.statusCode}.`
    };
  } catch (error) {
    return {
      checkedAt,
      success: false,
      statusCode: null,
      latencyMs: null,
      error: error instanceof Error ? error.message : "Unknown monitoring error."
    };
  }
}
