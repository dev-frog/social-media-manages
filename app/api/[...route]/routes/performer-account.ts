import { Hono } from "hono";

const performerAccount = new Hono();

performerAccount.get("/", async (c) => {
  // TODO: Get performer account details
  return c.json({ message: "Get performer account" });
});

performerAccount.put("/", async (c) => {
  // TODO: Update performer account
  return c.json({ message: "Update performer account" });
});

performerAccount.delete("/", async (c) => {
  // TODO: Delete performer account
  return c.json({ message: "Delete performer account" });
});

performerAccount.get("/profile", async (c) => {
  // TODO: Get performer profile
  return c.json({ message: "Get performer profile" });
});

export default performerAccount;
