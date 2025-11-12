import jwt, { Secret, SignOptions } from "jsonwebtoken";
import ms from "ms";

const JWT_SECRET: Secret =
  process.env.JWT_SECRET || "your-secret-key-change-in-production";
const JWT_REFRESH_SECRET: Secret =
  process.env.JWT_REFRESH_SECRET ||
  "your-refresh-secret-key-change-in-production";

const JWT_REFRESH_TOKEN_TIME: number =
  ms(process.env.JWT_REFRESH_TOKEN_TIME as unknown as ms.StringValue) ||
  ms("7d");

const JWT_ACCESS_TOKEN_TIME: number =
  ms(process.env.JWT_ACCESS_TOKEN_TIME as unknown as ms.StringValue) ||
  ms("15m");

export interface TokenPayload {
  userId: string;
  email: string;
}

export const generateAccessToken = (payload: TokenPayload): string => {
  const options: SignOptions = { expiresIn: JWT_ACCESS_TOKEN_TIME };
  return jwt.sign(payload, JWT_SECRET, options);
};

export const generateRefreshToken = (payload: TokenPayload): string => {
  const options: SignOptions = { expiresIn: JWT_REFRESH_TOKEN_TIME };
  return jwt.sign(payload, JWT_REFRESH_SECRET, options);
};

export const verifyAccessToken = (token: string): TokenPayload => {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (error) {
    throw new Error("Invalid or expired access token");
  }
};

export const verifyRefreshToken = (token: string): TokenPayload => {
  try {
    return jwt.verify(token, JWT_REFRESH_SECRET) as TokenPayload;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (error) {
    throw new Error("Invalid or expired refresh token");
  }
};

export const decodeToken = (token: string): TokenPayload | null => {
  try {
    return jwt.decode(token) as TokenPayload;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (error) {
    return null;
  }
};
