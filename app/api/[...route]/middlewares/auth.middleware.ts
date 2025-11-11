import { Context, Next } from "hono";
import { UNAUTHORIZED } from "@/lib/http-status";
import { verifyAccessToken, TokenPayload } from "../utils/jwt.utils";
import SessionModel from "../models/Session";

declare module "hono" {
  interface ContextVariableMap {
    user: TokenPayload;
  }
}

export const authMiddleware = async (c: Context, next: Next) => {
  try {
    // Extract token from Authorization header
    const authHeader = c.req.header("Authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return c.json(
        {
          success: false,
          error: "Authorization token is required",
        },
        UNAUTHORIZED
      );
    }

    const token = authHeader.substring(7); // Remove "Bearer " prefix

    if (!token) {
      return c.json(
        {
          success: false,
          error: "Invalid token format",
        },
        UNAUTHORIZED
      );
    }

    // Verify JWT token
    const payload = verifyAccessToken(token);

    // Optional: Check if session is still active
    const session = await SessionModel.findOne({
      userId: payload.userId,
      accessToken: token,
      isActive: true,
    });

    if (!session) {
      return c.json(
        {
          success: false,
          error: "Session expired or invalid",
        },
        UNAUTHORIZED
      );
    }

    // Update last activity
    session.lastActivityAt = new Date();
    await session.save();

    // Attach user to context
    c.set("user", payload);

    await next();
  } catch (error) {
    return c.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Authentication failed",
      },
      UNAUTHORIZED
    );
  }
};

export const optionalAuthMiddleware = async (c: Context, next: Next) => {
  try {
    const authHeader = c.req.header("Authorization");

    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.substring(7);

      if (token) {
        try {
          const payload = verifyAccessToken(token);

          // Check if session is still active
          const session = await SessionModel.findOne({
            userId: payload.userId,
            accessToken: token,
            isActive: true,
          });

          if (session) {
            // Update last activity
            session.lastActivityAt = new Date();
            await session.save();

            c.set("user", payload);
          }
        } catch {
          // Invalid token, continue without user
        }
      }
    }

    await next();
  } catch (error) {
    // For optional auth, we don't return error, just continue without user
    await next();
  }
};
