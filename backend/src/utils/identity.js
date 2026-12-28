import crypto from "crypto";
import { env } from "../config/env.js";

export const normalizeAadhaar = (aadhaar) => aadhaar.replace(/\s/g, "");

export const hashAadhaar = (aadhaar) => {
  const normalized = normalizeAadhaar(aadhaar);
  return crypto
    .createHmac("sha256", env.aadhaarHashSecret)
    .update(normalized)
    .digest("hex");
};

export const legacyHashAadhaar = (aadhaar) => {
  const normalized = normalizeAadhaar(aadhaar);
  return crypto.createHash("sha256").update(normalized).digest("hex");
};
