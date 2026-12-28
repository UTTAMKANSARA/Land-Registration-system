import { jest } from "@jest/globals";
import request from "supertest";

const mockCheckDatabaseConnection = jest.fn();

await jest.unstable_mockModule("../src/config/database.js", () => ({
  db: {},
  checkDatabaseConnection: mockCheckDatabaseConnection,
  closeDatabaseConnection: jest.fn(),
}));

const { default: app } = await import("../src/app.js");

describe("Healthcheck & Routing", () => {
  it("GET /api/v1/healthcheck returns 200 with database ok when DB is reachable", async () => {
    mockCheckDatabaseConnection.mockResolvedValueOnce(true);

    const response = await request(app).get("/api/v1/healthcheck");

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("success", true);
    expect(response.body.data).toMatchObject({
      api: "ok",
      database: "ok",
      blockchain: "not_configured",
    });
    expect(response.body.data).toHaveProperty("timestamp");
  });

  it("GET /api/v1/healthcheck reports database error when DB is unreachable", async () => {
    mockCheckDatabaseConnection.mockResolvedValueOnce(false);

    const response = await request(app).get("/api/v1/healthcheck");

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      api: "ok",
      database: "error",
      blockchain: "not_configured",
    });
  });

  it("GET /api/health returns 503 when DB is unreachable", async () => {
    mockCheckDatabaseConnection.mockResolvedValueOnce(false);

    const response = await request(app).get("/api/health");

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      success: false,
      database: "error",
    });
  });

  it("returns 404 JSON for unknown endpoints", async () => {
    const response = await request(app).get("/api/v1/nonexistent-route");

    expect(response.status).toBe(404);
    expect(response.body).toHaveProperty("success", false);
    expect(response.body.error).toHaveProperty("code", "NOT_FOUND");
  });
});
