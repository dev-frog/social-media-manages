import { Hono } from "hono";
import * as authController from "../controllers";
import { authMiddleware } from "../middlewares";

const auth = new Hono();

// * Authentication Endpoints
auth.post("/register", authController.register);
auth.post("/login", authController.login);
auth.post("/logout", authMiddleware, authController.logout);

// * Email Verification Endpoints
auth.post("/email/verify/request", authController.requestEmailVerification);
auth.get("/email/verify", authController.verifyEmail);

// * Token Management Endpoints
auth.post("/token/refresh", authController.refreshToken);
auth.post("/token/revoke", authController.revokeToken);

// * User Management Endpoints (Self-Service)
auth.put("/password/change", authController.changePassword);

// * Password Recovery Endpoints
auth.post("/password/forgot", authController.forgotPassword);
auth.post("/password/reset", authController.resetPassword);

// * Identity Provider (Social/Third-Party) Endpoints
auth.get("/social/:provider", authController.socialAuth);

export default auth;
