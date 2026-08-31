import { Router } from "express";
import { ActivityLevel, MealType, NutritionFitnessGoal } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import {
  calculateNutritionTargets,
  mapProfileGoalToNutritionGoal,
  mapTrainingDaysToActivityLevel,
} from "../lib/nutritionCalculator.js";

const router = Router();

// All nutrition routes require an authenticated user.
router.use(requireAuth);

const VALID_MEAL_TYPES = new Set(Object.values(MealType));
const VALID_ACTIVITY_LEVELS = new Set(Object.values(ActivityLevel));
const VALID_FITNESS_GOALS = new Set(Object.values(NutritionFitnessGoal));

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isPositiveNumber = (value: unknown): value is number =>
  isNumber(value) && value > 0;

/**
 * Helper to parse and format date string (YYYY-MM-DD) into start and end of UTC day.
 */
function getDayDateRange(dateStr?: string) {
  let targetDate: Date;
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    targetDate = new Date(`${dateStr}T00:00:00.000Z`);
  } else {
    const now = new Date();
    const isoString = now.toISOString().slice(0, 10);
    targetDate = new Date(`${isoString}T00:00:00.000Z`);
  }

  const startOfDay = new Date(targetDate);
  const endOfDay = new Date(targetDate);
  endOfDay.setUTCHours(23, 59, 59, 999);

  return { startOfDay, endOfDay, dateKey: targetDate.toISOString().slice(0, 10) };
}

/**
 * GET /api/nutrition/profile
 * Retrieves the user's NutritionProfile and latest NutritionTarget.
 * If one does not exist, automatically bootstraps targets from UserProfile.
 */
router.get("/profile", async (req, res) => {
  try {
    const userProfile = await prisma.userProfile.findUnique({
      where: { userId: req.user!.id },
      include: {
        nutritionProfile: {
          include: {
            targets: {
              orderBy: { createdAt: "desc" },
              take: 1,
            },
          },
        },
      },
    });

    if (!userProfile) {
      return res.status(404).json({ message: "No user profile found yet. Please complete profile setup first." });
    }

    let nutritionProfile = userProfile.nutritionProfile;

    if (!nutritionProfile) {
      // Auto-create nutrition profile and targets based on UserProfile
      const activityLevel = mapTrainingDaysToActivityLevel(userProfile.trainingDaysPerWeek);
      const fitnessGoal = mapProfileGoalToNutritionGoal(userProfile.trainingGoal);

      const calculated = calculateNutritionTargets({
        weightKg: userProfile.weightKg,
        heightCm: userProfile.heightCm,
        age: userProfile.age,
        gender: userProfile.gender,
        activityLevel,
        fitnessGoal,
      });

      nutritionProfile = await prisma.nutritionProfile.create({
        data: {
          userProfileId: userProfile.id,
          heightCm: userProfile.heightCm,
          weightKg: userProfile.weightKg,
          age: userProfile.age,
          sex: userProfile.gender || "prefer_not_to_say",
          activityLevel,
          fitnessGoal,
          targets: {
            create: {
              dailyCalories: calculated.dailyCalories,
              proteinGrams: calculated.proteinGrams,
              carbsGrams: calculated.carbsGrams,
              fatGrams: calculated.fatGrams,
            },
          },
        },
        include: {
          targets: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      });
    }

    const currentTarget = nutritionProfile.targets[0] || null;

    return res.json({
      nutritionProfile: {
        id: nutritionProfile.id,
        userProfileId: nutritionProfile.userProfileId,
        heightCm: nutritionProfile.heightCm,
        weightKg: nutritionProfile.weightKg,
        age: nutritionProfile.age,
        sex: nutritionProfile.sex,
        activityLevel: nutritionProfile.activityLevel,
        fitnessGoal: nutritionProfile.fitnessGoal,
        createdAt: nutritionProfile.createdAt,
        updatedAt: nutritionProfile.updatedAt,
      },
      currentTarget,
    });
  } catch (error) {
    console.error("Failed to fetch nutrition profile:", error);
    return res.status(500).json({ message: "Failed to fetch nutrition profile" });
  }
});

/**
 * PUT /api/nutrition/profile
 * Updates nutrition settings (activity level, fitness goal, or custom targets).
 */
router.put("/profile", async (req, res) => {
  try {
    const { activityLevel, fitnessGoal, customTarget } = req.body ?? {};

    const userProfile = await prisma.userProfile.findUnique({
      where: { userId: req.user!.id },
      include: {
        nutritionProfile: true,
      },
    });

    if (!userProfile) {
      return res.status(404).json({ message: "No user profile found" });
    }

    const targetActivityLevel: ActivityLevel =
      typeof activityLevel === "string" && VALID_ACTIVITY_LEVELS.has(activityLevel as ActivityLevel)
        ? (activityLevel as ActivityLevel)
        : userProfile.nutritionProfile?.activityLevel || mapTrainingDaysToActivityLevel(userProfile.trainingDaysPerWeek);

    const targetFitnessGoal: NutritionFitnessGoal =
      typeof fitnessGoal === "string" && VALID_FITNESS_GOALS.has(fitnessGoal as NutritionFitnessGoal)
        ? (fitnessGoal as NutritionFitnessGoal)
        : userProfile.nutritionProfile?.fitnessGoal || mapProfileGoalToNutritionGoal(userProfile.trainingGoal);

    let finalTarget: { dailyCalories: number; proteinGrams: number; carbsGrams: number; fatGrams: number };

    if (
      customTarget &&
      isPositiveNumber(customTarget.dailyCalories) &&
      isNumber(customTarget.proteinGrams) &&
      isNumber(customTarget.carbsGrams) &&
      isNumber(customTarget.fatGrams)
    ) {
      finalTarget = {
        dailyCalories: Math.round(customTarget.dailyCalories),
        proteinGrams: Math.round(customTarget.proteinGrams),
        carbsGrams: Math.round(customTarget.carbsGrams),
        fatGrams: Math.round(customTarget.fatGrams),
      };
    } else {
      finalTarget = calculateNutritionTargets({
        weightKg: userProfile.weightKg,
        heightCm: userProfile.heightCm,
        age: userProfile.age,
        gender: userProfile.gender,
        activityLevel: targetActivityLevel,
        fitnessGoal: targetFitnessGoal,
      });
    }

    const updatedNutritionProfile = await prisma.nutritionProfile.upsert({
      where: { userProfileId: userProfile.id },
      update: {
        heightCm: userProfile.heightCm,
        weightKg: userProfile.weightKg,
        age: userProfile.age,
        sex: userProfile.gender || "prefer_not_to_say",
        activityLevel: targetActivityLevel,
        fitnessGoal: targetFitnessGoal,
        targets: {
          create: finalTarget,
        },
      },
      create: {
        userProfileId: userProfile.id,
        heightCm: userProfile.heightCm,
        weightKg: userProfile.weightKg,
        age: userProfile.age,
        sex: userProfile.gender || "prefer_not_to_say",
        activityLevel: targetActivityLevel,
        fitnessGoal: targetFitnessGoal,
        targets: {
          create: finalTarget,
        },
      },
      include: {
        targets: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    return res.json({
      nutritionProfile: {
        id: updatedNutritionProfile.id,
        userProfileId: updatedNutritionProfile.userProfileId,
        heightCm: updatedNutritionProfile.heightCm,
        weightKg: updatedNutritionProfile.weightKg,
        age: updatedNutritionProfile.age,
        sex: updatedNutritionProfile.sex,
        activityLevel: updatedNutritionProfile.activityLevel,
        fitnessGoal: updatedNutritionProfile.fitnessGoal,
        createdAt: updatedNutritionProfile.createdAt,
        updatedAt: updatedNutritionProfile.updatedAt,
      },
      currentTarget: updatedNutritionProfile.targets[0],
    });
  } catch (error) {
    console.error("Failed to update nutrition profile:", error);
    return res.status(500).json({ message: "Failed to update nutrition profile" });
  }
});

/**
 * GET /api/nutrition/foods
 * Searches and lists available food items.
 */
router.get("/foods", async (req, res) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

    const foods = await prisma.foodItem.findMany({
      where: search
        ? {
            name: {
              contains: search,
              mode: "insensitive",
            },
          }
        : undefined,
      orderBy: { name: "asc" },
      take: limit,
    });

    return res.json(foods);
  } catch (error) {
    console.error("Failed to fetch foods:", error);
    return res.status(500).json({ message: "Failed to fetch food items" });
  }
});

/**
 * POST /api/nutrition/logs
 * Logs a food item consumption entry for the authenticated user.
 */
router.post("/logs", async (req, res) => {
  try {
    const { foodItemId, date, mealType, servings, notes } = req.body ?? {};

    if (typeof foodItemId !== "string" || !foodItemId.trim()) {
      return res.status(400).json({ message: "foodItemId is required" });
    }

    if (!isPositiveNumber(servings)) {
      return res.status(400).json({ message: "servings must be a positive number" });
    }

    if (typeof mealType !== "string" || !VALID_MEAL_TYPES.has(mealType as MealType)) {
      return res.status(400).json({ message: `mealType must be one of: ${Array.from(VALID_MEAL_TYPES).join(", ")}` });
    }

    const foodItem = await prisma.foodItem.findUnique({
      where: { id: foodItemId },
    });

    if (!foodItem) {
      return res.status(404).json({ message: "Food item not found" });
    }

    let logDate = new Date();
    if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}/.test(date)) {
      logDate = new Date(date);
    }

    const calculatedCalories = Math.round(foodItem.calories * servings);
    const calculatedProtein = Number((foodItem.proteinGrams * servings).toFixed(1));
    const calculatedCarbs = Number((foodItem.carbsGrams * servings).toFixed(1));
    const calculatedFat = Number((foodItem.fatGrams * servings).toFixed(1));

    const foodLog = await prisma.foodLog.create({
      data: {
        userId: req.user!.id,
        foodItemId: foodItem.id,
        date: logDate,
        mealType: mealType as MealType,
        servings: Number(servings),
        calories: calculatedCalories,
        proteinGrams: calculatedProtein,
        carbsGrams: calculatedCarbs,
        fatGrams: calculatedFat,
        notes: typeof notes === "string" ? notes.trim() : null,
      },
      include: {
        foodItem: true,
      },
    });

    return res.status(201).json(foodLog);
  } catch (error) {
    console.error("Failed to create food log:", error);
    return res.status(500).json({ message: "Failed to create food log" });
  }
});

/**
 * GET /api/nutrition/logs
 * Retrieves food logs for the authenticated user for a specified day.
 */
router.get("/logs", async (req, res) => {
  try {
    const { startOfDay, endOfDay } = getDayDateRange(
      typeof req.query.date === "string" ? req.query.date : undefined
    );

    const logs = await prisma.foodLog.findMany({
      where: {
        userId: req.user!.id,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      include: {
        foodItem: true,
      },
      orderBy: { createdAt: "asc" },
    });

    return res.json(logs);
  } catch (error) {
    console.error("Failed to fetch food logs:", error);
    return res.status(500).json({ message: "Failed to fetch food logs" });
  }
});

/**
 * PUT /api/nutrition/logs/:id
 * Updates an existing food log owned by the authenticated user.
 */
router.put("/logs/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { servings, mealType, notes } = req.body ?? {};

    const existingLog = await prisma.foodLog.findUnique({
      where: { id },
      include: { foodItem: true },
    });

    if (!existingLog || existingLog.userId !== req.user!.id) {
      return res.status(404).json({ message: "Food log not found" });
    }

    const updatedServings = isPositiveNumber(servings) ? servings : existingLog.servings;
    const updatedMealType =
      typeof mealType === "string" && VALID_MEAL_TYPES.has(mealType as MealType)
        ? (mealType as MealType)
        : existingLog.mealType;

    const calculatedCalories = Math.round(existingLog.foodItem.calories * updatedServings);
    const calculatedProtein = Number((existingLog.foodItem.proteinGrams * updatedServings).toFixed(1));
    const calculatedCarbs = Number((existingLog.foodItem.carbsGrams * updatedServings).toFixed(1));
    const calculatedFat = Number((existingLog.foodItem.fatGrams * updatedServings).toFixed(1));

    const updated = await prisma.foodLog.update({
      where: { id },
      data: {
        servings: updatedServings,
        mealType: updatedMealType,
        calories: calculatedCalories,
        proteinGrams: calculatedProtein,
        carbsGrams: calculatedCarbs,
        fatGrams: calculatedFat,
        notes: typeof notes === "string" ? notes.trim() : existingLog.notes,
      },
      include: {
        foodItem: true,
      },
    });

    return res.json(updated);
  } catch (error) {
    console.error("Failed to update food log:", error);
    return res.status(500).json({ message: "Failed to update food log" });
  }
});

/**
 * DELETE /api/nutrition/logs/:id
 * Deletes a food log owned by the authenticated user.
 */
router.delete("/logs/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const existingLog = await prisma.foodLog.findUnique({
      where: { id },
    });

    if (!existingLog || existingLog.userId !== req.user!.id) {
      return res.status(404).json({ message: "Food log not found" });
    }

    await prisma.foodLog.delete({
      where: { id },
    });

    return res.json({ message: "Food log removed successfully" });
  } catch (error) {
    console.error("Failed to delete food log:", error);
    return res.status(500).json({ message: "Failed to delete food log" });
  }
});

/**
 * GET /api/nutrition/summary/daily
 * Computes daily totals, targets, and remaining values.
 */
router.get("/summary/daily", async (req, res) => {
  try {
    const { startOfDay, endOfDay, dateKey } = getDayDateRange(
      typeof req.query.date === "string" ? req.query.date : undefined
    );

    const [logs, userProfile] = await Promise.all([
      prisma.foodLog.findMany({
        where: {
          userId: req.user!.id,
          date: {
            gte: startOfDay,
            lte: endOfDay,
          },
        },
        include: {
          foodItem: true,
        },
      }),
      prisma.userProfile.findUnique({
        where: { userId: req.user!.id },
        include: {
          nutritionProfile: {
            include: {
              targets: {
                orderBy: { createdAt: "desc" },
                take: 1,
              },
            },
          },
        },
      }),
    ]);

    let target = userProfile?.nutritionProfile?.targets[0] || null;

    if (!target && userProfile) {
      // Auto-calculate fallback target
      const activityLevel = mapTrainingDaysToActivityLevel(userProfile.trainingDaysPerWeek);
      const fitnessGoal = mapProfileGoalToNutritionGoal(userProfile.trainingGoal);
      const calculated = calculateNutritionTargets({
        weightKg: userProfile.weightKg,
        heightCm: userProfile.heightCm,
        age: userProfile.age,
        gender: userProfile.gender,
        activityLevel,
        fitnessGoal,
      });
      target = {
        id: "default-target",
        nutritionProfileId: "temp",
        dailyCalories: calculated.dailyCalories,
        proteinGrams: calculated.proteinGrams,
        carbsGrams: calculated.carbsGrams,
        fatGrams: calculated.fatGrams,
        calculationDate: new Date(),
        createdAt: new Date(),
      };
    }

    const totals = logs.reduce(
      (acc, log) => {
        acc.calories += log.calories;
        acc.proteinGrams += log.proteinGrams;
        acc.carbsGrams += log.carbsGrams;
        acc.fatGrams += log.fatGrams;
        return acc;
      },
      { calories: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0 }
    );

    totals.proteinGrams = Number(totals.proteinGrams.toFixed(1));
    totals.carbsGrams = Number(totals.carbsGrams.toFixed(1));
    totals.fatGrams = Number(totals.fatGrams.toFixed(1));

    const targetCalories = target?.dailyCalories ?? 2000;
    const targetProtein = target?.proteinGrams ?? 150;
    const targetCarbs = target?.carbsGrams ?? 200;
    const targetFat = target?.fatGrams ?? 65;

    const remaining = {
      calories: targetCalories - totals.calories,
      proteinGrams: Number((targetProtein - totals.proteinGrams).toFixed(1)),
      carbsGrams: Number((targetCarbs - totals.carbsGrams).toFixed(1)),
      fatGrams: Number((targetFat - totals.fatGrams).toFixed(1)),
    };

    const mealBreakdown: Record<MealType, { calories: number; proteinGrams: number; carbsGrams: number; fatGrams: number; itemsCount: number }> = {
      BREAKFAST: { calories: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0, itemsCount: 0 },
      LUNCH: { calories: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0, itemsCount: 0 },
      DINNER: { calories: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0, itemsCount: 0 },
      SNACK: { calories: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0, itemsCount: 0 },
    };

    for (const log of logs) {
      if (mealBreakdown[log.mealType]) {
        mealBreakdown[log.mealType].calories += log.calories;
        mealBreakdown[log.mealType].proteinGrams += log.proteinGrams;
        mealBreakdown[log.mealType].carbsGrams += log.carbsGrams;
        mealBreakdown[log.mealType].fatGrams += log.fatGrams;
        mealBreakdown[log.mealType].itemsCount += 1;
      }
    }

    for (const type of Object.keys(mealBreakdown) as MealType[]) {
      mealBreakdown[type].proteinGrams = Number(mealBreakdown[type].proteinGrams.toFixed(1));
      mealBreakdown[type].carbsGrams = Number(mealBreakdown[type].carbsGrams.toFixed(1));
      mealBreakdown[type].fatGrams = Number(mealBreakdown[type].fatGrams.toFixed(1));
    }

    return res.json({
      date: dateKey,
      totals,
      target: target
        ? {
            dailyCalories: target.dailyCalories,
            proteinGrams: target.proteinGrams,
            carbsGrams: target.carbsGrams,
            fatGrams: target.fatGrams,
          }
        : null,
      remaining,
      mealBreakdown,
      logsCount: logs.length,
    });
  } catch (error) {
    console.error("Failed to generate daily nutrition summary:", error);
    return res.status(500).json({ message: "Failed to generate daily summary" });
  }
});

/**
 * GET /api/nutrition/summary/weekly
 * Computes 7-day intake history leading up to the target date.
 */
router.get("/summary/weekly", async (req, res) => {
  try {
    const { startOfDay: endDay } = getDayDateRange(
      typeof req.query.date === "string" ? req.query.date : undefined
    );

    // 7 days window (inclusive of end date)
    const startDate = new Date(endDay);
    startDate.setDate(startDate.getDate() - 6);
    startDate.setUTCHours(0, 0, 0, 0);

    const endDate = new Date(endDay);
    endDate.setUTCHours(23, 59, 59, 999);

    const logs = await prisma.foodLog.findMany({
      where: {
        userId: req.user!.id,
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
    });

    const dailyMap = new Map<string, { date: string; calories: number; proteinGrams: number; carbsGrams: number; fatGrams: number }>();

    for (let i = 0; i < 7; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      const dateKey = d.toISOString().slice(0, 10);
      dailyMap.set(dateKey, {
        date: dateKey,
        calories: 0,
        proteinGrams: 0,
        carbsGrams: 0,
        fatGrams: 0,
      });
    }

    for (const log of logs) {
      const logDateKey = log.date.toISOString().slice(0, 10);
      const entry = dailyMap.get(logDateKey);
      if (entry) {
        entry.calories += log.calories;
        entry.proteinGrams += log.proteinGrams;
        entry.carbsGrams += log.carbsGrams;
        entry.fatGrams += log.fatGrams;
      }
    }

    const days = Array.from(dailyMap.values()).map((d) => ({
      ...d,
      proteinGrams: Number(d.proteinGrams.toFixed(1)),
      carbsGrams: Number(d.carbsGrams.toFixed(1)),
      fatGrams: Number(d.fatGrams.toFixed(1)),
    }));

    const totalWeekCalories = days.reduce((sum, d) => sum + d.calories, 0);
    const averageCalories = Math.round(totalWeekCalories / 7);

    return res.json({
      startDate: startDate.toISOString().slice(0, 10),
      endDate: endDate.toISOString().slice(0, 10),
      averageCalories,
      days,
    });
  } catch (error) {
    console.error("Failed to generate weekly nutrition summary:", error);
    return res.status(500).json({ message: "Failed to generate weekly summary" });
  }
});

export default router;