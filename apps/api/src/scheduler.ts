import { prisma } from "./db";
import { executeCheck } from "./monitor";

const running = new Set<string>();
const lastRun = new Map<string, number>();

export function startScheduler() {
  const timer = setInterval(async () => {
    try {
      const endpoints = await prisma.endpoint.findMany({ where: { enabled: true } });
      const now = Date.now();
      for (const endpoint of endpoints) {
        if (running.has(endpoint.id)) continue;
        const last = lastRun.get(endpoint.id) ?? 0;
        if (now - last < endpoint.intervalSeconds * 1000) continue;
        running.add(endpoint.id);
        lastRun.set(endpoint.id, now);
        void executeCheck(endpoint)
          .then(result => prisma.healthCheck.create({ data: { endpointId: endpoint.id, ...result } }))
          .catch(error => console.error("Scheduled check failed:", error))
          .finally(() => running.delete(endpoint.id));
      }
    } catch (error) { console.error("Scheduler iteration failed:", error); }
  }, 5000);
  return () => clearInterval(timer);
}
