import UserModel from "../models/User";
import SessionModel from "../models/Session";
import RefreshTokenModel from "../models/RefreshToken";
import OAuthStateModel from "../models/OAuthState";
import { RegisterUserParams } from "../types/user.type";
import { UNAUTHORIZED } from "@/lib/http-status";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from "../utils/jwt.utils";
import {
  sendVerificationEmail as sendVerificationEmailUtil,
  sendPasswordResetEmail,
} from "../utils/email";
import crypto from "crypto";

interface CustomError extends Error {
  statusCode?: number;
}

interface OAuthUserProfile {
  id: string;
  email: string;
  name?: string;
  picture?: string;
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
  userAgent?: string,
) => {
  // 1. Find user by email (including password field)
  const user = await UserModel.findOne({ email: email.toLowerCase() }).select(
    "+password",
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
  accessToken?: string,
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
        },
      },
    );
  }

  // 3. Alternative: Deactivate all user sessions if no specific token provided
  if (!accessToken && !refreshToken) {
    await SessionModel.updateMany(
      { userId, isActive: true },
      {
        $set: {
          isActive: false,
        },
      },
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
      },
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
  const emailVerificationTokenExpiry = new Date(
    Date.now() + 24 * 60 * 60 * 1000,
  ); // 24 hours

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
  if (
    user.emailVerificationTokenExpiry &&
    user.emailVerificationTokenExpiry < new Date()
  ) {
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
export const refreshAccessToken = async (refreshToken: string) => {
  // 1. Verify refresh token signature
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw createError("Invalid or expired refresh token", UNAUTHORIZED);
  }

  // 2. Find refresh token in database
  const tokenDoc = await RefreshTokenModel.findOne({
    token: refreshToken,
    userId: payload.userId,
  });

  if (!tokenDoc) {
    throw createError("Refresh token not found", UNAUTHORIZED);
  }

  // 3. Check if token is expired or revoked
  if (tokenDoc.isRevoked) {
    throw createError("Refresh token has been revoked", UNAUTHORIZED);
  }

  if (tokenDoc.isExpired()) {
    throw createError("Refresh token has expired", UNAUTHORIZED);
  }

  // 4. Generate new access token
  const newAccessToken = generateAccessToken({
    userId: payload.userId,
    email: payload.email,
  });

  // 5. Create new session for the access token
  const sessionExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
  await SessionModel.create({
    userId: payload.userId,
    accessToken: newAccessToken,
    ipAddress: tokenDoc.ipAddress,
    userAgent: tokenDoc.userAgent,
    expiresAt: sessionExpiresAt,
    isActive: true,
    lastActivityAt: new Date(),
  });

  // 6. Return new access token
  return {
    accessToken: newAccessToken,
    refreshToken: refreshToken, // Return same refresh token (not rotating)
  };
};

export const revokeRefreshToken = async (refreshToken: string) => {
  // 1. Find refresh token in database
  const tokenDoc = await RefreshTokenModel.findOne({ token: refreshToken });

  if (!tokenDoc) {
    throw createError("Refresh token not found", UNAUTHORIZED);
  }

  // 2. Mark token as revoked
  tokenDoc.isRevoked = true;
  tokenDoc.revokedAt = new Date();
  tokenDoc.revokedReason = "User manually revoked";
  await tokenDoc.save();

  // 3. Return success status
  return {
    success: true,
    message: "Refresh token revoked successfully",
  };
};

export const revokeAllUserTokens = async (userId: string) => {
  // 1. Find all refresh tokens for user
  const tokens = await RefreshTokenModel.find({
    userId,
    isRevoked: false,
  });

  // 2. Mark all tokens as revoked
  await RefreshTokenModel.updateMany(
    {
      userId,
      isRevoked: false,
    },
    {
      $set: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: "Revoke all user tokens",
      },
    },
  );

  // 3. Return success status
  return {
    success: true,
    message: `Successfully revoked ${tokens.length} tokens`,
    revokedCount: tokens.length,
  };
};

// * User Management Services (Self-Service)
export const changeUserPassword = async (
  userId: string,
  currentPassword: string,
  newPassword: string,
) => {
  // 1. Find user by ID (including password field)
  const user = await UserModel.findById(userId).select("+password");

  if (!user) {
    throw createError("User not found", 404);
  }

  // 2. Verify current password
  const isPasswordValid = await user.validatePassword(currentPassword);

  if (!isPasswordValid) {
    throw createError("Current password is incorrect", UNAUTHORIZED);
  }

  // 3. Validate new password
  if (newPassword.length < 8) {
    throw createError("New password must be at least 8 characters long", 400);
  }

  if (currentPassword === newPassword) {
    throw createError(
      "New password must be different from current password",
      400,
    );
  }

  // 4. Update password (the pre-save hook will hash it)
  user.password = newPassword;
  await user.save();

  // 6. Revoke all refresh tokens for security
  await RefreshTokenModel.updateMany(
    {
      userId,
      isRevoked: false,
    },
    {
      $set: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: "Password changed",
      },
    },
  );

  // 7. Deactivate all sessions for security
  await SessionModel.updateMany(
    {
      userId,
      isActive: true,
    },
    {
      $set: {
        isActive: false,
      },
    },
  );

  // 8. Return success status
  return {
    success: true,
    message: "Password changed successfully. Please log in again.",
  };
};

// * Password Recovery Services
export const initiatePasswordReset = async (email: string) => {
  // 1. Find user by email
  const user = await UserModel.findOne({ email: email.toLowerCase() });

  // 5. Return success status (even if user not found for security)
  if (!user) {
    // Don't reveal whether user exists or not
    return {
      success: true,
      message:
        "If an account exists with this email, a password reset link has been sent.",
    };
  }

  // 2. Generate password reset token
  const passwordResetToken = crypto.randomBytes(32).toString("hex");
  const passwordResetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  // 3. Store token in database with expiration
  user.passwordResetToken = passwordResetToken;
  user.passwordResetTokenExpiry = passwordResetTokenExpiry;
  await user.save();

  // 4. Send password reset email
  try {
    await sendPasswordResetEmail(user.email, passwordResetToken);
  } catch (error) {
    console.error("Failed to send password reset email:", error);
    // Continue even if email fails
  }

  return {
    success: true,
    message:
      "If an account exists with this email, a password reset link has been sent.",
  };
};

export const resetPasswordWithToken = async (
  token: string,
  newPassword: string,
) => {
  // 1. Find user with this reset token
  const user = await UserModel.findOne({
    passwordResetToken: token,
  });

  if (!user) {
    throw createError("Invalid or expired reset token", 400);
  }

  // 2. Check if token is expired
  if (
    !user.passwordResetTokenExpiry ||
    user.passwordResetTokenExpiry < new Date()
  ) {
    throw createError("Reset token has expired", 400);
  }

  // 3. Validate new password
  if (newPassword.length < 8) {
    throw createError("New password must be at least 8 characters long", 400);
  }

  // 4. Update user password (the pre-save hook will hash it)
  user.password = newPassword;

  // 6. Delete used token
  user.passwordResetToken = undefined;
  user.passwordResetTokenExpiry = undefined;

  await user.save();

  // 7. Revoke all refresh tokens for security
  await RefreshTokenModel.updateMany(
    {
      userId: user._id,
      isRevoked: false,
    },
    {
      $set: {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: "Password reset",
      },
    },
  );

  // 7. Deactivate all sessions for security
  await SessionModel.updateMany(
    {
      userId: user._id,
      isActive: true,
    },
    {
      $set: {
        isActive: false,
      },
    },
  );

  // 8. Return success status
  return {
    success: true,
    message:
      "Password reset successfully. Please log in with your new password.",
  };
};

// * Identity Provider (Social/Third-Party) Services
export const generateOAuthState = async (provider: string) => {
  // 1. Generate random state token
  const state = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  // 2. Store state in database with expiration
  await OAuthStateModel.create({
    state,
    provider,
    expiresAt,
  });

  // 3. Return state token and authorization URL
  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const redirectUri = `${appUrl}/api/auth/social/${provider}/callback`;

  let authUrl = "";

  if (provider === "google") {
    const clientId = process.env.GOOGLE_CLIENT_ID || "";
    authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=openid email profile&state=${state}`;
  } else if (provider === "facebook") {
    const clientId = process.env.FACEBOOK_APP_ID || "";
    authUrl = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=email,public_profile&response_type=code&state=${state}`;
  } else {
    throw createError("Unsupported OAuth provider", 400);
  }

  return {
    state,
    authUrl,
  };
};

export const handleOAuthCallback = async (
  provider: string,
  code: string,
  state: string,
) => {
  // 1. Verify state token
  const stateDoc = await OAuthStateModel.findOne({ state });

  if (!stateDoc) {
    throw createError("Invalid OAuth state", 400);
  }

  if (stateDoc.isExpired()) {
    throw createError("OAuth state has expired", 400);
  }

  if (stateDoc.provider !== provider) {
    throw createError("OAuth state provider mismatch", 400);
  }

  // Delete used state
  await OAuthStateModel.deleteOne({ state });

  // 2. Exchange code for access token with provider
  let accessToken: string;
  let userProfile: OAuthUserProfile;

  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const redirectUri = `${appUrl}/api/auth/social/${provider}/callback`;

  if (provider === "google") {
    // Exchange code for access token
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID || "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      throw createError("Failed to exchange code for access token", 500);
    }

    const tokenData = await tokenResponse.json();
    accessToken = tokenData.access_token;

    // 3. Fetch user profile from provider
    const profileResponse = await fetch(
      `https://www.googleapis.com/oauth2/v2/userinfo?access_token=${accessToken}`,
    );

    if (!profileResponse.ok) {
      throw createError("Failed to fetch user profile", 500);
    }

    userProfile = await profileResponse.json();
  } else if (provider === "facebook") {
    // Exchange code for access token
    const tokenResponse = await fetch(
      `https://graph.facebook.com/v18.0/oauth/access_token?client_id=${process.env.FACEBOOK_APP_ID}&client_secret=${process.env.FACEBOOK_APP_SECRET}&redirect_uri=${encodeURIComponent(redirectUri)}&code=${code}`,
    );

    if (!tokenResponse.ok) {
      throw createError("Failed to exchange code for access token", 500);
    }

    const tokenData = await tokenResponse.json();
    accessToken = tokenData.access_token;

    // 3. Fetch user profile from provider
    const profileResponse = await fetch(
      `https://graph.facebook.com/me?fields=id,email,name,picture.width(200)&access_token=${accessToken}`,
    );

    if (!profileResponse.ok) {
      throw createError("Failed to fetch user profile", 500);
    }

    const profileData = await profileResponse.json();
    userProfile = {
      id: profileData.id,
      email: profileData.email,
      name: profileData.name,
      picture: profileData.picture?.data?.url,
    };
  } else {
    throw createError("Unsupported OAuth provider", 400);
  }

  if (!userProfile.email) {
    throw createError("Email is required from OAuth provider", 400);
  }

  // 4. Find or create user in database
  let user = await UserModel.findOne({ email: userProfile.email });

  if (!user) {
    // Create new user
    const userData: Record<string, unknown> = {
      email: userProfile.email,
      fullName: userProfile.name || userProfile.email.split('@')[0], // Fallback to email username
      avatar: userProfile.picture || null,
      isEmailVerified: true, // OAuth emails are pre-verified
      hasAgreedToTerms: true,
    };

    // Set provider-specific ID
    if (provider === "google") {
      userData.googleId = userProfile.id;
    } else if (provider === "facebook") {
      userData.facebookId = userProfile.id;
    }

    user = await UserModel.create(userData);
  } else {
    // Link provider account if not already linked
    if (provider === "google" && !user.googleId) {
      user.googleId = userProfile.id;
    } else if (provider === "facebook" && !user.facebookId) {
      user.facebookId = userProfile.id;
    }
    await user.save();
  }

  // 6. Generate access and refresh tokens
  const tokenPayload = {
    userId: user._id.toString(),
    email: user.email,
  };

  const newAccessToken = generateAccessToken(tokenPayload);
  const newRefreshToken = generateRefreshToken(tokenPayload);

  // Create session
  const sessionExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
  await SessionModel.create({
    userId: user._id,
    accessToken: newAccessToken,
    expiresAt: sessionExpiresAt,
    isActive: true,
    lastActivityAt: new Date(),
  });

  // Store refresh token
  const refreshTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
  await RefreshTokenModel.create({
    userId: user._id,
    token: newRefreshToken,
    expiresAt: refreshTokenExpiresAt,
    isRevoked: false,
  });

  // Update last login
  user.lastLogin = new Date();
  await user.save();

  // 7. Return tokens and user data
  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    user: {
      id: user._id,
      email: user.email,
      fullName: user.fullName,
      isEmailVerified: user.isEmailVerified,
      avatar: user.avatar,
    },
  };
};
