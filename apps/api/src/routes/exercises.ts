import { Router } from "express";
import { prisma } from "../lib/prisma.js";

const router = Router();

const normalizeQueryValue = (value: unknown): string | undefined => {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const allowedDifficulty = new Set(["BEGINNER", "INTERMEDIATE", "ADVANCED"]);
const allowedExerciseTypes = new Set([
  "STRENGTH",
  "BODYWEIGHT",
  "CALISTHENICS",
  "CARDIO",
  "MOBILITY",
  "STRETCHING",
]);

const exerciseSelect = {
  id: true,
  name: true,
  description: true,
  difficulty: true,
  exerciseType: true,
  equipment: true,
  imageUrl: true,
  videoUrl: true,
  primaryMuscleGroup: {
    select: {
      id: true,
      name: true,
    },
  },
  secondaryMuscles: {
    select: {
      muscleGroup: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  },
} as const;

router.get("/muscle-groups", async (_req, res) => {
  try {
    const muscleGroups = await prisma.muscleGroup.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
      },
    });

    return res.json(muscleGroups);
  } catch (error) {
    console.error("Failed to fetch muscle groups:", error);
    return res.status(500).json({ message: "Failed to fetch muscle groups" });
  }
});

router.get("/muscle-groups/:id/exercises", async (req, res) => {
  const muscleGroupId = req.params.id;

  try {
    const muscleGroup = await prisma.muscleGroup.findUnique({
      where: { id: muscleGroupId },
      select: { id: true, name: true },
    });

    if (!muscleGroup) {
      return res.status(404).json({ message: "Muscle group not found" });
    }

    const exercises = await prisma.exercise.findMany({
      where: {
        OR: [
          { primaryMuscleGroupId: muscleGroupId },
          { secondaryMuscles: { some: { muscleGroupId } } },
        ],
      },
      orderBy: { name: "asc" },
      select: exerciseSelect,
    });

    return res.json({ muscleGroup, exercises });
  } catch (error) {
    console.error("Failed to fetch muscle group exercises:", error);
    return res.status(500).json({ message: "Failed to fetch muscle group exercises" });
  }
});

router.get("/exercises", async (req, res) => {
  const muscle = normalizeQueryValue(req.query.muscle);
  const type = normalizeQueryValue(req.query.type);
  const difficulty = normalizeQueryValue(req.query.difficulty);
  const equipment = normalizeQueryValue(req.query.equipment);
  const search = normalizeQueryValue(req.query.search);

  if (type && !allowedExerciseTypes.has(type.toUpperCase())) {
    return res.status(400).json({ message: "Invalid exercise type filter" });
  }

  if (difficulty && !allowedDifficulty.has(difficulty.toUpperCase())) {
    return res.status(400).json({ message: "Invalid difficulty filter" });
  }

  const where: Record<string, unknown> = {};

  if (muscle) {
    where.OR = [
      { primaryMuscleGroup: { name: { equals: muscle, mode: "insensitive" } } },
      { secondaryMuscles: { some: { muscleGroup: { name: { equals: muscle, mode: "insensitive" } } } } },
    ];
  }

  if (type) {
    where.exerciseType = type.toUpperCase();
  }

  if (difficulty) {
    where.difficulty = difficulty.toUpperCase();
  }

  if (equipment) {
    where.equipment = { equals: equipment, mode: "insensitive" };
  }

  if (search) {
    where.OR = [
      ...(Array.isArray(where.OR) ? where.OR : []),
      { name: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }

  try {
    const exercises = await prisma.exercise.findMany({
      where,
      orderBy: { name: "asc" },
      select: exerciseSelect,
    });

    return res.json(exercises);
  } catch (error) {
    console.error("Failed to fetch exercises:", error);
    return res.status(500).json({ message: "Failed to fetch exercises" });
  }
});

router.get("/exercises/:id", async (req, res) => {
  const id = req.params.id;

  try {
    const exercise = await prisma.exercise.findUnique({
      where: { id },
      select: {
        ...exerciseSelect,
        instructions: true,
        commonMistakes: true,
        safetyTips: true,
      },
    });

    if (!exercise) {
      return res.status(404).json({ message: "Exercise not found" });
    }

    return res.json(exercise);
  } catch (error) {
    console.error("Failed to fetch exercise:", error);
    return res.status(500).json({ message: "Failed to fetch exercise" });
  }
});

export default router;
