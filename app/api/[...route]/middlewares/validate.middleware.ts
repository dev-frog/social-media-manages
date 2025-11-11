import { Context, Next } from "hono";
import { ZodSchema, ZodError } from "zod";
import { BAD_REQUEST } from "@/lib/http-status";

type ValidationSource = "body" | "query" | "params";

export const validate = (
  schema: ZodSchema,
  source: ValidationSource = "body"
) => {
  return async (c: Context, next: Next) => {
    try {
      let data: unknown;

      switch (source) {
        case "body":
          data = await c.req.json();
          break;
        case "query":
          data = c.req.query();
          break;
        case "params":
          data = c.req.param();
          break;
        default:
          data = await c.req.json();
      }

      const validated = schema.parse(data);

      // Store validated data in context for use in controllers
      c.set("validatedData", validated);

      await next();
    } catch (error) {
      if (error instanceof ZodError) {
        const errors = error.issues.map((err) => ({
          field: err.path.join("."),
          message: err.message,
        }));

        return c.json(
          {
            success: false,
            message: "Validation failed",
            errors,
          },
          BAD_REQUEST
        );
      }

      // If it's not a ZodError, re-throw it
      throw error;
    }
  };
};

// Extend Hono's ContextVariableMap to include validatedData
declare module "hono" {
  interface ContextVariableMap {
    validatedData: unknown;
  }
}
