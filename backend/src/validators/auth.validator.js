import { z } from "zod";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(150, "Name must be at most 150 characters"),

  email: z.string().trim().email("Invalid email address"),

  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Invalid mobile number")
    .optional()
    .or(z.literal("")),

  aadhaar: z
    .string()
    .trim()
    .regex(/^\d{4}\s?\d{4}\s?\d{4}$/, "Invalid Aadhaar number")
    .optional()
    .or(z.literal("")),

  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Email or Aadhaar number is required"),

  password: z.string().min(1, "Password is required"),
});
