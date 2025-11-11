import { Context, Next } from "hono";
import { UNAUTHORIZED } from "@/lib/http-status";

interface JWTPayload {
  userId: string;
  email: string;
  iat?: number;
  exp?: number;
}

declare module "hono" {
  interface ContextVariableMap {
    user: JWTPayload;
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

    // TODO: Implement JWT verification
    // TODO: 1. Verify token signature using secret key
    // TODO: 2. Check if token is expired
    // TODO: 3. Check if token is blacklisted (optional)
    // TODO: 4. Extract payload from token

    // Placeholder: Parse token (replace with actual JWT verification)
    const payload: JWTPayload = {
      userId: "", // TODO: Extract from JWT
      email: "", // TODO: Extract from JWT
    };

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
        // TODO: Implement JWT verification
        const payload: JWTPayload = {
          userId: "", // TODO: Extract from JWT
          email: "", // TODO: Extract from JWT
        };

        c.set("user", payload);
      }
    }

    await next();
  } catch (error) {
    // For optional auth, we don't return error, just continue without user
    await next();
  }
};
