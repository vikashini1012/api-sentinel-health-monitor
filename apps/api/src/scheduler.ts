import { prisma } from "./db";
import { executeCheck } from "./monitor";

// The local set prevents one API process from overlapping checks for the same
// endpoint. Scheduling itself is derived from persisted check history, so a
// restart does not reset every endpoint's interval clock.
const running = new Set<string>();

export function startScheduler() {
  const timer = setInterval(async () => {
    try {
      const endpoints = await prisma.endpoint.findMany({
        where: { enabled: true },
        include: {
          checks: {
            orderBy: { checkedAt: "desc" },
            take: 1,
          },
        },
      });
      const now = Date.now();
      for (const endpoint of endpoints) {
        if (running.has(endpoint.id)) continue;
        const lastCheckedAt = endpoint.checks[0]?.checkedAt.getTime() ?? 0;
        if (now - lastCheckedAt < endpoint.intervalSeconds * 1000) continue;

        running.add(endpoint.id);
        void executeCheck(endpoint)
          .then((result) => prisma.healthCheck.create({
            data: { endpointId: endpoint.id, ...result },
          }))
          .catch((error) => console.error("Scheduled check failed:", error))
          .finally(() => running.delete(endpoint.id));
      }
    } catch (error) {
      console.error("Scheduler iteration failed:", error);
    }
  }, 5000);

  return () => clearInterval(timer);
}
