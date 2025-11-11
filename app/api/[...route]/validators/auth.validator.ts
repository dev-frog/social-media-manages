import { z } from "zod";

export const registerSchema = z.object({
  email: z
    .string()
    .nonempty("Email is required")
    .email({ message: "Please provide a valid email address" })
    .max(50, "Email cannot exceed 50 characters")
    .transform((val) => val.toLowerCase().trim()),

  password: z
    .string()
    .nonempty("Password is required")
    .min(8, "Password must be at least 8 characters")
    .max(32, "Password cannot exceed 32 characters")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
      "Password must contain at least one uppercase letter, one lowercase letter, and one number"
    ),

  fullName: z
    .string()
    .nonempty("Full name is required")
    .min(2, "Full name must be at least 2 characters")
    .max(50, "Full name cannot exceed 50 characters")
    .transform((val) => val.trim()),

  hasAgreedToTerms: z.boolean().refine((val) => val === true, {
    message: "You must accept the terms and conditions to create an account",
  }),
});

// Login schema
export const loginSchema = z.object({
  email: z
    .string()
    .nonempty("Email is required")
    .email({ message: "Please provide a valid email address" })
    .transform((val) => val.toLowerCase().trim()),

  password: z.string().nonempty("Password is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
