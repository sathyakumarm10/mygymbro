import { Router } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import { clearAuthCookie, setAuthCookie, signAuthToken } from "../lib/auth.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_COST = 12;
const STRONG_PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/;

const normalizeEmail = (value: string): string => value.trim().toLowerCase();

type AuthInput = {
  email?: unknown;
  password?: unknown;
};

const validateAuthInput = (body: AuthInput): string[] => {
  const errors: string[] = [];

  if (typeof body.email !== "string" || body.email.trim().length === 0) {
    errors.push("email is required");
  } else if (!EMAIL_PATTERN.test(body.email.trim())) {
    errors.push("email must be a valid email address");
  } else if (body.email.trim().length > 254) {
    errors.push("email must be 254 characters or fewer");
  }

  if (typeof body.password !== "string" || body.password.length === 0) {
    errors.push("password is required");
  } else if (body.password.length < 8) {
    errors.push("password must be at least 8 characters long");
  } else if (body.password.length > 72) {
    errors.push("password must be 72 characters or fewer");
  } else if (!STRONG_PASSWORD_PATTERN.test(body.password)) {
    errors.push("password must include uppercase, lowercase, and a number");
  }

  return errors;
};

const safeUserSelect = {
  id: true,
  email: true,
  createdAt: true,
  updatedAt: true,
} as const;

// POST /api/auth/signup
router.post("/signup", async (req, res) => {
  const input = (req.body ?? {}) as AuthInput;
  const errors = validateAuthInput(input);

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  const email = normalizeEmail(input.email as string);

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }

    const passwordHash = await bcrypt.hash(input.password as string, BCRYPT_COST);

    const user = await prisma.user.create({
      data: { email, passwordHash },
      select: safeUserSelect,
    });

    const token = signAuthToken(user.id);
    setAuthCookie(res, token);

    return res.status(201).json({ user });
  } catch (error) {
    console.error("Signup failed:", error);
    return res.status(500).json({ message: "Failed to create account" });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const input = (req.body ?? {}) as AuthInput;

  if (typeof input.email !== "string" || typeof input.password !== "string") {
    return res.status(400).json({ message: "Invalid credentials" });
  }

  const email = normalizeEmail(input.email);

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true, email: true },
    });

    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordMatches) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = signAuthToken(user.id);
    setAuthCookie(res, token);

    return res.json({
      user: {
        id: user.id,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login failed:", error);
    return res.status(500).json({ message: "Failed to sign in" });
  }
});

// POST /api/auth/logout
router.post("/logout", (_req, res) => {
  clearAuthCookie(res);
  return res.json({ message: "Signed out" });
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: safeUserSelect,
    });

    if (!user) {
      return res.status(401).json({ message: "Authentication required" });
    }

    return res.json({ user });
  } catch (error) {
    console.error("Failed to load current user:", error);
    return res.status(500).json({ message: "Failed to load user" });
  }
});

export default router;