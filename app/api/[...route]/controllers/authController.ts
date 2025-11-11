import { Context } from "hono";
import * as authService from "../services/authService";
import { asyncHandler } from "../utils/asyncHandler";
import { BAD_REQUEST, CREATED, OK } from "@/lib/http-status";

// * Authentication Controllers
export const register = asyncHandler(async (c: Context) => {
  // TODO: Extract and validate request body
  const { email, password } = await c.req.json();
  const user = await authService.registerUser(email, password);
  return c.json({ success: true, data: user }, CREATED);
});

export const login = asyncHandler(async (c: Context) => {
  // TODO: Extract and validate request body
  const { email, password } = await c.req.json();
  const result = await authService.loginUser(email, password);
  return c.json({ success: true, data: result }, OK);
});

export const logout = asyncHandler(async (c: Context) => {
  // TODO: Extract userId from authenticated user context
  // TODO: Extract refresh token from body or cookies
  const { refreshToken } = await c.req.json();
  const userId = ""; // TODO: Get from auth middleware
  await authService.logoutUser(userId, refreshToken);
  return c.json({ success: true, message: "Logged out successfully" }, OK);
});

// * Email Verification Controllers
export const requestEmailVerification = asyncHandler(async (c: Context) => {
  // TODO: Extract userId and email from authenticated user context
  const userId = ""; // TODO: Get from auth middleware
  const email = ""; // TODO: Get from auth middleware
  await authService.sendVerificationEmail(userId, email);
  return c.json(
    {
      success: true,
      message: "Verification email sent successfully",
    },
    200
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
    200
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
    200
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
    OK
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
    OK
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
    OK
  );
});

// * Identity Provider (Social/Third-Party) Controllers
export const socialAuth = asyncHandler(async (c: Context) => {
  const provider = c.req.param("provider");
  // TODO: Validate provider is supported
  const { state, authUrl } = await authService.generateOAuthState(provider);
  return c.redirect(authUrl);
});
