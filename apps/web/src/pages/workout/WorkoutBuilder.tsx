import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  createWorkout,
  getExercises,
  type ExerciseSummary,
  type WeightUnit,
} from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";

type BuilderExercise = {
  exercise: ExerciseSummary;
  sets: number;
  reps: number;
  weight: string;
  weightUnit: WeightUnit;
  notes: string;
};

const DEFAULT_SETS = 3;
const DEFAULT_REPS = 10;
const DEFAULT_WEIGHT = "";
const DEFAULT_WEIGHT_UNIT: WeightUnit = "KG";

const createBuilderExercise = (exercise: ExerciseSummary): BuilderExercise => ({
  exercise,
  sets: DEFAULT_SETS,
  reps: DEFAULT_REPS,
  weight: DEFAULT_WEIGHT,
  weightUnit: DEFAULT_WEIGHT_UNIT,
  notes: "",
});

const formatExerciseType = (value: string) =>
  value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");

export function WorkoutBuilder() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<BuilderExercise[]>([]);
  const [search, setSearch] = useState("");
  const [library, setLibrary] = useState<ExerciseSummary[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const loadLibrary = async () => {
    setLoadingLibrary(true);
    setLibraryError(null);
    try {
      const result = await getExercises({ search: search || undefined });
      setLibrary(result);
    } catch (loadError) {
      setLibraryError(loadError instanceof Error ? loadError.message : "Unable to load exercises.");
    } finally {
      setLoadingLibrary(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadLibrary();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [search]);

  const selectedIds = useMemo(() => new Set(selected.map((entry) => entry.exercise.id)), [selected]);

  const availableExercises = useMemo(
    () => library.filter((exercise) => !selectedIds.has(exercise.id)),
    [library, selectedIds]
  );

  const addExercise = (exercise: ExerciseSummary) => {
    setSelected((current) => [...current, createBuilderExercise(exercise)]);
    setErrors([]);
  };

  const removeExercise = (exerciseId: string) => {
    setSelected((current) => current.filter((entry) => entry.exercise.id !== exerciseId));
    setErrors([]);
  };

  const moveExercise = (index: number, direction: -1 | 1) => {
    setSelected((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) {
        return current;
      }
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const updateExercise = (exerciseId: string, patch: Partial<BuilderExercise>) => {
    setSelected((current) =>
      current.map((entry) =>
        entry.exercise.id === exerciseId ? { ...entry, ...patch } : entry
      )
    );
    setErrors([]);
  };

  const validate = (): string[] => {
    const validationErrors: string[] = [];

    if (!name.trim()) {
      validationErrors.push("Please enter a workout name.");
    }

    if (selected.length === 0) {
      validationErrors.push("Add at least one exercise to your workout.");
    }

    selected.forEach((entry) => {
      const exerciseName = entry.exercise.name;
      if (!Number.isInteger(entry.sets) || entry.sets < 1 || entry.sets > 20) {
        validationErrors.push(`${exerciseName}: sets must be between 1 and 20.`);
      }
      if (!Number.isInteger(entry.reps) || entry.reps < 1 || entry.reps > 100) {
        validationErrors.push(`${exerciseName}: reps must be between 1 and 100.`);
      }
      if (entry.weight !== "") {
        const weight = Number(entry.weight);
        if (!Number.isFinite(weight) || weight < 0) {
          validationErrors.push(`${exerciseName}: weight must be a non-negative number.`);
        }
      }
    });

    return validationErrors;
  };

  const handleSave = async () => {
    const validationErrors = validate();
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSaving(true);
    setErrors([]);

    try {
      const workout = await createWorkout({
        name: name.trim(),
        description: description.trim() || undefined,
        exercises: selected.map((entry, index) => ({
          exerciseId: entry.exercise.id,
          order: index + 1,
          notes: entry.notes.trim() || undefined,
          sets: Array.from({ length: entry.sets }, (_, setIndex) => ({
            setNumber: setIndex + 1,
            reps: entry.reps,
            weight: entry.weight !== "" ? Number(entry.weight) : undefined,
            weightUnit: entry.weight !== "" ? entry.weightUnit : undefined,
          })),
        })),
      });

      navigate(`/workout/active/${workout.id}`);
    } catch (saveError) {
      setErrors([saveError instanceof Error ? saveError.message : "Failed to save workout."]);
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <header className="page-header">
        <h1>Build Workout</h1>
        <p className="page-subtitle">Create a workout from the exercise library.</p>
      </header>

      <Card>
        <CardHeader title="Workout details" subtitle="Give your session a name" />
        <div className="form-fields">
          <div className="field">
            <label htmlFor="workout-name">Workout name</label>
            <input
              id="workout-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Push Day"
              maxLength={120}
            />
          </div>
          <div className="field">
            <label htmlFor="workout-description">Description (optional)</label>
            <input
              id="workout-description"
              type="text"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="e.g. Chest, shoulders and triceps"
            />
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Add exercises"
          subtitle="Search the library and add movements to your workout"
        />
        <div className="field field-search">
          <label htmlFor="builder-search">Search exercises</label>
          <input
            id="builder-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or movement..."
          />
        </div>

        {loadingLibrary ? (
          <LoadingState label="Loading exercises..." />
        ) : libraryError ? (
          <ErrorState message={libraryError} onRetry={loadLibrary} />
        ) : availableExercises.length === 0 ? (
          <EmptyState
            title="No exercises to add"
            description={selected.length > 0 ? "All matching exercises are already in your workout." : "Try a different search."}
          />
        ) : (
          <div className="builder-library-grid">
            {availableExercises.slice(0, 12).map((exercise) => (
              <article key={exercise.id} className="builder-library-card">
                <div className="builder-library-image" aria-hidden="true">
                  {exercise.imageUrl ? (
                    <img src={exercise.imageUrl} alt={exercise.name} />
                  ) : (
                    exercise.name.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="builder-library-body">
                  <div className="exercise-meta-row">
                    <span className="pill pill-accent">{exercise.primaryMuscleGroup.name}</span>
                    <span className="pill">{formatExerciseType(exercise.exerciseType)}</span>
                  </div>
                  <h3>{exercise.name}</h3>
                  <p>{exercise.description}</p>
                  <Button onClick={() => addExercise(exercise)}>Add</Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <CardHeader
          title="Selected exercises"
          subtitle={selected.length > 0 ? `${selected.length} exercise${selected.length === 1 ? "" : "s"} in your workout` : "No exercises added yet"}
        />

        {selected.length === 0 ? (
          <EmptyState
            title="Your workout is empty"
            description="Search the library above and add exercises to get started."
          />
        ) : (
          <div className="builder-exercise-list">
            {selected.map((entry, index) => (
              <article key={entry.exercise.id} className="builder-exercise-card">
                <div className="builder-exercise-header">
                  <div className="builder-exercise-order" aria-hidden="true">
                    {index + 1}
                  </div>
                  <div className="builder-exercise-title">
                    <h3>{entry.exercise.name}</h3>
                    <p>{entry.exercise.primaryMuscleGroup.name}</p>
                  </div>
                  <div className="builder-exercise-actions">
                    <Button
                      variant="ghost"
                      onClick={() => moveExercise(index, -1)}
                      disabled={index === 0}
                      aria-label={`Move ${entry.exercise.name} up`}
                    >
                      ↑
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => moveExercise(index, 1)}
                      disabled={index === selected.length - 1}
                      aria-label={`Move ${entry.exercise.name} down`}
                    >
                      ↓
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => removeExercise(entry.exercise.id)}
                      aria-label={`Remove ${entry.exercise.name}`}
                    >
                      ✕
                    </Button>
                  </div>
                </div>

                <div className="builder-exercise-config">
                  <div className="field">
                    <label htmlFor={`sets-${entry.exercise.id}`}>Sets</label>
                    <input
                      id={`sets-${entry.exercise.id}`}
                      type="number"
                      min={1}
                      max={20}
                      value={entry.sets}
                      onChange={(event) =>
                        updateExercise(entry.exercise.id, { sets: Number(event.target.value) })
                      }
                      inputMode="numeric"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`reps-${entry.exercise.id}`}>Target reps</label>
                    <input
                      id={`reps-${entry.exercise.id}`}
                      type="number"
                      min={1}
                      max={100}
                      value={entry.reps}
                      onChange={(event) =>
                        updateExercise(entry.exercise.id, { reps: Number(event.target.value) })
                      }
                      inputMode="numeric"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`weight-${entry.exercise.id}`}>Weight</label>
                    <input
                      id={`weight-${entry.exercise.id}`}
                      type="number"
                      min={0}
                      step="0.5"
                      value={entry.weight}
                      onChange={(event) =>
                        updateExercise(entry.exercise.id, { weight: event.target.value })
                      }
                      placeholder="Bodyweight"
                      inputMode="decimal"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`unit-${entry.exercise.id}`}>Unit</label>
                    <select
                      id={`unit-${entry.exercise.id}`}
                      value={entry.weightUnit}
                      onChange={(event) =>
                        updateExercise(entry.exercise.id, {
                          weightUnit: event.target.value as WeightUnit,
                        })
                      }
                    >
                      <option value="KG">kg</option>
                      <option value="LB">lb</option>
                    </select>
                  </div>
                  <div className="field builder-notes-field">
                    <label htmlFor={`notes-${entry.exercise.id}`}>Notes (optional)</label>
                    <input
                      id={`notes-${entry.exercise.id}`}
                      type="text"
                      value={entry.notes}
                      onChange={(event) =>
                        updateExercise(entry.exercise.id, { notes: event.target.value })
                      }
                      placeholder="e.g. Focus on form"
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>

      {errors.length > 0 && (
        <div className="form-errors" role="alert">
          {errors.map((error) => (
            <p key={error}>{error}</p>
          ))}
        </div>
      )}

      <div className="form-actions">
        <Button variant="secondary" onClick={() => navigate("/workout")}>
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : "Save Workout"}
        </Button>
      </div>
    </div>
  );
}