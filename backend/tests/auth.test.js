import { jest } from "@jest/globals";
import request from "supertest";
import express from "express";

// In-memory store simulating PostgreSQL users table for auth tests
const usersStore = [];

const mockRegisterUser = jest.fn();
const mockLoginUser = jest.fn();
const mockGetUserById = jest.fn();

await jest.unstable_mockModule("../src/config/database.js", () => ({
  db: {},
  checkDatabaseConnection: jest.fn().mockResolvedValue(true),
  closeDatabaseConnection: jest.fn(),
}));

await jest.unstable_mockModule("../src/services/auth.service.js", () => ({
  registerUser: mockRegisterUser,
  loginUser: mockLoginUser,
  getUserById: mockGetUserById,
}));

const { default: app } = await import("../src/app.js");
const { authenticate, authorize } = await import(
  "../src/middleware/auth.middleware.js"
);
const { generateToken } = await import("../src/utils/jwt.js");

describe("Citizen Authentication & RBAC", () => {
  beforeEach(() => {
    usersStore.length = 0;

    mockRegisterUser.mockImplementation(async ({ name, email, mobile, aadhaar, password }) => {
      const { hashPassword } = await import("../src/utils/password.js");
      const { hashAadhaar } = await import("../src/utils/identity.js");
      const { AppError } = await import("../src/middleware/error.middleware.js");

      const normalizedEmail = email.trim().toLowerCase();
      const normalizedMobile = mobile?.trim() || null;
      const normalizedAadhaar = aadhaar?.replace(/\s/g, "") || null;

      if (
        usersStore.some(
          (u) =>
            u.email === normalizedEmail ||
            (normalizedMobile && u.mobile === normalizedMobile),
        )
      ) {
        throw new AppError("Email or mobile already registered", 409, "CONFLICT");
      }

      let aadhaarHash = null;
      if (normalizedAadhaar) {
        aadhaarHash = hashAadhaar(normalizedAadhaar);
        if (usersStore.some((u) => u.aadhaarHash === aadhaarHash)) {
          throw new AppError("Aadhaar is already registered", 409, "CONFLICT");
        }
      }

      const passwordHash = await hashPassword(password);
      const newUser = {
        id: `user-${usersStore.length + 1}`,
        name: name.trim(),
        email: normalizedEmail,
        mobile: normalizedMobile,
        aadhaarHash,
        passwordHash,
        role: "CITIZEN",
        createdAt: new Date().toISOString(),
      };
      usersStore.push(newUser);

      const { passwordHash: _ph, aadhaarHash: _ah, ...safeUser } = newUser;
      return safeUser;
    });

    mockLoginUser.mockImplementation(async ({ identifier, password }) => {
      const { comparePassword } = await import("../src/utils/password.js");
      const { hashAadhaar } = await import("../src/utils/identity.js");
      const { AppError } = await import("../src/middleware/error.middleware.js");

      const value = identifier.trim();
      const user = value.includes("@")
        ? usersStore.find((u) => u.email === value.toLowerCase())
        : usersStore.find((u) => u.aadhaarHash === hashAadhaar(value));

      if (!user || !user.passwordHash) {
        throw new AppError("Invalid credentials", 401, "INVALID_CREDENTIALS");
      }

      const valid = await comparePassword(password, user.passwordHash);
      if (!valid) {
        throw new AppError("Invalid credentials", 401, "INVALID_CREDENTIALS");
      }

      return user;
    });

    mockGetUserById.mockImplementation(async (userId) => {
      const { AppError } = await import("../src/middleware/error.middleware.js");
      const user = usersStore.find((u) => u.id === userId);
      if (!user) throw new AppError("User not found", 404, "NOT_FOUND");
      const { passwordHash: _ph, aadhaarHash: _ah, ...safeUser } = user;
      return safeUser;
    });
  });

  it("registers a citizen with valid payload and rejects invalid payload", async () => {
    const invalidRes = await request(app).post("/api/auth/register").send({
      name: "A",
      email: "not-an-email",
      password: "123",
    });

    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe("VALIDATION_ERROR");

    const validRes = await request(app).post("/api/auth/register").send({
      name: "Ramesh Kumar",
      email: "ramesh@example.com",
      mobile: "9876543210",
      aadhaar: "1234 5678 9012",
      password: "Password@123",
    });

    expect(validRes.status).toBe(201);
    expect(validRes.body.success).toBe(true);
    expect(validRes.body.user).toMatchObject({
      name: "Ramesh Kumar",
      email: "ramesh@example.com",
      role: "CITIZEN",
    });
  });

  it("registers a citizen without optional mobile and aadhaar", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Sita Devi",
      email: "sita@example.com",
      password: "Password@123",
    });

    expect(res.status).toBe(201);
    expect(res.body.user.mobile).toBeNull();
  });

  it("prevents duplicate registration with 409 Conflict", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Ramesh Kumar",
      email: "ramesh@example.com",
      password: "Password@123",
    });

    const dupRes = await request(app).post("/api/auth/register").send({
      name: "Ramesh Kumar",
      email: "ramesh@example.com",
      password: "Password@123",
    });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe("CONFLICT");
  });

  it("logs in with email or Aadhaar and accesses /api/auth/me", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Ramesh Kumar",
      email: "ramesh@example.com",
      aadhaar: "123456789012",
      password: "Password@123",
    });

    const emailLogin = await request(app).post("/api/auth/login").send({
      identifier: "ramesh@example.com",
      password: "Password@123",
    });

    expect(emailLogin.status).toBe(200);
    expect(emailLogin.body.token).toBeTruthy();

    const aadhaarLogin = await request(app).post("/api/auth/login").send({
      identifier: "1234 5678 9012",
      password: "Password@123",
    });

    expect(aadhaarLogin.status).toBe(200);

    const meUnauthorized = await request(app).get("/api/auth/me");
    expect(meUnauthorized.status).toBe(401);

    const meAuthorized = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${emailLogin.body.token}`);

    expect(meAuthorized.status).toBe(200);
    expect(meAuthorized.body.user.email).toBe("ramesh@example.com");
  });

  it("rejects invalid credentials with 401", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Ramesh Kumar",
      email: "ramesh@example.com",
      password: "Password@123",
    });

    const res = await request(app).post("/api/auth/login").send({
      identifier: "ramesh@example.com",
      password: "WrongPassword",
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("enforces role-based authorization via authorize middleware", async () => {
    const testApp = express();
    testApp.get("/lro-only", authenticate, authorize("LRO", "ADMIN"), (_req, res) =>
      res.json({ ok: true }),
    );
    testApp.get("/citizen-ok", authenticate, authorize("CITIZEN"), (_req, res) =>
      res.json({ ok: true }),
    );

    const citizenToken = generateToken({ id: "u1", role: "CITIZEN" });
    const lroToken = generateToken({ id: "u2", role: "LRO" });

    const forbidden = await request(testApp)
      .get("/lro-only")
      .set("Authorization", `Bearer ${citizenToken}`);
    expect(forbidden.status).toBe(403);

    const allowedLro = await request(testApp)
      .get("/lro-only")
      .set("Authorization", `Bearer ${lroToken}`);
    expect(allowedLro.status).toBe(200);

    const allowedCitizen = await request(testApp)
      .get("/citizen-ok")
      .set("Authorization", `Bearer ${citizenToken}`);
    expect(allowedCitizen.status).toBe(200);
  });
});
