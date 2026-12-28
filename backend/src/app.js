import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import authRoutes from "./routes/auth.routes.js";
import { checkDatabaseConnection } from "./config/database.js";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.corsOrigins,
    credentials: true,
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Root endpoint welcome message
app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "eLandRegistry Backend REST API is running",
    endpoints: {
      health: "/api/health",
      healthcheck: "/api/v1/healthcheck",
      auth: "/api/auth",
    },
  });
});

// Auth routes
app.use("/api/auth", authRoutes);

// Health check endpoints
app.get("/api/health", async (_req, res) => {
  const isDbConnected = await checkDatabaseConnection();
  res.status(isDbConnected ? 200 : 503).json({
    success: isDbConnected,
    message: isDbConnected ? "Backend is running" : "Database connection failed",
    database: isDbConnected ? "ok" : "error",
  });
});

app.get("/api/v1/healthcheck", async (_req, res) => {
  const isDbConnected = await checkDatabaseConnection();
  res.status(200).json({
    success: true,
    message: "System health check completed successfully",
    data: {
      api: "ok",
      database: isDbConnected ? "ok" : "error",
      blockchain: "not_configured",
      timestamp: new Date().toISOString(),
    },
  });
});

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
