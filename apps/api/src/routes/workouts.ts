import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

// All workout routes require an authenticated user and only ever operate on
// workouts owned by that user. Ownership is always derived from req.user.
router.use(requireAuth);

const VALID_WEIGHT_UNITS = new Set(["KG", "LB"]);

const isString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const isOptionalString = (value: unknown): value is string =>
  typeof value === "string";

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isPositiveInt = (value: unknown): value is number =>
  isNumber(value) && Number.isInteger(value) && value > 0;

const isNonNegativeNumber = (value: unknown): value is number =>
  isNumber(value) && value >= 0;

const isWeightUnit = (value: unknown): value is "KG" | "LB" =>
  typeof value === "string" && VALID_WEIGHT_UNITS.has(value);

type SetInput = {
  setNumber?: unknown;
  reps?: unknown;
  weight?: unknown;
  weightUnit?: unknown;
  completed?: unknown;
};

type ExerciseInput = {
  exerciseId?: unknown;
  order?: unknown;
  notes?: unknown;
  sets?: unknown;
};

type WorkoutInput = {
  name?: unknown;
  description?: unknown;
  exercises?: unknown;
};

const validateSetInput = (set: SetInput, index: number): string[] => {
  const errors: string[] = [];

  if (!isPositiveInt(set.setNumber)) {
    errors.push(`exercises[].sets[${index}].setNumber must be a positive integer`);
  }

  if (!isPositiveInt(set.reps)) {
    errors.push(`exercises[].sets[${index}].reps must be a positive integer`);
  }

  if (set.weight !== undefined && set.weight !== null && !isNonNegativeNumber(set.weight)) {
    errors.push(`exercises[].sets[${index}].weight must be a non-negative number`);
  }

  if (set.weightUnit !== undefined && set.weightUnit !== null && !isWeightUnit(set.weightUnit)) {
    errors.push(`exercises[].sets[${index}].weightUnit must be one of: KG, LB`);
  }

  if (set.completed !== undefined && typeof set.completed !== "boolean") {
    errors.push(`exercises[].sets[${index}].completed must be a boolean`);
  }

  return errors;
};

const validateExerciseInput = (exercise: ExerciseInput, index: number): string[] => {
  const errors: string[] = [];

  if (!isString(exercise.exerciseId)) {
    errors.push(`exercises[${index}].exerciseId is required and must be a non-empty string`);
  }

  if (!isPositiveInt(exercise.order)) {
    errors.push(`exercises[${index}].order must be a positive integer`);
  }

  if (exercise.notes !== undefined && exercise.notes !== null && !isOptionalString(exercise.notes)) {
    errors.push(`exercises[${index}].notes must be a string`);
  }

  if (exercise.sets !== undefined && exercise.sets !== null) {
    if (!Array.isArray(exercise.sets)) {
      errors.push(`exercises[${index}].sets must be an array`);
    } else {
      exercise.sets.forEach((set, setIndex) => {
        errors.push(...validateSetInput(set as SetInput, setIndex));
      });
    }
  }

  return errors;
};

const validateWorkoutInput = (body: WorkoutInput): string[] => {
  const errors: string[] = [];

  if (!isString(body.name)) {
    errors.push("name is required and must be a non-empty string");
  } else if (body.name.length > 120) {
    errors.push("name must be 120 characters or fewer");
  }

  if (body.description !== undefined && body.description !== null && !isOptionalString(body.description)) {
    errors.push("description must be a string");
  }

  if (body.exercises !== undefined && body.exercises !== null) {
    if (!Array.isArray(body.exercises)) {
      errors.push("exercises must be an array");
    } else {
      body.exercises.forEach((exercise, index) => {
        errors.push(...validateExerciseInput(exercise as ExerciseInput, index));
      });
    }
  }

  return errors;
};

const workoutSelect = {
  id: true,
  name: true,
  description: true,
  startedAt: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  exercises: {
    orderBy: { order: "asc" as const },
    select: {
      id: true,
      order: true,
      notes: true,
      exercise: {
        select: {
          id: true,
          name: true,
          description: true,
          exerciseType: true,
          equipment: true,
          imageUrl: true,
          primaryMuscleGroup: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      sets: {
        orderBy: { setNumber: "asc" as const },
        select: {
          id: true,
          setNumber: true,
          reps: true,
          weight: true,
          weightUnit: true,
          completed: true,
          completedAt: true,
        },
      },
    },
  },
} as const;

// GET /api/workouts - list the authenticated user's workouts
router.get("/workouts", async (req, res) => {
  try {
    const workouts = await prisma.workout.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        description: true,
        startedAt: true,
        completedAt: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            exercises: true,
          },
        },
        exercises: {
          select: {
            sets: {
              select: {
                completed: true,
              },
            },
          },
        },
      },
    });

    const summary = workouts.map((workout) => {
      const totalSets = workout.exercises.reduce(
        (sum, exercise) => sum + exercise.sets.length,
        0
      );
      const completedSets = workout.exercises.reduce(
        (sum, exercise) =>
          sum + exercise.sets.filter((set) => set.completed).length,
        0
      );

      return {
        id: workout.id,
        name: workout.name,
        description: workout.description,
        startedAt: workout.startedAt,
        completedAt: workout.completedAt,
        createdAt: workout.createdAt,
        updatedAt: workout.updatedAt,
        exerciseCount: workout._count.exercises,
        totalSets,
        completedSets,
      };
    });

    return res.json(summary);
  } catch (error) {
    console.error("Failed to fetch workouts:", error);
    return res.status(500).json({ message: "Failed to fetch workouts" });
  }
});

// GET /api/workouts/:id - get a single workout with exercises and sets
router.get("/workouts/:id", async (req, res) => {
  const id = req.params.id;

  try {
    const workout = await prisma.workout.findFirst({
      where: { id, userId: req.user!.id },
      select: workoutSelect,
    });

    if (!workout) {
      return res.status(404).json({ message: "Workout not found" });
    }

    return res.json(workout);
  } catch (error) {
    console.error("Failed to fetch workout:", error);
    return res.status(500).json({ message: "Failed to fetch workout" });
  }
});

// POST /api/workouts - create a workout
router.post("/workouts", async (req, res) => {
  const errors = validateWorkoutInput(req.body ?? {});

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  const { name, description, exercises } = req.body as {
    name: string;
    description?: string;
    exercises?: Array<{
      exerciseId: string;
      order: number;
      notes?: string;
      sets?: Array<{
        setNumber: number;
        reps: number;
        weight?: number;
        weightUnit?: "KG" | "LB";
        completed?: boolean;
      }>;
    }>;
  };

  try {
    if (exercises && exercises.length > 0) {
      const exerciseIds = exercises.map((exercise) => exercise.exerciseId);
      const existingExercises = await prisma.exercise.findMany({
        where: { id: { in: exerciseIds } },
        select: { id: true },
      });

      if (existingExercises.length !== exerciseIds.length) {
        return res.status(400).json({ message: "One or more exercises do not exist" });
      }
    }

    const workout = await prisma.workout.create({
      data: {
        userId: req.user!.id,
        name,
        description: description ?? null,
        exercises: exercises
          ? {
              create: exercises.map((exercise) => ({
                exerciseId: exercise.exerciseId,
                order: exercise.order,
                notes: exercise.notes ?? null,
                sets: exercise.sets
                  ? {
                      create: exercise.sets.map((set) => ({
                        setNumber: set.setNumber,
                        reps: set.reps,
                        weight: set.weight ?? null,
                        weightUnit: set.weightUnit ?? null,
                        completed: set.completed ?? false,
                        completedAt: set.completed ? new Date() : null,
                      })),
                    }
                  : undefined,
              })),
            }
          : undefined,
      },
      select: workoutSelect,
    });

    return res.status(201).json(workout);
  } catch (error) {
    console.error("Failed to create workout:", error);
    return res.status(500).json({ message: "Failed to create workout" });
  }
});

// PUT /api/workouts/:id - update workout name and description
router.put("/workouts/:id", async (req, res) => {
  const id = req.params.id;
  const body = req.body ?? {};

  const errors: string[] = [];

  if (body.name !== undefined && body.name !== null) {
    if (!isString(body.name)) {
      errors.push("name must be a non-empty string");
    } else if (body.name.length > 120) {
      errors.push("name must be 120 characters or fewer");
    }
  }

  if (body.description !== undefined && body.description !== null && !isOptionalString(body.description)) {
    errors.push("description must be a string");
  }

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  try {
    const existing = await prisma.workout.findFirst({
      where: { id, userId: req.user!.id },
      select: { id: true },
    });

    if (!existing) {
      return res.status(404).json({ message: "Workout not found" });
    }

    const workout = await prisma.workout.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.description !== undefined
          ? { description: body.description }
          : {}),
      },
      select: workoutSelect,
    });

    return res.json(workout);
  } catch (error) {
    console.error("Failed to update workout:", error);
    return res.status(500).json({ message: "Failed to update workout" });
  }
});

// DELETE /api/workouts/:id - delete a workout
router.delete("/workouts/:id", async (req, res) => {
  const id = req.params.id;

  try {
    const existing = await prisma.workout.findFirst({
      where: { id, userId: req.user!.id },
      select: { id: true },
    });

    if (!existing) {
      return res.status(404).json({ message: "Workout not found" });
    }

    await prisma.workout.delete({ where: { id } });

    return res.status(204).send();
  } catch (error) {
    console.error("Failed to delete workout:", error);
    return res.status(500).json({ message: "Failed to delete workout" });
  }
});

// POST /api/workouts/:id/exercises - add an exercise to a workout
router.post("/workouts/:id/exercises", async (req, res) => {
  const workoutId = req.params.id;
  const body = req.body ?? {};

  const errors = validateExerciseInput(body, 0);

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  const { exerciseId, order, notes, sets } = body as {
    exerciseId: string;
    order: number;
    notes?: string;
    sets?: Array<{
      setNumber: number;
      reps: number;
      weight?: number;
      weightUnit?: "KG" | "LB";
      completed?: boolean;
    }>;
  };

  try {
    const workout = await prisma.workout.findFirst({
      where: { id: workoutId, userId: req.user!.id },
      select: { id: true },
    });

    if (!workout) {
      return res.status(404).json({ message: "Workout not found" });
    }

    const exercise = await prisma.exercise.findUnique({
      where: { id: exerciseId },
      select: { id: true },
    });

    if (!exercise) {
      return res.status(400).json({ message: "Exercise does not exist" });
    }

    const workoutExercise = await prisma.workoutExercise.create({
      data: {
        workoutId,
        exerciseId,
        order,
        notes: notes ?? null,
        sets: sets
          ? {
              create: sets.map((set) => ({
                setNumber: set.setNumber,
                reps: set.reps,
                weight: set.weight ?? null,
                weightUnit: set.weightUnit ?? null,
                completed: set.completed ?? false,
                completedAt: set.completed ? new Date() : null,
              })),
            }
          : undefined,
      },
      select: {
        id: true,
        order: true,
        notes: true,
        exercise: {
          select: {
            id: true,
            name: true,
            description: true,
            exerciseType: true,
            equipment: true,
            imageUrl: true,
            primaryMuscleGroup: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        sets: {
          orderBy: { setNumber: "asc" },
          select: {
            id: true,
            setNumber: true,
            reps: true,
            weight: true,
            weightUnit: true,
            completed: true,
            completedAt: true,
          },
        },
      },
    });

    return res.status(201).json(workoutExercise);
  } catch (error) {
    console.error("Failed to add exercise to workout:", error);
    return res.status(500).json({ message: "Failed to add exercise to workout" });
  }
});

// DELETE /api/workouts/:id/exercises/:exerciseId - remove an exercise from a workout
router.delete("/workouts/:id/exercises/:exerciseId", async (req, res) => {
  const workoutId = req.params.id;
  const exerciseId = req.params.exerciseId;

  try {
    const workout = await prisma.workout.findFirst({
      where: { id: workoutId, userId: req.user!.id },
      select: { id: true },
    });

    if (!workout) {
      return res.status(404).json({ message: "Workout not found" });
    }

    const workoutExercise = await prisma.workoutExercise.findFirst({
      where: {
        workoutId,
        exerciseId,
      },
      select: { id: true },
    });

    if (!workoutExercise) {
      return res.status(404).json({ message: "Exercise not found in workout" });
    }

    await prisma.workoutExercise.delete({
      where: { id: workoutExercise.id },
    });

    return res.status(204).send();
  } catch (error) {
    console.error("Failed to remove exercise from workout:", error);
    return res.status(500).json({ message: "Failed to remove exercise from workout" });
  }
});

// POST /api/workouts/:id/sets - create a set for a workout exercise
router.post("/workouts/:id/sets", async (req, res) => {
  const workoutId = req.params.id;
  const body = req.body ?? {};

  const errors = validateSetInput(body, 0);

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  const { workoutExerciseId, setNumber, reps, weight, weightUnit, completed } = body as {
    workoutExerciseId: string;
    setNumber: number;
    reps: number;
    weight?: number;
    weightUnit?: "KG" | "LB";
    completed?: boolean;
  };

  try {
    const workout = await prisma.workout.findFirst({
      where: { id: workoutId, userId: req.user!.id },
      select: { id: true },
    });

    if (!workout) {
      return res.status(404).json({ message: "Workout not found" });
    }

    const workoutExercise = await prisma.workoutExercise.findFirst({
      where: {
        id: workoutExerciseId,
        workoutId,
      },
      select: { id: true },
    });

    if (!workoutExercise) {
      return res.status(404).json({ message: "Workout exercise not found" });
    }

    const set = await prisma.workoutSet.create({
      data: {
        workoutExerciseId,
        setNumber,
        reps,
        weight: weight ?? null,
        weightUnit: weightUnit ?? null,
        completed: completed ?? false,
        completedAt: completed ? new Date() : null,
      },
    });

    return res.status(201).json(set);
  } catch (error) {
    console.error("Failed to create set:", error);
    return res.status(500).json({ message: "Failed to create set" });
  }
});

// PUT /api/workouts/:id/sets/:setId - update a set
router.put("/workouts/:id/sets/:setId", async (req, res) => {
  const workoutId = req.params.id;
  const setId = req.params.setId;
  const body = req.body ?? {};

  const errors: string[] = [];

  if (body.reps !== undefined && body.reps !== null && !isPositiveInt(body.reps)) {
    errors.push("reps must be a positive integer");
  }

  if (body.weight !== undefined && body.weight !== null && !isNonNegativeNumber(body.weight)) {
    errors.push("weight must be a non-negative number");
  }

  if (body.weightUnit !== undefined && body.weightUnit !== null && !isWeightUnit(body.weightUnit)) {
    errors.push("weightUnit must be one of: KG, LB");
  }

  if (body.completed !== undefined && typeof body.completed !== "boolean") {
    errors.push("completed must be a boolean");
  }

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  try {
    const workout = await prisma.workout.findFirst({
      where: { id: workoutId, userId: req.user!.id },
      select: { id: true },
    });

    if (!workout) {
      return res.status(404).json({ message: "Workout not found" });
    }

    const existingSet = await prisma.workoutSet.findFirst({
      where: {
        id: setId,
        workoutExercise: {
          workoutId,
        },
      },
      select: { id: true, completed: true },
    });

    if (!existingSet) {
      return res.status(404).json({ message: "Set not found" });
    }

    const completed = body.completed !== undefined ? body.completed : existingSet.completed;

    const set = await prisma.workoutSet.update({
      where: { id: setId },
      data: {
        ...(body.reps !== undefined ? { reps: body.reps } : {}),
        ...(body.weight !== undefined ? { weight: body.weight } : {}),
        ...(body.weightUnit !== undefined ? { weightUnit: body.weightUnit } : {}),
        completed,
        completedAt: completed ? new Date() : null,
      },
    });

    return res.json(set);
  } catch (error) {
    console.error("Failed to update set:", error);
    return res.status(500).json({ message: "Failed to update set" });
  }
});

// POST /api/workouts/:id/complete - complete a workout
router.post("/workouts/:id/complete", async (req, res) => {
  const workoutId = req.params.id;

  try {
    const workout = await prisma.workout.findFirst({
      where: { id: workoutId, userId: req.user!.id },
      select: {
        id: true,
        startedAt: true,
        completedAt: true,
        exercises: {
          select: {
            id: true,
            sets: {
              select: {
                id: true,
                completed: true,
              },
            },
          },
        },
      },
    });

    if (!workout) {
      return res.status(404).json({ message: "Workout not found" });
    }

    if (workout.completedAt) {
      return res.status(409).json({ message: "Workout is already completed" });
    }

    const now = new Date();

    // Mark all sets as completed
    const setIds = workout.exercises.flatMap((exercise) =>
      exercise.sets.map((set) => set.id)
    );

    if (setIds.length > 0) {
      await prisma.workoutSet.updateMany({
        where: { id: { in: setIds } },
        data: {
          completed: true,
          completedAt: now,
        },
      });
    }

    const completedWorkout = await prisma.workout.update({
      where: { id: workoutId },
      data: {
        completedAt: now,
        startedAt: workout.startedAt ?? now,
      },
      select: workoutSelect,
    });

    return res.json(completedWorkout);
  } catch (error) {
    console.error("Failed to complete workout:", error);
    return res.status(500).json({ message: "Failed to complete workout" });
  }
});

export default router;