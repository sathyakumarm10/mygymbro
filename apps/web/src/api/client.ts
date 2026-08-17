const apiBaseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:5000";

const buildUrl = (path: string): string => {
  const normalizedBase = apiBaseUrl.replace(/\/$/, "");
  const normalizedPath = path.startsWith("/") ? path.slice(1) : path;
  return `${normalizedBase}/${normalizedPath}`;
};

type RequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
};

const request = async <T>(path: string, init: RequestOptions = {}): Promise<T> => {
  const response = await fetch(buildUrl(path), {
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    credentials: "include",
    ...init,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });

  if (!response.ok) {
    const rawBody = await response.text();
    let parsedBody: unknown = rawBody;

    if (rawBody) {
      try {
        parsedBody = JSON.parse(rawBody);
      } catch {
        parsedBody = rawBody;
      }
    }

    if (parsedBody && typeof parsedBody === "object") {
      const details = parsedBody as { message?: string; errors?: string[] };
      const errorMessage = details.message ??
        (Array.isArray(details.errors) ? details.errors.join("; ") : undefined);

      if (errorMessage) {
        throw new Error(errorMessage);
      }
    }

    throw new Error(
      `API request failed: ${response.status} ${response.statusText}${
        rawBody ? ` - ${rawBody}` : ""
      }`
    );
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }

  return JSON.parse(text) as T;
};

export const get = <T>(path: string) => request<T>(path);
export const post = <T>(path: string, body: unknown) => request<T>(path, { method: "POST", body });
export const put = <T>(path: string, body: unknown) => request<T>(path, { method: "PUT", body });
export const deleteRequest = <T>(path: string) => request<T>(path, { method: "DELETE" });

export const getHealth = () => get<{ status: string; service: string }>("/health");

// ---------- Auth ----------

export type AuthUser = {
  id: string;
  email: string;
  createdAt?: string;
  updatedAt?: string;
};

export type AuthResponse = {
  user: AuthUser;
};

export type AuthInput = {
  email: string;
  password: string;
};

export const signup = (input: AuthInput) => post<AuthResponse>("/api/auth/signup", input);
export const login = (input: AuthInput) => post<AuthResponse>("/api/auth/login", input);
export const logout = () => post<{ message: string }>("/api/auth/logout", {});
export const getCurrentUser = () => get<AuthResponse>("/api/auth/me");

// ---------- Profile ----------

export type UserProfile = {
  id: string;
  name: string;
  age: number;
  heightCm: number;
  weightKg: number;
  gender: string | null;
  fitnessLevel: "beginner" | "intermediate" | "advanced";
  trainingGoal:
    | "muscle_gain"
    | "fat_loss"
    | "strength"
    | "general_fitness"
    | "calisthenics"
    | "endurance";
  trainingDaysPerWeek: number;
  createdAt: string;
  updatedAt: string;
};

export type ProfileInput = {
  name: string;
  age: number;
  heightCm: number;
  weightKg: number;
  gender: string | null;
  fitnessLevel: "beginner" | "intermediate" | "advanced";
  trainingGoal:
    | "muscle_gain"
    | "fat_loss"
    | "strength"
    | "general_fitness"
    | "calisthenics"
    | "endurance";
  trainingDaysPerWeek: number;
};

export const getProfile = () => get<UserProfile>("/api/profile");
export const createProfile = (input: ProfileInput) => post<UserProfile>("/api/profile", input);
export const updateProfile = (input: ProfileInput) => put<UserProfile>("/api/profile", input);

export type MuscleGroup = {
  id: string;
  name: string;
  description: string;
};

export type ExerciseSummary = {
  id: string;
  name: string;
  description: string;
  difficulty: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  exerciseType: "STRENGTH" | "BODYWEIGHT" | "CALISTHENICS" | "CARDIO" | "MOBILITY" | "STRETCHING";
  equipment: string;
  imageUrl: string | null;
  videoUrl: string | null;
  primaryMuscleGroup: {
    id: string;
    name: string;
  };
  secondaryMuscles: Array<{
    muscleGroup: {
      id: string;
      name: string;
    };
  }>;
};

export type ExerciseDetail = ExerciseSummary & {
  instructions: string;
  commonMistakes: string;
  safetyTips: string;
};

export const getMuscleGroups = () => get<MuscleGroup[]>("/api/muscle-groups");

export const getExercises = (filters: {
  muscle?: string;
  type?: string;
  difficulty?: string;
  equipment?: string;
  search?: string;
} = {}) => {
  const params = new URLSearchParams();

  if (filters.muscle) params.set("muscle", filters.muscle);
  if (filters.type) params.set("type", filters.type);
  if (filters.difficulty) params.set("difficulty", filters.difficulty);
  if (filters.equipment) params.set("equipment", filters.equipment);
  if (filters.search) params.set("search", filters.search);

  const queryString = params.toString();
  return get<ExerciseSummary[]>(`/api/exercises${queryString ? `?${queryString}` : ""}`);
};

export const getExerciseById = (id: string) => get<ExerciseDetail>(`/api/exercises/${id}`);
export const getExercisesByMuscleGroup = (id: string) =>
  get<{ muscleGroup: MuscleGroup; exercises: ExerciseSummary[] }>(`/api/muscle-groups/${id}/exercises`);

export type WeightUnit = "KG" | "LB";

export type WorkoutSummary = {
  id: string;
  name: string;
  description: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  exerciseCount: number;
  totalSets: number;
  completedSets: number;
};

export type WorkoutSet = {
  id: string;
  setNumber: number;
  reps: number;
  weight: number | null;
  weightUnit: WeightUnit | null;
  completed: boolean;
  completedAt: string | null;
};

export type WorkoutExercise = {
  id: string;
  order: number;
  notes: string | null;
  exercise: {
    id: string;
    name: string;
    description: string;
    exerciseType: ExerciseSummary["exerciseType"];
    equipment: string;
    imageUrl: string | null;
    primaryMuscleGroup: {
      id: string;
      name: string;
    };
  };
  sets: WorkoutSet[];
};

export type Workout = {
  id: string;
  name: string;
  description: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  exercises: WorkoutExercise[];
};

export type WorkoutSetInput = {
  setNumber: number;
  reps: number;
  weight?: number;
  weightUnit?: WeightUnit;
  completed?: boolean;
};

export type WorkoutExerciseInput = {
  exerciseId: string;
  order: number;
  notes?: string;
  sets?: WorkoutSetInput[];
};

export type WorkoutInput = {
  name: string;
  description?: string;
  exercises?: WorkoutExerciseInput[];
};

export const getWorkouts = () => get<WorkoutSummary[]>("/api/workouts");
export const getWorkoutById = (id: string) => get<Workout>(`/api/workouts/${id}`);
export const createWorkout = (input: WorkoutInput) => post<Workout>("/api/workouts", input);
export const updateWorkout = (id: string, input: Partial<Pick<WorkoutInput, "name" | "description">>) =>
  put<Workout>(`/api/workouts/${id}`, input);
export const deleteWorkout = (id: string) => deleteRequest<void>(`/api/workouts/${id}`);
export const addWorkoutExercise = (id: string, input: WorkoutExerciseInput) =>
  post<WorkoutExercise>(`/api/workouts/${id}/exercises`, input);
export const removeWorkoutExercise = (workoutId: string, exerciseId: string) =>
  deleteRequest<void>(`/api/workouts/${workoutId}/exercises/${exerciseId}`);
export const createWorkoutSet = (workoutId: string, input: WorkoutSetInput & { workoutExerciseId: string }) =>
  post<WorkoutSet>(`/api/workouts/${workoutId}/sets`, input);
export const updateWorkoutSet = (
  workoutId: string,
  setId: string,
  input: Partial<Pick<WorkoutSetInput, "reps" | "weight" | "weightUnit" | "completed">>
) => put<WorkoutSet>(`/api/workouts/${workoutId}/sets/${setId}`, input);
export const completeWorkout = (id: string) => post<Workout>(`/api/workouts/${id}/complete`, {});