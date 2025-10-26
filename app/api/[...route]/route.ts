import { Hono } from "hono";
import { handle } from "hono/vercel";

const app = new Hono().basePath("/api");

const startTime = Date.now();

app.get("/hello", (c) => {
  return c.json({
    ok: true,
    message: "Server is up and running",
  });
});

app.get("/health", (c) => {
  // Calculate uptime in seconds
  const uptime = Math.floor((Date.now() - startTime) / 1000);

  // Get memory usage
  const memoryUsage = process.memoryUsage();
  const memory = {
    heapTotal: (memoryUsage.heapTotal / 1024 / 1024).toFixed(2), // MB
    heapUsed: (memoryUsage.heapUsed / 1024 / 1024).toFixed(2), // MB
    rss: (memoryUsage.rss / 1024 / 1024).toFixed(2), // MB
  };

  // Health response
  const healthData = {
    status: "healthy",
    message: "Server is up and running",
    timestamp: new Date().toISOString(),
    uptime: `${uptime} seconds`,
    environment: process.env.NODE_ENV || "development",
    nodeVersion: process.version,
    memory,
  };

  return c.json(healthData, 200);
});

export const GET = handle(app);
