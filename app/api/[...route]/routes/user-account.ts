import { Hono } from "hono";

const userAccount = new Hono();

userAccount.get("/", async (c) => {
  // TODO: Get user account details
  return c.json({ message: "Get user account" });
});

userAccount.put("/", async (c) => {
  // TODO: Update user account
  return c.json({ message: "Update user account" });
});

userAccount.delete("/", async (c) => {
  // TODO: Delete user account
  return c.json({ message: "Delete user account" });
});

export default userAccount;
