import { ActivityLevel, NutritionFitnessGoal } from "@prisma/client";

export interface CalculationInput {
  weightKg: number;
  heightCm: number;
  age: number;
  gender?: string | null;
  activityLevel: ActivityLevel;
  fitnessGoal: NutritionFitnessGoal;
}

export interface NutritionTargetsResult {
  dailyCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
}

/**
 * Activity Multipliers based on standard physical activity levels
 */
const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  SEDENTARY: 1.2,
  LIGHTLY_ACTIVE: 1.375,
  MODERATELY_ACTIVE: 1.55,
  VERY_ACTIVE: 1.725,
  EXTRA_ACTIVE: 1.9,
};

/**
 * Calorie adjustments according to the user's primary fitness goal
 */
const GOAL_CALORIE_ADJUSTMENTS: Record<NutritionFitnessGoal, number> = {
  LOSE_WEIGHT: -450,
  MAINTAIN_WEIGHT: 0,
  GAIN_MUSCLE: 350,
};

/**
 * Map trainingGoal from UserProfile into NutritionFitnessGoal
 */
export function mapProfileGoalToNutritionGoal(goal?: string | null): NutritionFitnessGoal {
  if (!goal) return NutritionFitnessGoal.MAINTAIN_WEIGHT;
  const normalized = goal.toLowerCase();
  if (normalized.includes("fat_loss") || normalized.includes("lose") || normalized.includes("cut")) {
    return NutritionFitnessGoal.LOSE_WEIGHT;
  }
  if (normalized.includes("muscle_gain") || normalized.includes("bulk") || normalized.includes("gain")) {
    return NutritionFitnessGoal.GAIN_MUSCLE;
  }
  return NutritionFitnessGoal.MAINTAIN_WEIGHT;
}

/**
 * Estimate activity level from training days per week
 */
export function mapTrainingDaysToActivityLevel(days?: number | null): ActivityLevel {
  if (!days || days <= 1) return ActivityLevel.SEDENTARY;
  if (days <= 3) return ActivityLevel.LIGHTLY_ACTIVE;
  if (days <= 5) return ActivityLevel.MODERATELY_ACTIVE;
  if (days === 6) return ActivityLevel.VERY_ACTIVE;
  return ActivityLevel.EXTRA_ACTIVE;
}

/**
 * Calculates daily calorie and macronutrient targets using the Mifflin-St Jeor equation.
 */
export function calculateNutritionTargets(input: CalculationInput): NutritionTargetsResult {
  const { weightKg, heightCm, age, gender, activityLevel, fitnessGoal } = input;

  // Mifflin-St Jeor BMR equation:
  // Base BMR = (10 * weight in kg) + (6.25 * height in cm) - (5 * age in years)
  // Men: Base + 5
  // Women: Base - 161
  // Other/Unspecified: Base - 78 (neutral average)
  let bmr = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const normalizedGender = gender?.toLowerCase() ?? "";

  if (normalizedGender === "male" || normalizedGender === "m") {
    bmr += 5;
  } else if (normalizedGender === "female" || normalizedGender === "f") {
    bmr -= 161;
  } else {
    bmr -= 78;
  }

  // TDEE = BMR * Activity Factor
  const activityFactor = ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.375;
  const tdee = bmr * activityFactor;

  // Target Calories adjusted for goal
  const goalAdjustment = GOAL_CALORIE_ADJUSTMENTS[fitnessGoal] ?? 0;
  let targetCalories = Math.round(tdee + goalAdjustment);

  // Safe lower bound safeguard (minimum 1200 kcal)
  if (targetCalories < 1200) {
    targetCalories = 1200;
  }

  // Macro distribution:
  // Protein: ~2.0 g per kg of body weight (4 kcal / g)
  // Minimum protein: 20% of calories, maximum: 35%
  let proteinGrams = Math.round(weightKg * 2.0);
  if (fitnessGoal === NutritionFitnessGoal.GAIN_MUSCLE) {
    proteinGrams = Math.round(weightKg * 2.2);
  } else if (fitnessGoal === NutritionFitnessGoal.LOSE_WEIGHT) {
    proteinGrams = Math.round(weightKg * 2.1);
  }

  const proteinCalories = proteinGrams * 4;

  // Fat: 25% of total calories (9 kcal / g)
  const fatCalories = targetCalories * 0.25;
  const fatGrams = Math.round(fatCalories / 9);

  // Carbs: Remaining calories (4 kcal / g)
  const remainingCaloriesForCarbs = Math.max(0, targetCalories - proteinCalories - (fatGrams * 9));
  const carbsGrams = Math.round(remainingCaloriesForCarbs / 4);

  return {
    dailyCalories: targetCalories,
    proteinGrams,
    carbsGrams,
    fatGrams,
  };
}