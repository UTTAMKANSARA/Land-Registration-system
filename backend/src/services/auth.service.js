import { eq, or } from "drizzle-orm";
import { db } from "../config/database.js";
import { users } from "../db/schema.js";
import { hashPassword, comparePassword } from "../utils/password.js";
import { hashAadhaar, legacyHashAadhaar } from "../utils/identity.js";
import { AppError } from "../middleware/error.middleware.js";

export const registerUser = async ({ name, email, mobile, aadhaar, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedMobile = mobile?.trim() || null;
  const normalizedAadhaar = aadhaar?.replace(/\s/g, "") || null;

  const conflictConditions = [eq(users.email, normalizedEmail)];
  if (normalizedMobile) {
    conflictConditions.push(eq(users.mobile, normalizedMobile));
  }

  const existingUser = await db
    .select({ id: users.id })
    .from(users)
    .where(or(...conflictConditions));

  if (existingUser.length > 0) {
    throw new AppError("Email or mobile already registered", 409, "CONFLICT");
  }

  let aadhaarHash = null;
  if (normalizedAadhaar) {
    aadhaarHash = hashAadhaar(normalizedAadhaar);
    const legacyHash = legacyHashAadhaar(normalizedAadhaar);

    const existingAadhaar = await db
      .select({ id: users.id })
      .from(users)
      .where(
        or(
          eq(users.aadhaarHash, aadhaarHash),
          eq(users.aadhaarHash, legacyHash),
        ),
      );

    if (existingAadhaar.length > 0) {
      throw new AppError("Aadhaar is already registered", 409, "CONFLICT");
    }
  }

  const passwordHash = await hashPassword(password);

  const [user] = await db
    .insert(users)
    .values({
      name: name.trim(),
      email: normalizedEmail,
      mobile: normalizedMobile,
      aadhaarHash,
      passwordHash,
      authProvider: "local",
      role: "CITIZEN",
    })
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      mobile: users.mobile,
      role: users.role,
      createdAt: users.createdAt,
    });

  return user;
};

export const loginUser = async ({ identifier, password }) => {
  const value = identifier.trim();
  let user;

  if (value.includes("@")) {
    const result = await db
      .select()
      .from(users)
      .where(eq(users.email, value.toLowerCase()));

    user = result[0];
  } else {
    const aadhaar = value.replace(/\s/g, "");
    const aadhaarHash = hashAadhaar(aadhaar);
    const legacyHash = legacyHashAadhaar(aadhaar);

    const result = await db
      .select()
      .from(users)
      .where(
        or(
          eq(users.aadhaarHash, aadhaarHash),
          eq(users.aadhaarHash, legacyHash),
        ),
      );

    user = result[0];
  }

  if (!user || !user.passwordHash) {
    throw new AppError("Invalid credentials", 401, "INVALID_CREDENTIALS");
  }

  const passwordValid = await comparePassword(password, user.passwordHash);

  if (!passwordValid) {
    throw new AppError("Invalid credentials", 401, "INVALID_CREDENTIALS");
  }

  return user;
};

export const getUserById = async (userId) => {
  const result = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      mobile: users.mobile,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId));

  if (!result[0]) {
    throw new AppError("User not found", 404, "NOT_FOUND");
  }

  return result[0];
};
