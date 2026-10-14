import express from "express";
import cors from "cors";
import { z } from "zod";
import { prisma } from "./db";
import { resolveSafeTarget } from "./safeTarget";
import { executeCheck } from "./monitor";

export const app = express();
app.use(cors({
  origin: [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174"
  ]
}));
app.use(express.json({ limit: "20kb" }));

const endpointInput = z.object({
  name: z.string().trim().min(1).max(80),
  url: z.string().trim().url().max(2048),
  expectedStatus: z.number().int().min(100).max(599).default(200),
  timeoutMs: z.number().int().min(500).max(30000).default(5000),
  intervalSeconds: z.number().int().min(30).max(86400).default(300),
  enabled: z.boolean().default(true)
});

app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "api-sentinel" }));

app.get("/api/endpoints", async (_req, res, next) => {
  try {
    const endpoints = await prisma.endpoint.findMany({
      orderBy: { createdAt: "desc" },
      include: { checks: { orderBy: { checkedAt: "desc" }, take: 1 } }
    });
    res.json(endpoints);
  } catch (error) { next(error); }
});

app.post("/api/endpoints", async (req, res, next) => {
  try {
    const parsed = endpointInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid endpoint input.", details: parsed.error.flatten() });
    try { await resolveSafeTarget(parsed.data.url); }
    catch (e) { return res.status(400).json({ error: e instanceof Error ? e.message : "Unsafe target." }); }
    const endpoint = await prisma.endpoint.create({ data: parsed.data });
    res.status(201).json(endpoint);
  } catch (error) { next(error); }
});

app.put("/api/endpoints/:id", async (req, res, next) => {
  try {
    const parsed = endpointInput.partial().safeParse(req.body);
    if (!parsed.success || Object.keys(req.body ?? {}).length === 0) {
      return res.status(400).json({ error: "Provide valid endpoint fields to update." });
    }
    if (parsed.data.url) {
      try { await resolveSafeTarget(parsed.data.url); }
      catch (e) { return res.status(400).json({ error: e instanceof Error ? e.message : "Unsafe target." }); }
    }
    const endpoint = await prisma.endpoint.update({ where: { id: req.params.id }, data: parsed.data });
    res.json(endpoint);
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return res.status(404).json({ error: "Endpoint not found." });
    next(error);
  }
});

app.delete("/api/endpoints/:id", async (req, res, next) => {
  try {
    await prisma.endpoint.delete({ where: { id: req.params.id } });
    res.status(204).end();
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return res.status(404).json({ error: "Endpoint not found." });
    next(error);
  }
});

app.post("/api/endpoints/:id/check", async (req, res, next) => {
  try {
    const endpoint = await prisma.endpoint.findUnique({ where: { id: req.params.id } });
    if (!endpoint) return res.status(404).json({ error: "Endpoint not found." });
    const result = await executeCheck(endpoint);
    const saved = await prisma.healthCheck.create({
      data: { endpointId: endpoint.id, ...result }
    });
    res.status(201).json(saved);
  } catch (error) { next(error); }
});

app.get("/api/endpoints/:id/checks", async (req, res, next) => {
  try {
    const exists = await prisma.endpoint.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!exists) return res.status(404).json({ error: "Endpoint not found." });
    const checks = await prisma.healthCheck.findMany({
      where: { endpointId: req.params.id },
      orderBy: { checkedAt: "desc" },
      take: 100
    });
    res.json(checks);
  } catch (error) { next(error); }
});

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error." });
});
