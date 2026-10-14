import { app } from "./app";
import { prisma } from "./db";
import { startScheduler } from "./scheduler";

const port = Number(process.env.API_PORT || 5000);
const server = app.listen(port, () => {
  console.log(`API Sentinel API running at http://localhost:${port}`);
  startScheduler();
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
}
process.on("SIGINT", () => { void shutdown(); });
process.on("SIGTERM", () => { void shutdown(); });
