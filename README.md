# Hono.js + Next.js Backend API

A modern backend API built with Hono.js framework integrated with Next.js, featuring MongoDB database connection using Mongoose.

## Features

- **Hono.js** - Fast, lightweight web framework
- **Next.js 15** - React framework with API routes
- **MongoDB** - Database with Mongoose ODM
- **TypeScript** - Type-safe development
- **Modular Routes** - Organized route structure

## Getting Started

### Prerequisites

- Node.js 20+
- MongoDB (local or MongoDB Atlas)
- Yarn package manager

### Installation

```bash
yarn install
```

### Environment Variables

Create a `.env.local` file in the root directory:

```env
MONGODB_URI=your_mongodb_connection_string
```

### Development

```bash
yarn dev
```

The server will start at [http://localhost:3000](http://localhost:3000)

### Build

```bash
yarn build
```

### Production

```bash
yarn start
```

## API Routes

### Base Routes

#### Health Check
```
GET /api/health
```
Returns server health status, uptime, and memory usage.

#### Hello
```
GET /api/hello
```
Basic endpoint to verify server is running.

### Authentication Routes (`/api/auth`)

#### Register
```
POST /api/auth/register
```
Register a new user account.

#### Login
```
POST /api/auth/login
```
Authenticate user and create session.

#### Logout
```
POST /api/auth/logout
```
End user session.

### User Account Routes (`/api/user-account`)

#### Get User Account
```
GET /api/user-account
```
Retrieve current user account details.

#### Update User Account
```
PUT /api/user-account
```
Update user account information.

#### Delete User Account
```
DELETE /api/user-account
```
Delete user account.

### Performer Account Routes (`/api/performer-account`)

#### Get Performer Account
```
GET /api/performer-account
```
Retrieve performer account details.

#### Update Performer Account
```
PUT /api/performer-account
```
Update performer account information.

#### Delete Performer Account
```
DELETE /api/performer-account
```
Delete performer account.

#### Get Performer Profile
```
GET /api/performer-account/profile
```
Retrieve public performer profile.

## Project Structure

```
├── app/
│   ├── api/
│   │   └── [...route]/
│   │       ├── route.ts          # Main API handler
│   │       └── routes/
│   │           ├── auth.ts       # Authentication routes
│   │           ├── user-account.ts
│   │           └── performer-account.ts
│   ├── layout.tsx
│   └── page.tsx
├── lib/
│   └── mongodb.ts                # MongoDB connection utility
├── .env.local                    # Environment variables
├── package.json
└── tsconfig.json
```

## Database Connection

The MongoDB connection is initialized globally when the app starts, using a cached connection pattern to prevent connection pooling issues. The connection utility is located at `lib/mongodb.ts`.

```typescript
import connectDB from "@/lib/mongodb";

// Connection is already established globally
// Use mongoose models directly in your routes
```

## Technologies

- [Hono.js](https://hono.dev/) - Web framework
- [Next.js](https://nextjs.org/) - React framework
- [Mongoose](https://mongoosejs.com/) - MongoDB ODM
- [TypeScript](https://www.typescriptlang.org/) - Type safety
- [Vercel](https://vercel.com/) - Deployment platform

## License

MIT
