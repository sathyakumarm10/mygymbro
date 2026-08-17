import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

// All profile routes require an authenticated user. A user can only ever
// read, create or update their own profile through req.user.
router.use(requireAuth);

const VALID_GENDERS = ["male", "female", "other", "prefer_not_to_say"];
const VALID_FITNESS_LEVELS = ["beginner", "intermediate", "advanced"];
const VALID_TRAINING_GOALS = [
  "muscle_gain",
  "fat_loss",
  "strength",
  "general_fitness",
  "calisthenics",
  "endurance",
];

type ProfileInput = {
  name?: unknown;
  age?: unknown;
  heightCm?: unknown;
  weightKg?: unknown;
  gender?: unknown;
  fitnessLevel?: unknown;
  trainingGoal?: unknown;
  trainingDaysPerWeek?: unknown;
};

const isString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const validateProfileInput = (body: ProfileInput) => {
  const errors: string[] = [];

  if (!isString(body.name)) {
    errors.push("name is required and must be a non-empty string");
  } else if (body.name.length > 100) {
    errors.push("name must be 100 characters or fewer");
  }

  if (!isNumber(body.age)) {
    errors.push("age is required and must be a number");
  } else if (body.age < 13 || body.age > 120) {
    errors.push("age must be between 13 and 120");
  }

  if (!isNumber(body.heightCm)) {
    errors.push("heightCm is required and must be a number");
  } else if (body.heightCm < 50 || body.heightCm > 300) {
    errors.push("heightCm must be between 50 and 300");
  }

  if (!isNumber(body.weightKg)) {
    errors.push("weightKg is required and must be a number");
  } else if (body.weightKg < 20 || body.weightKg > 500) {
    errors.push("weightKg must be between 20 and 500");
  }

  if (body.gender !== undefined && body.gender !== null) {
    if (!isString(body.gender) || !VALID_GENDERS.includes(body.gender)) {
      errors.push(`gender must be one of: ${VALID_GENDERS.join(", ")}`);
    }
  }

  if (!isString(body.fitnessLevel) || !VALID_FITNESS_LEVELS.includes(body.fitnessLevel)) {
    errors.push(`fitnessLevel must be one of: ${VALID_FITNESS_LEVELS.join(", ")}`);
  }

  if (!isString(body.trainingGoal) || !VALID_TRAINING_GOALS.includes(body.trainingGoal)) {
    errors.push(`trainingGoal must be one of: ${VALID_TRAINING_GOALS.join(", ")}`);
  }

  if (!isNumber(body.trainingDaysPerWeek)) {
    errors.push("trainingDaysPerWeek is required and must be a number");
  } else if (body.trainingDaysPerWeek < 1 || body.trainingDaysPerWeek > 7) {
    errors.push("trainingDaysPerWeek must be between 1 and 7");
  }

  return errors;
};

// GET /api/profile - retrieve the authenticated user's profile
router.get("/", async (req, res) => {
  try {
    const profile = await prisma.userProfile.findUnique({
      where: { userId: req.user!.id },
    });

    if (!profile) {
      return res.status(404).json({ message: "No profile found yet" });
    }

    return res.json(profile);
  } catch (error) {
    console.error("Failed to fetch profile:", error);
    return res.status(500).json({ message: "Failed to fetch profile" });
  }
});

// POST /api/profile - create the user profile
router.post("/", async (req, res) => {
  const errors = validateProfileInput(req.body ?? {});

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  try {
    const existing = await prisma.userProfile.findUnique({
      where: { userId: req.user!.id },
      select: { id: true },
    });

    if (existing) {
      return res.status(409).json({ message: "A profile already exists" });
    }

    const profile = await prisma.userProfile.create({
      data: {
        userId: req.user!.id,
        name: req.body.name,
        age: req.body.age,
        heightCm: req.body.heightCm,
        weightKg: req.body.weightKg,
        gender: req.body.gender ?? null,
        fitnessLevel: req.body.fitnessLevel,
        trainingGoal: req.body.trainingGoal,
        trainingDaysPerWeek: req.body.trainingDaysPerWeek,
      },
    });

    return res.status(201).json(profile);
  } catch (error) {
    console.error("Failed to create profile:", error);
    return res.status(500).json({ message: "Failed to create profile" });
  }
});

// PUT /api/profile - update the user profile
router.put("/", async (req, res) => {
  const errors = validateProfileInput(req.body ?? {});

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  try {
    const existing = await prisma.userProfile.findUnique({
      where: { userId: req.user!.id },
      select: { id: true },
    });

    if (!existing) {
      return res.status(404).json({ message: "No profile found yet" });
    }

    const profile = await prisma.userProfile.update({
      where: { id: existing.id },
      data: {
        name: req.body.name,
        age: req.body.age,
        heightCm: req.body.heightCm,
        weightKg: req.body.weightKg,
        gender: req.body.gender ?? null,
        fitnessLevel: req.body.fitnessLevel,
        trainingGoal: req.body.trainingGoal,
        trainingDaysPerWeek: req.body.trainingDaysPerWeek,
      },
    });

    return res.json(profile);
  } catch (error) {
    console.error("Failed to update profile:", error);
    return res.status(500).json({ message: "Failed to update profile" });
  }
});

export default router;
