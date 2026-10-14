import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

vi.mock("./db", () => ({
  prisma: {
    endpoint: { findMany: vi.fn().mockResolvedValue([]) }
  }
}));

import { app } from "./app";

describe("API health", () => {
  afterEach(() => vi.clearAllMocks());
  it("returns service health", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });
  it("returns an endpoint list", async () => {
    const response = await request(app).get("/api/endpoints");
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});
