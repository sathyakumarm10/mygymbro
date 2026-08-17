import jwt from "jsonwebtoken";
import type { Response } from "express";

export const AUTH_COOKIE_NAME = "mygymbro_token";
const DEFAULT_JWT_EXPIRES_IN = "7d";

const parseJwtExpiresInMs = (): number => {
  const value = (process.env.JWT_EXPIRES_IN ?? DEFAULT_JWT_EXPIRES_IN).trim();
  const match = /^([0-9]+)(ms|s|m|h|d)?$/i.exec(value);

  if (!match) {
    return 7 * 24 * 60 * 60 * 1000;
  }

  const amount = Number(match[1]);
  const unit = (match[2] ?? "s").toLowerCase();

  switch (unit) {
    case "ms":
      return amount;
    case "s":
      return amount * 1000;
    case "m":
      return amount * 60 * 1000;
    case "h":
      return amount * 60 * 60 * 1000;
    case "d":
      return amount * 24 * 60 * 60 * 1000;
    default:
      return 7 * 24 * 60 * 60 * 1000;
  }
};

const getJwtExpiration = (): jwt.SignOptions["expiresIn"] => {
  const value = process.env.JWT_EXPIRES_IN ?? DEFAULT_JWT_EXPIRES_IN;
  return value as jwt.SignOptions["expiresIn"];
};

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is required");
  }
  return secret;
}

export type JwtPayload = {
  userId: string;
};

export function signAuthToken(userId: string): string {
  return jwt.sign({ userId } satisfies JwtPayload, getJwtSecret(), {
    expiresIn: getJwtExpiration(),
  });
}

export function verifyAuthToken(token: string): JwtPayload | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (typeof decoded === "string" || !decoded || typeof decoded.userId !== "string") {
      return null;
    }
    return { userId: decoded.userId };
  } catch {
    return null;
  }
}

export function setAuthCookie(res: Response, token: string): void {
  const isProduction = process.env.NODE_ENV === "production";
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    maxAge: parseJwtExpiresInMs(),
    path: "/",
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
}