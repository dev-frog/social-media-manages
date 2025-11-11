import { Context, Next } from "hono";
import connectDB from "@/lib/mongodb";

export const ensureDbConnection = async (c: Context, next: Next) => {
  try {
    await connectDB();
    await next();
  } catch (error) {
    console.error("Database connection error:", error);
    return c.json(
      {
        success: false,
        error: "Database connection failed",
      },
      503
    );
  }
};
