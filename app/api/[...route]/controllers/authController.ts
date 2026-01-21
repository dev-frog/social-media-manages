import { Context } from "hono";
import * as authService from "../services/authService";
import { asyncHandler } from "../utils/asyncHandler";
import { BAD_REQUEST, CREATED, OK, CONFLICT } from "@/lib/http-status";
import crypto from "crypto";
import type { RegisterInput, LoginInput } from "../validators/auth.validator";

// * Authentication Controllers
export const register = asyncHandler(async (c: Context) => {
  // Get validated data from middleware
  const validatedData = c.get("validatedData") as RegisterInput;
  const { email, password, fullName } = validatedData;

  // Check if email is already registered
  const existsEmail = await authService.findUserByEmail(email);

  if (existsEmail) {
    return c.json(
      {
        success: false,
        message:
          "Unable to process registration with the provided credentials.",
        data: {},
      },
      CONFLICT,
    );
  }

  // Generate email verification token
  const emailVerificationToken = crypto.randomBytes(32).toString("hex");
  const emailVerificationTokenExpiry = new Date(
    Date.now() + 24 * 60 * 60 * 1000,
  ); // 24 hours

  const user = await authService.registerUser({
    email,
    password,
    fullName,
    emailVerificationToken,
    emailVerificationTokenExpiry,
  });

  // Send verification email
  try {
    await authService.sendVerificationEmail(user.id.toString(), email);
  } catch (error) {
    console.error("Failed to send verification email:", error);
    // Continue with registration even if email fails
  }

  return c.json({ success: true, data: user }, CREATED);
});

export const login = asyncHandler(async (c: Context) => {
  // Get validated data from middleware
  const validatedData = c.get("validatedData") as LoginInput;
  const { email, password } = validatedData;

  // Get IP address and user agent for session tracking
  const ipAddress =
    c.req.header("x-forwarded-for") || c.req.header("x-real-ip") || "unknown";
  const userAgent = c.req.header("user-agent") || "unknown";

  const result = await authService.loginUser(
    email,
    password,
    ipAddress,
    userAgent,
  );

  return c.json({ success: true, data: result }, OK);
});

export const logout = asyncHandler(async (c: Context) => {
  // Get userId from authenticated user context (set by authMiddleware)
  const user = c.get("user");
  const userId = user.userId;

  // Extract refresh token from body (optional)
  const body = await c.req.json().catch(() => ({}));
  const refreshToken = body.refreshToken;

  // Extract access token from Authorization header
  const authHeader = c.req.header("Authorization");
  const accessToken = authHeader?.startsWith("Bearer ")
    ? authHeader.substring(7)
    : undefined;

  const result = await authService.logoutUser(
    userId,
    refreshToken,
    accessToken,
  );

  return c.json({ success: true, message: result.message }, OK);
});

// * Email Verification Controllers
export const requestEmailVerification = asyncHandler(async (c: Context) => {
  // Extract userId and email from authenticated user context
  const user = c.get("user");
  const userId = user.userId;

  // Get user email from database
  const userData = await authService.findUserById(userId);
  if (!userData || Array.isArray(userData) || !("email" in userData)) {
    return c.json(
      {
        success: false,
        message: "User not found",
      },
      404,
    );
  }

  const result = await authService.sendVerificationEmail(
    userId,
    userData.email as string,
  );
  return c.json(result, 200);
});

export const resendVerificationEmail = asyncHandler(async (c: Context) => {
  // Get email from request body
  const { email } = await c.req.json();

  if (!email) {
    return c.json(
      { success: false, message: "Email is required" },
      BAD_REQUEST,
    );
  }

  // Check if user exists
  const user = await authService.findUserByEmail(email);

  // Always return success to prevent email enumeration
  if (!user || Array.isArray(user) || !("email" in user) || !("_id" in user)) {
    return c.json(
      {
        success: true,
        message:
          "If an account exists with this email, a verification link has been sent.",
      },
      200,
    );
  }

  // Check if email is already verified
  if (user.isEmailVerified) {
    return c.json(
      {
        success: true,
        message: "Email is already verified.",
      },
      200,
    );
  }

  // Send verification email
  try {
    await authService.sendVerificationEmail(String(user._id), email);
  } catch (error) {
    console.error("Failed to send verification email:", error);
  }

  return c.json(
    {
      success: true,
      message:
        "If an account exists with this email, a verification link has been sent.",
    },
    200,
  );
});

export const verifyEmail = asyncHandler(async (c: Context) => {
  const token = c.req.query("token");
  if (!token) {
    return c.json({ success: false, error: "Token is required" }, BAD_REQUEST);
  }
  await authService.verifyEmailToken(token);
  return c.json(
    {
      success: true,
      message: "Email verified successfully",
    },
    200,
  );
});

// * Token Management Controllers
export const refreshToken = asyncHandler(async (c: Context) => {
  // TODO: Extract refresh token from body or cookies
  const { refreshToken } = await c.req.json();
  const result = await authService.refreshAccessToken(refreshToken);
  return c.json({ success: true, data: result }, OK);
});

export const revokeToken = asyncHandler(async (c: Context) => {
  // TODO: Extract refresh token from body or cookies
  const { refreshToken } = await c.req.json();
  await authService.revokeRefreshToken(refreshToken);
  return c.json(
    {
      success: true,
      message: "Token revoked successfully",
    },
    200,
  );
});

// * User Management Controllers (Self-Service)
export const changePassword = asyncHandler(async (c: Context) => {
  // TODO: Extract userId from authenticated user context
  const { currentPassword, newPassword } = await c.req.json();
  const userId = ""; // TODO: Get from auth middleware
  await authService.changeUserPassword(userId, currentPassword, newPassword);
  return c.json(
    {
      success: true,
      message: "Password changed successfully",
    },
    OK,
  );
});

// * Password Recovery Controllers
export const forgotPassword = asyncHandler(async (c: Context) => {
  const { email } = await c.req.json();
  await authService.initiatePasswordReset(email);
  return c.json(
    {
      success: true,
      message: "Password reset email sent if account exists",
    },
    OK,
  );
});

export const resetPassword = asyncHandler(async (c: Context) => {
  const { token, newPassword } = await c.req.json();
  await authService.resetPasswordWithToken(token, newPassword);
  return c.json(
    {
      success: true,
      message: "Password reset successfully",
    },
    OK,
  );
});

// * Identity Provider (Social/Third-Party) Controllers
export const socialAuth = asyncHandler(async (c: Context) => {
  const provider = c.req.param("provider");
  // TODO: Validate provider is supported
  const { authUrl } = await authService.generateOAuthState(provider);
  return c.redirect(authUrl);
});
