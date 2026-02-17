# Project Flow Documentation

## Overview

**mangae-social-midea** is a **Social Media** backend API built with **Next.js** and **Hono** (a lightweight web framework), deployed on **Vercel**. It uses **MongoDB** (via Mongoose + Typegoose) as the database and implements a full authentication system with JWT tokens, session management, OAuth social login, and email verification.

---

## Tech Stack

| Layer            | Technology                        |
| ---------------- | --------------------------------- |
| Framework        | Next.js 15.5.9                    |
| API Router       | Hono 4.x (via `hono/vercel`)     |
| Database         | MongoDB (Mongoose 8.x)           |
| ODM Decorators   | Typegoose 12.x                   |
| Validation       | Zod 4.x                          |
| Authentication   | JWT (`jsonwebtoken`), Argon2     |
| Email            | Nodemailer                        |
| Language         | TypeScript 5.x                   |
| Deployment       | Vercel (serverless)              |

---

## Project Structure

```
├── app/
│   ├── layout.tsx                        # Root HTML layout
│   ├── page.tsx                          # Home page (client component)
│   └── api/
│       └── [...route]/                   # Catch-all API route (Hono)
│           ├── route.ts                  # Main Hono app entry point
│           ├── controllers/
│           │   ├── index.ts              # Controller barrel export
│           │   └── authController.ts     # Auth request handlers
│           ├── middlewares/
│           │   ├── index.ts              # Middleware barrel export
│           │   ├── auth.middleware.ts     # JWT auth & session validation
│           │   ├── db.middleware.ts       # MongoDB connection middleware
│           │   └── validate.middleware.ts # Zod request validation
│           ├── models/
│           │   ├── User.ts               # User model (Typegoose)
│           │   ├── Session.ts            # Session model
│           │   ├── RefreshToken.ts       # Refresh token model
│           │   └── OAuthState.ts         # OAuth state model
│           ├── routes/
│           │   ├── auth.ts               # Auth route definitions
│           │   ├── user-account.ts       # User account routes (stub)
│           │   └── performer-account.ts  # Performer account routes (stub)
│           ├── services/
│           │   └── authService.ts        # Auth business logic
│           ├── templates/
│           │   ├── verifyEmail.html       # Email verification template
│           │   └── resetPassword.html     # Password reset email template
│           ├── types/
│           │   └── user.type.ts          # User-related TypeScript types
│           ├── utils/
│           │   ├── asyncHandler.ts       # Async error wrapper
│           │   ├── email.ts              # Email sending utility
│           │   └── jwt.utils.ts          # JWT token utilities
│           └── validators/
│               └── auth.validator.ts     # Zod schemas for auth
├── lib/
│   ├── mongodb.ts                        # MongoDB connection singleton
│   └── http-status/
│       ├── index.ts                      # HTTP status barrel export
│       └── http-status-codes.ts          # HTTP status code constants
├── package.json
├── tsconfig.json
├── next.config.ts
└── eslint.config.mjs
```

---

## Request Lifecycle

```
Client Request
    │
    ▼
Next.js Catch-All Route (app/api/[...route]/route.ts)
    │
    ├── Exports: GET, POST, PUT, DELETE → handle(app)
    │
    ▼
Hono App (basePath: /api)
    │
    ├── Global Middleware: ensureDbConnection
    │   └── Connects to MongoDB (cached singleton)
    │
    ├── /api/ping           → Health check (simple)
    ├── /api/health         → Detailed health (uptime, memory, env)
    │
    ├── /api/auth/*         → Auth routes (see Auth Flow below)
    ├── /api/user-account/* → User account routes (stubs)
    └── /api/performer-account/* → Performer account routes (stubs)
```

---

## Database Connection Flow

```
Request arrives
    │
    ▼
db.middleware.ts → ensureDbConnection()
    │
    ▼
lib/mongodb.ts → connectDB()
    │
    ├── If cached connection exists → return cached
    ├── If connection promise exists → await it
    └── Otherwise → mongoose.connect(MONGODB_URI) → cache & return
```

- Uses a **global cache** (`global.mongoose`) to persist the connection across Next.js hot reloads in development.
- Returns 503 if connection fails.

---

## Authentication Flow

### Models

| Model           | Collection        | Purpose                              |
| --------------- | ----------------- | ------------------------------------ |
| `User`          | `users`           | User accounts with email/password    |
| `Session`       | `sessions`        | Active access token sessions         |
| `RefreshToken`  | `refresh_tokens`  | Stored refresh tokens                |
| `OAuthState`    | `oauth_states`    | CSRF state tokens for OAuth flows    |

### Auth Middleware Pipeline

```
Request with Bearer token
    │
    ▼
auth.middleware.ts → authMiddleware()
    │
    ├── Extract token from "Authorization: Bearer <token>"
    ├── Verify JWT signature (jwt.utils.ts → verifyAccessToken)
    ├── Lookup active session in DB (Session model)
    ├── Update session lastActivityAt
    └── Attach decoded payload to c.set("user", payload)
         │
         ▼
    Controller has access to { userId, email }
```

There is also an `optionalAuthMiddleware` that does the same but does **not** reject unauthenticated requests.

### Validation Middleware

```
Request body/query/params
    │
    ▼
validate.middleware.ts → validate(schema, source)
    │
    ├── Parse data from body | query | params
    ├── Validate against Zod schema
    ├── On success: c.set("validatedData", validated) → next()
    └── On failure: 400 with field-level error messages
```

---

## API Endpoints

### Auth Routes (`/api/auth`)

| Method | Endpoint                         | Auth? | Middleware                  | Controller                    | Description                     |
| ------ | -------------------------------- | ----- | --------------------------- | ----------------------------- | ------------------------------- |
| POST   | `/register`                      | No    | `validate(registerSchema)`  | `register`                    | Create new user account         |
| POST   | `/login`                         | No    | `validate(loginSchema)`     | `login`                       | Login & get tokens              |
| POST   | `/logout`                        | Yes   | `authMiddleware`            | `logout`                      | Invalidate session/tokens       |
| POST   | `/email/verify/request`          | No    | —                           | `requestEmailVerification`    | Request verification email      |
| POST   | `/email/verify/resend`           | No    | —                           | `resendVerificationEmail`     | Resend verification email       |
| GET    | `/email/verify`                  | No    | —                           | `verifyEmail`                 | Verify email via token (query)  |
| POST   | `/token/refresh`                 | Yes   | `authMiddleware`            | `refreshToken`                | Get new access token            |
| POST   | `/token/revoke`                  | Yes   | `authMiddleware`            | `revokeToken`                 | Revoke a refresh token          |
| PUT    | `/password/change`               | Yes   | `authMiddleware`            | `changePassword`              | Change password (authenticated) |
| POST   | `/password/forgot`               | No    | —                           | `forgotPassword`              | Request password reset email    |
| POST   | `/password/reset`                | No    | —                           | `resetPassword`               | Reset password via token        |
| GET    | `/social/:provider`              | No    | —                           | `socialAuth`                  | Redirect to OAuth provider      |
| GET    | `/social/:provider/callback`     | No    | —                           | `socialAuthCallback`          | Handle OAuth callback           |

### User Account Routes (`/api/user-account`) — Stubs

| Method | Endpoint | Description             |
| ------ | -------- | ----------------------- |
| GET    | `/`      | Get user account        |
| PUT    | `/`      | Update user account     |
| DELETE | `/`      | Delete user account     |

### Performer Account Routes (`/api/performer-account`) — Stubs

| Method | Endpoint   | Description             |
| ------ | ---------- | ----------------------- |
| GET    | `/`        | Get performer account   |
| PUT    | `/`        | Update performer account|
| DELETE | `/`        | Delete performer account|
| GET    | `/profile` | Get performer profile   |

---

## Detailed Feature Flows

### 1. Registration Flow

```
Client → POST /api/auth/register { email, password, fullName, hasAgreedToTerms }
    │
    ▼
validate(registerSchema)
    │  - Email: required, valid format, max 50 chars, lowercased
    │  - Password: 8-32 chars, must have uppercase + lowercase + digit
    │  - Full Name: 2-50 chars
    │  - hasAgreedToTerms: must be true
    │
    ▼
authController.register()
    │
    ├── Check if email already exists → 409 Conflict
    ├── Generate emailVerificationToken (crypto.randomBytes)
    ├── Create user in DB (password auto-hashed by Argon2 pre-save hook)
    ├── Send verification email (async, non-blocking on failure)
    └── Return 201 { id, email, fullName, isEmailVerified, hasAgreedToTerms }
```

### 2. Login Flow

```
Client → POST /api/auth/login { email, password }
    │
    ▼
validate(loginSchema)
    │
    ▼
authController.login()
    │
    ├── Find user by email (with +password select)
    ├── Verify password (Argon2)
    ├── Generate access token (JWT, 15min default)
    ├── Generate refresh token (JWT, 7 days default)
    ├── Create Session record in DB
    ├── Create RefreshToken record in DB
    ├── Update user.lastLogin
    └── Return 200 { accessToken, refreshToken, user }
```

### 3. Token Refresh Flow

```
Client → POST /api/auth/token/refresh { refreshToken }
    │  (with Bearer access token in header)
    │
    ▼
authMiddleware → validates current access token
    │
    ▼
authController.refreshToken()
    │
    ├── Verify refresh token JWT signature
    ├── Find token in DB, check not revoked/expired
    ├── Generate new access token
    ├── Create new Session for the access token
    └── Return 200 { accessToken, refreshToken }
```

### 4. Logout Flow

```
Client → POST /api/auth/logout { refreshToken? }
    │  (with Bearer access token in header)
    │
    ▼
authMiddleware → validates access token
    │
    ▼
authController.logout()
    │
    ├── If refreshToken provided → revoke it in DB
    ├── If accessToken provided → deactivate session
    └── If neither → revoke ALL user tokens & sessions
```

### 5. Email Verification Flow

```
Registration → sends email with link containing token
    │
    ▼
User clicks link → GET /api/auth/email/verify?token=<token>
    │
    ▼
authController.verifyEmail()
    │
    ├── Find user by emailVerificationToken
    ├── Check token not expired (24h window)
    ├── Set isEmailVerified = true
    └── Clear verification token fields
```

### 6. Password Reset Flow

```
Step 1: Request Reset
    Client → POST /api/auth/password/forgot { email }
        │
        ├── Find user by email
        ├── Generate passwordResetToken (crypto.randomBytes)
        ├── Store token + 1h expiry in user document
        ├── Send reset email
        └── Return success (always, to prevent email enumeration)

Step 2: Reset Password
    Client → POST /api/auth/password/reset { token, newPassword }
        │
        ├── Find user by passwordResetToken
        ├── Check token not expired (1h window)
        ├── Update password (Argon2 hashing via pre-save hook)
        ├── Clear reset token fields
        ├── Revoke ALL refresh tokens for security
        ├── Deactivate ALL sessions for security
        └── Return success
```

### 7. OAuth Social Login Flow (Google / Facebook)

```
Step 1: Initiate
    Client → GET /api/auth/social/:provider
        │
        ├── Generate random state token (CSRF protection)
        ├── Store state in OAuthState collection (10min expiry)
        ├── Build authorization URL for Google/Facebook
        └── Redirect to provider's auth page

Step 2: Callback
    Provider → GET /api/auth/social/:provider/callback?code=<code>&state=<state>
        │
        ├── Verify state token against DB (CSRF check)
        ├── Delete used state token
        ├── Exchange authorization code for access token with provider
        ├── Fetch user profile from provider
        ├── Find or create user in DB
        │   ├── New user: create with provider ID, email verified = true
        │   └── Existing user: link provider ID if not already linked
        ├── Generate access + refresh tokens
        ├── Create Session + RefreshToken records
        └── Redirect to frontend: /auth/callback?accessToken=<>&refreshToken=<>
```

---

## Security Features

| Feature                       | Implementation                                                    |
| ----------------------------- | ----------------------------------------------------------------- |
| Password hashing              | Argon2 (pre-save hook on User model)                              |
| JWT access tokens             | Short-lived (15min default), signed with `JWT_SECRET`             |
| JWT refresh tokens            | Long-lived (7 days default), signed with `JWT_REFRESH_SECRET`     |
| Session tracking              | DB-backed sessions with IP, user agent, active status             |
| CSRF for OAuth                | Random state tokens stored in DB with 10min expiry                |
| Email enumeration prevention  | Same response for forgot-password/resend regardless of user existence |
| Token revocation on password change | All refresh tokens revoked, all sessions deactivated         |
| Async error handling          | `asyncHandler` wraps all controllers with try/catch               |
| Input validation              | Zod schemas validated in middleware before controllers             |

---

## Environment Variables

| Variable                  | Purpose                                      | Default                       |
| ------------------------- | -------------------------------------------- | ----------------------------- |
| `MONGODB_URI`             | MongoDB connection string                    | **Required**                  |
| `JWT_SECRET`              | Access token signing secret                  | Fallback (insecure)           |
| `JWT_REFRESH_SECRET`      | Refresh token signing secret                 | Fallback (insecure)           |
| `JWT_ACCESS_TOKEN_TIME`   | Access token TTL (e.g., `"15m"`)             | `15m`                         |
| `JWT_REFRESH_TOKEN_TIME`  | Refresh token TTL (e.g., `"7d"`)             | `7d`                          |
| `EMAIL_HOST`              | SMTP host                                    | `smtp.gmail.com`              |
| `EMAIL_PORT`              | SMTP port                                    | `587`                         |
| `EMAIL_USER`              | SMTP auth user                               | —                             |
| `EMAIL_PASS`              | SMTP auth password                           | —                             |
| `EMAIL_FROM`              | Sender address                               | Falls back to `EMAIL_USER`    |
| `APP_URL`                 | Base URL for links in emails                 | `http://localhost:3000`       |
| `GOOGLE_CLIENT_ID`        | Google OAuth client ID                       | —                             |
| `GOOGLE_CLIENT_SECRET`    | Google OAuth client secret                   | —                             |
| `FACEBOOK_APP_ID`         | Facebook OAuth app ID                        | —                             |
| `FACEBOOK_APP_SECRET`     | Facebook OAuth app secret                    | —                             |
| `NODE_ENV`                | Environment name                             | `development`                 |

---

## Error Handling

All controllers are wrapped with `asyncHandler`, which:

1. Catches any thrown error
2. Reads `error.statusCode` if available (custom errors from services)
3. Returns a JSON response: `{ success: false, error: "<message>" }` with the appropriate HTTP status code
4. Falls back to `500 Internal Server Error` if no status code is set

Validation errors from Zod return:
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "email", "message": "Please provide a valid email address" }
  ]
}
```

---

## Key Design Patterns

1. **Layered Architecture:** Routes → Controllers → Services → Models
2. **Barrel Exports:** `index.ts` files in controllers and middlewares for clean imports
3. **Typegoose Decorators:** Class-based MongoDB models with decorators for schema definition
4. **Pre-save Hooks:** Automatic password hashing on the User model
5. **Singleton DB Connection:** Cached globally to avoid connection leaks in serverless
6. **Catch-All API Route:** All API traffic routed through a single Next.js catch-all to Hono
7. **Template-based Emails:** HTML templates with `{{variable}}` placeholders loaded from disk
8. **Hot-reload Safe Models:** `mongoose.models.X || getModelForClass(X)` pattern prevents model recompilation
