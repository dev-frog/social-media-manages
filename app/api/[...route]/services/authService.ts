import UserModel from "../models/User";
import SessionModel from "../models/Session";
import RefreshTokenModel from "../models/RefreshToken";
import { RegisterUserParams } from "../types/user.type";
import { UNAUTHORIZED } from "@/lib/http-status";
import { generateAccessToken, generateRefreshToken } from "../utils/jwt.utils";
import { sendVerificationEmail as sendVerificationEmailUtil } from "../utils/email";
import crypto from "crypto";

interface CustomError extends Error {
  statusCode?: number;
}

const createError = (message: string, statusCode: number): CustomError => {
  const error = new Error(message) as CustomError;
  error.statusCode = statusCode;
  return error;
};

export const findUserByEmail = async (email: string) => {
  return await UserModel.findOne({ email: email.toLowerCase() }).lean();
};

export const findUserById = async (userId: string) => {
  return await UserModel.findById(userId).lean();
};

// * Authentication Services
export const registerUser = async ({
  email,
  password,
  fullName,
  emailVerificationToken,
  emailVerificationTokenExpiry,
}: RegisterUserParams) => {
  // Create user in database
  const user = await UserModel.create({
    email: email.toLowerCase(),
    password: password,
    fullName,
    hasAgreedToTerms: true,
    isEmailVerified: false,
    emailVerificationToken,
    emailVerificationTokenExpiry,
  });

  // Return user data without password
  return {
    id: user._id,
    email: user.email,
    fullName: user.fullName,
    isEmailVerified: user.isEmailVerified,
    hasAgreedToTerms: user.hasAgreedToTerms,
  };
};

export const loginUser = async (
  email: string,
  password: string,
  ipAddress?: string,
  userAgent?: string
) => {
  // 1. Find user by email (including password field)
  const user = await UserModel.findOne({ email: email.toLowerCase() }).select(
    "+password"
  );

  if (!user) {
    throw createError("Invalid email or password", UNAUTHORIZED);
  }

  // 2. Verify password
  const isPasswordValid = await user.validatePassword(password);

  if (!isPasswordValid) {
    throw createError("Invalid email or password", UNAUTHORIZED);
  }

  // 3. Check if email is verified (optional - uncomment if required)
  // if (!user.isEmailVerified) {
  //   throw createError("Please verify your email before logging in", UNAUTHORIZED);
  // }

  // 4. Generate access and refresh tokens
  const tokenPayload = {
    userId: user._id.toString(),
    email: user.email,
  };

  const accessToken = generateAccessToken(tokenPayload);
  const refreshToken = generateRefreshToken(tokenPayload);

  // 5. Store session
  const sessionExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
  await SessionModel.create({
    userId: user._id,
    accessToken,
    ipAddress,
    userAgent,
    expiresAt: sessionExpiresAt,
    isActive: true,
    lastActivityAt: new Date(),
  });

  // 6. Store refresh token
  const refreshTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
  await RefreshTokenModel.create({
    userId: user._id,
    token: refreshToken,
    expiresAt: refreshTokenExpiresAt,
    ipAddress,
    userAgent,
    isRevoked: false,
  });

  // 7. Update last login
  user.lastLogin = new Date();
  await user.save();

  // 8. Return tokens and user data
  return {
    accessToken,
    refreshToken,
    user: {
      id: user._id,
      email: user.email,
      fullName: user.fullName,
      isEmailVerified: user.isEmailVerified,
      hasAgreedToTerms: user.hasAgreedToTerms,
    },
  };
};

export const logoutUser = async (
  userId: string,
  refreshToken?: string,
  accessToken?: string
) => {
  // 1. Invalidate refresh token in database
  if (refreshToken) {
    const tokenDoc = await RefreshTokenModel.findOne({ token: refreshToken });

    if (tokenDoc) {
      tokenDoc.isRevoked = true;
      tokenDoc.revokedAt = new Date();
      tokenDoc.revokedReason = "User logout";
      await tokenDoc.save();
    }
  }

  // 2. Deactivate session with access token
  if (accessToken) {
    await SessionModel.updateOne(
      { userId, accessToken, isActive: true },
      {
        $set: {
          isActive: false,
        }
      }
    );
  }

  // 3. Alternative: Deactivate all user sessions if no specific token provided
  if (!accessToken && !refreshToken) {
    await SessionModel.updateMany(
      { userId, isActive: true },
      {
        $set: {
          isActive: false,
        }
      }
    );

    // Revoke all refresh tokens for this user
    await RefreshTokenModel.updateMany(
      { userId, isRevoked: false },
      {
        $set: {
          isRevoked: true,
          revokedAt: new Date(),
          revokedReason: "Logout all devices",
        },
      }
    );
  }

  return {
    message: "Logged out successfully",
  };
};

// * Email Verification Services
export const sendVerificationEmail = async (userId: string, email: string) => {
  // Generate verification token
  const emailVerificationToken = crypto.randomBytes(32).toString("hex");
  const emailVerificationTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  // Store token in database
  await UserModel.findByIdAndUpdate(userId, {
    emailVerificationToken,
    emailVerificationTokenExpiry,
  });

  // Send email with verification link
  await sendVerificationEmailUtil(email, emailVerificationToken);

  return {
    success: true,
    message: "Verification email sent successfully",
  };
};

export const verifyEmailToken = async (token: string) => {
  // Find user with this verification token
  const user = await UserModel.findOne({
    emailVerificationToken: token,
  });

  if (!user) {
    throw createError("Invalid or expired verification token", 400);
  }

  // Check if token is expired
  if (user.emailVerificationTokenExpiry && user.emailVerificationTokenExpiry < new Date()) {
    throw createError("Verification token has expired", 400);
  }

  // Update user's email verification status
  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationTokenExpiry = undefined;
  await user.save();

  return {
    success: true,
    message: "Email verified successfully",
  };
};

// * Token Management Services
export const refreshAccessToken = async (_refreshToken: string) => {
  // TODO: Implement token refresh
  // TODO: 1. Verify refresh token signature
  // TODO: 2. Find refresh token in database
  // TODO: 3. Check if token is expired or revoked
  // TODO: 4. Generate new access token
  // TODO: 5. Optional: Rotate refresh token
  // TODO: 6. Return new access token (and refresh token if rotated)
  throw new Error("Not implemented");
};

export const revokeRefreshToken = async (_refreshToken: string) => {
  // TODO: Implement token revocation
  // TODO: 1. Find refresh token in database
  // TODO: 2. Mark token as revoked
  // TODO: 3. Return success status
  throw new Error("Not implemented");
};

export const revokeAllUserTokens = async (_userId: string) => {
  // TODO: Implement revoke all tokens for a user
  // TODO: 1. Find all refresh tokens for user
  // TODO: 2. Mark all tokens as revoked
  // TODO: 3. Return success status
  throw new Error("Not implemented");
};

// * User Management Services (Self-Service)
export const changeUserPassword = async (
  _userId: string,
  _currentPassword: string,
  _newPassword: string
) => {
  // TODO: Implement password change
  // TODO: 1. Find user by ID
  // TODO: 2. Verify current password
  // TODO: 3. Validate new password
  // TODO: 4. Hash new password
  // TODO: 5. Update password in database
  // TODO: 6. Optional: Revoke all refresh tokens
  // TODO: 7. Return success status
  throw new Error("Not implemented");
};

// * Password Recovery Services
export const initiatePasswordReset = async (_email: string) => {
  // TODO: Implement password reset initiation
  // TODO: 1. Find user by email
  // TODO: 2. Generate password reset token
  // TODO: 3. Store token in database with expiration
  // TODO: 4. Send password reset email
  // TODO: 5. Return success status (even if user not found for security)
  throw new Error("Not implemented");
};

export const resetPasswordWithToken = async (
  _token: string,
  _newPassword: string
) => {
  // TODO: Implement password reset
  // TODO: 1. Find token in database
  // TODO: 2. Check if token is expired
  // TODO: 3. Validate new password
  // TODO: 4. Hash new password
  // TODO: 5. Update user password
  // TODO: 6. Delete used token
  // TODO: 7. Optional: Revoke all refresh tokens
  // TODO: 8. Return success status
  throw new Error("Not implemented");
};

// * Identity Provider (Social/Third-Party) Services
export const generateOAuthState = async (_provider: string) => {
  // TODO: Implement OAuth state generation
  // TODO: 1. Generate random state token
  // TODO: 2. Store state in database with expiration
  // TODO: 3. Return state token and authorization URL
  throw new Error("Not implemented");
};

export const handleOAuthCallback = async (
  _provider: string,
  _code: string,
  _state: string
) => {
  // TODO: Implement OAuth callback handling
  // TODO: 1. Verify state token
  // TODO: 2. Exchange code for access token with provider
  // TODO: 3. Fetch user profile from provider
  // TODO: 4. Find or create user in database
  // TODO: 5. Link provider account to user
  // TODO: 6. Generate access and refresh tokens
  // TODO: 7. Return tokens and user data
  throw new Error("Not implemented");
};
