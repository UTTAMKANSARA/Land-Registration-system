import "dotenv/config";

const isProduction = process.env.NODE_ENV === "production";

function resolveJwtSecret() {
  const secret = process.env.JWT_SECRET || process.env.JWT_ACCESS_SECRET;
  if (secret) return secret;
  if (isProduction) {
    throw new Error("JWT_SECRET or JWT_ACCESS_SECRET must be set in production");
  }
  return "dev_only_jwt_secret_change_in_production";
}

function resolveAadhaarSecret() {
  const secret = process.env.AADHAAR_HASH_SECRET || process.env.JWT_SECRET || process.env.JWT_ACCESS_SECRET;
  if (secret) return secret;
  if (isProduction) {
    throw new Error("AADHAAR_HASH_SECRET must be set in production");
  }
  return "dev_only_aadhaar_pepper_change_in_production";
}

function resolveCorsOrigins() {
  const configured = [process.env.CORS_ORIGIN, process.env.FRONTEND_URL]
    .filter(Boolean)
    .flatMap((value) => value.split(","))
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (isProduction && configured.length > 0) {
    return Array.from(new Set(configured));
  }

  return Array.from(
    new Set([...configured, "http://localhost:3000", "http://localhost:3001"]),
  );
}

export const env = {
  port: parseInt(process.env.PORT || "5000", 10),
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction,
  databaseUrl:
    process.env.DATABASE_URL ||
    "postgresql://elandregistry:development_password@localhost:5432/elandregistry",
  jwtSecret: resolveJwtSecret(),
  jwtExpiresIn: process.env.JWT_ACCESS_EXPIRATION || "1d",
  aadhaarHashSecret: resolveAadhaarSecret(),
  corsOrigins: resolveCorsOrigins(),
};
