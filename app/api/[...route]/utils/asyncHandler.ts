import { Context, Next } from "hono";
import { INTERNAL_SERVER_ERROR } from "@/lib/http-status";

type AsyncFunction = (c: Context, next?: Next) => Promise<Response | void>;

interface CustomError extends Error {
  statusCode?: number;
}

export const asyncHandler = (fn: AsyncFunction) => {
  return async (c: Context, next: Next) => {
    try {
      return await fn(c, next);
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "An error occurred";
      const customError = error as CustomError;
      const statusCode = customError.statusCode || INTERNAL_SERVER_ERROR;

      return c.json(
        {
          success: false,
          error: errorMessage,
        },
        statusCode as 400 | 401 | 403 | 404 | 422 | 500 | 503
      );
    }
  };
};
