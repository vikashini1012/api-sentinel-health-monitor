import { app } from "./app";
import { prisma } from "./db";
import { startScheduler } from "./scheduler";

const port = Number(process.env.API_PORT || 5000);
const server = app.listen(port, "0.0.0.0", () => {
  console.log(`API Sentinel API running at http://localhost:${port}`);
});
const stopScheduler = startScheduler();

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received; shutting down API Sentinel`);
  stopScheduler();
  const forceExit = setTimeout(() => process.exit(1), 10_000);
  forceExit.unref();
  server.close(async () => {
    try {
      await prisma.$disconnect();
      clearTimeout(forceExit);
      process.exit(0);
    } catch (error) {
      console.error("Database disconnect failed:", error);
      process.exit(1);
    }
  });
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
