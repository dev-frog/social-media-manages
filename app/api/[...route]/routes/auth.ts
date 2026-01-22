import { Hono } from "hono";
import * as authController from "../controllers";
import { authMiddleware } from "../middlewares";
import { validate } from "../middlewares/validate.middleware";
import { registerSchema, loginSchema } from "../validators/auth.validator";

const auth = new Hono();

// * Authentication Endpoints
auth.post("/register", validate(registerSchema), authController.register);
auth.post("/login", validate(loginSchema), authController.login);
auth.post("/logout", authMiddleware, authController.logout);

// * Email Verification Endpoints
auth.post("/email/verify/request", authController.requestEmailVerification);
auth.post("/email/verify/resend", authController.resendVerificationEmail);
auth.get("/email/verify", authController.verifyEmail);

// * Token Management Endpoints
auth.post("/token/refresh", authMiddleware, authController.refreshToken);
auth.post("/token/revoke", authMiddleware, authController.revokeToken);

// * User Management Endpoints (Self-Service)
auth.put("/password/change", authMiddleware, authController.changePassword);

// * Password Recovery Endpoints
auth.post("/password/forgot", authController.forgotPassword);
auth.post("/password/reset", authController.resetPassword);

// * Identity Provider (Social/Third-Party) Endpoints
auth.get("/social/:provider", authController.socialAuth);
auth.get("/social/:provider/callback", authController.socialAuthCallback);

export default auth;
