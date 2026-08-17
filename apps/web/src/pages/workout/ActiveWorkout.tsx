import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  completeWorkout,
  getWorkoutById,
  updateWorkoutSet,
  type Workout,
  type WorkoutExercise,
  type WorkoutSet,
} from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ErrorState, LoadingState } from "../../components/ui/States";
import { RestTimer } from "../../components/workout/RestTimer";

const formatWeight = (set: WorkoutSet): string => {
  if (set.weight === null || set.weight === undefined) {
    return "Bodyweight";
  }
  return `${set.weight} ${set.weightUnit ?? ""}`.trim();
};

const isBodyweightExercise = (exercise: WorkoutExercise): boolean => {
  const type = exercise.exercise.exerciseType;
  return type === "BODYWEIGHT" || type === "CALISTHENICS";
};

export function ActiveWorkout() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [currentSetIndex, setCurrentSetIndex] = useState(0);
  const [showRestTimer, setShowRestTimer] = useState(false);
  const [saving, setSaving] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const loadWorkout = async () => {
    if (!id) {
      setError("Missing workout id.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await getWorkoutById(id);
      setWorkout(result);

      if (result.completedAt) {
        navigate(`/workout/summary/${result.id}`, { replace: true });
        return;
      }

      // Find the first incomplete set to resume from
      let foundExerciseIndex = 0;
      let foundSetIndex = 0;
      let found = false;

      for (let exerciseIndex = 0; exerciseIndex < result.exercises.length; exerciseIndex++) {
        const exercise = result.exercises[exerciseIndex];
        for (let setIndex = 0; setIndex < exercise.sets.length; setIndex++) {
          if (!exercise.sets[setIndex].completed) {
            foundExerciseIndex = exerciseIndex;
            foundSetIndex = setIndex;
            found = true;
            break;
          }
        }
        if (found) {
          break;
        }
      }

      setCurrentExerciseIndex(foundExerciseIndex);
      setCurrentSetIndex(foundSetIndex);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load workout.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadWorkout();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [id]);

  const currentExercise = workout?.exercises[currentExerciseIndex] ?? null;
  const currentSet = currentExercise?.sets[currentSetIndex] ?? null;

  const totalSets = useMemo(
    () => workout?.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0) ?? 0,
    [workout]
  );

  const completedSets = useMemo(
    () =>
      workout?.exercises.reduce(
        (sum, exercise) => sum + exercise.sets.filter((set) => set.completed).length,
        0
      ) ?? 0,
    [workout]
  );

  const progressPercent = totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0;

  const handleSetComplete = async () => {
    if (!workout || !currentExercise || !currentSet) {
      return;
    }

    setSaving(true);
    try {
      const updatedSet = await updateWorkoutSet(workout.id, currentSet.id, {
        completed: true,
      });

      setWorkout((current) => {
        if (!current) {
          return current;
        }
        return {
          ...current,
          exercises: current.exercises.map((exercise) => {
            if (exercise.id !== currentExercise.id) {
              return exercise;
            }
            return {
              ...exercise,
              sets: exercise.sets.map((set) =>
                set.id === updatedSet.id ? updatedSet : set
              ),
            };
          }),
        };
      });

      setShowRestTimer(true);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to save set.");
    } finally {
      setSaving(false);
    }
  };

  const handleRepsChange = (value: string) => {
    if (!workout || !currentExercise || !currentSet) {
      return;
    }

    const reps = Number(value);
    if (!Number.isFinite(reps) || reps < 1) {
      return;
    }

    void updateWorkoutSet(workout.id, currentSet.id, { reps });
    setWorkout((current) => {
      if (!current) {
        return current;
      }
      return {
        ...current,
        exercises: current.exercises.map((exercise) => {
          if (exercise.id !== currentExercise.id) {
            return exercise;
          }
          return {
            ...exercise,
            sets: exercise.sets.map((set) =>
              set.id === currentSet.id ? { ...set, reps } : set
            ),
          };
        }),
      };
    });
  };

  const handleWeightChange = (value: string) => {
    if (!workout || !currentExercise || !currentSet) {
      return;
    }

    const weight = Number(value);
    if (!Number.isFinite(weight) || weight < 0) {
      return;
    }

    void updateWorkoutSet(workout.id, currentSet.id, { weight });
    setWorkout((current) => {
      if (!current) {
        return current;
      }
      return {
        ...current,
        exercises: current.exercises.map((exercise) => {
          if (exercise.id !== currentExercise.id) {
            return exercise;
          }
          return {
            ...exercise,
            sets: exercise.sets.map((set) =>
              set.id === currentSet.id ? { ...set, weight } : set
            ),
          };
        }),
      };
    });
  };

  const handleRestComplete = () => {
    setShowRestTimer(false);
    advanceToNextSet();
  };

  const handleRestSkip = () => {
    setShowRestTimer(false);
    advanceToNextSet();
  };

  const advanceToNextSet = () => {
    if (!workout) {
      return;
    }

    const exercise = workout.exercises[currentExerciseIndex];
    if (!exercise) {
      return;
    }

    if (currentSetIndex < exercise.sets.length - 1) {
      setCurrentSetIndex((index) => index + 1);
      return;
    }

    if (currentExerciseIndex < workout.exercises.length - 1) {
      setCurrentExerciseIndex((index) => index + 1);
      setCurrentSetIndex(0);
      return;
    }

    // All sets complete - finish the workout
    void handleFinishWorkout();
  };

  const handleFinishWorkout = async () => {
    if (!workout) {
      return;
    }

    setFinishing(true);
    try {
      await completeWorkout(workout.id);
      navigate(`/workout/summary/${workout.id}`);
    } catch (finishError) {
      setError(finishError instanceof Error ? finishError.message : "Failed to complete workout.");
      setFinishing(false);
    }
  };

  if (loading) {
    return <LoadingState label="Loading workout..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadWorkout} />;
  }

  if (!workout || !currentExercise || !currentSet) {
    return <ErrorState message="This workout has no exercises to perform." />;
  }

  const bodyweight = isBodyweightExercise(currentExercise);

  return (
    <div className="page active-workout-page">
      <header className="active-workout-header">
        <div>
          <h1>{workout.name}</h1>
          <p className="page-subtitle">
            Exercise {currentExerciseIndex + 1} of {workout.exercises.length}
          </p>
        </div>
        <div className="active-workout-progress">
          <div className="active-workout-progress-label">
            <span>{completedSets}/{totalSets} sets</span>
            <span>{progressPercent}%</span>
          </div>
          <div className="active-workout-progress-track" aria-hidden="true">
            <div
              className="active-workout-progress-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </header>

      {showRestTimer ? (
        <Card className="active-workout-rest-card">
          <RestTimer onComplete={handleRestComplete} onSkip={handleRestSkip} />
        </Card>
      ) : (
        <>
          <section className="active-exercise-card">
            <div className="active-exercise-visual" aria-hidden="true">
              {currentExercise.exercise.imageUrl ? (
                <img src={currentExercise.exercise.imageUrl} alt={currentExercise.exercise.name} />
              ) : (
                currentExercise.exercise.name.slice(0, 2).toUpperCase()
              )}
            </div>
            <div className="active-exercise-info">
              <div className="exercise-meta-row">
                <span className="pill pill-accent">
                  {currentExercise.exercise.primaryMuscleGroup.name}
                </span>
                <span className="pill">{currentExercise.exercise.equipment}</span>
              </div>
              <h2>{currentExercise.exercise.name}</h2>
              <p>{currentExercise.exercise.description}</p>
              {currentExercise.notes ? (
                <p className="active-exercise-notes">Note: {currentExercise.notes}</p>
              ) : null}
            </div>
          </section>

          <Card>
            <div className="active-set-header">
              <h3>Set {currentSet.setNumber} of {currentExercise.sets.length}</h3>
              <span className="pill">{formatWeight(currentSet)}</span>
            </div>

            <div className="active-set-inputs">
              <div className="field">
                <label htmlFor="active-reps">Reps</label>
                <input
                  id="active-reps"
                  type="number"
                  min={1}
                  max={100}
                  value={currentSet.reps}
                  onChange={(event) => handleRepsChange(event.target.value)}
                  inputMode="numeric"
                />
              </div>
              {!bodyweight && (
                <div className="field">
                  <label htmlFor="active-weight">Weight ({currentSet.weightUnit ?? "KG"})</label>
                  <input
                    id="active-weight"
                    type="number"
                    min={0}
                    step="0.5"
                    value={currentSet.weight ?? ""}
                    onChange={(event) => handleWeightChange(event.target.value)}
                    placeholder="Bodyweight"
                    inputMode="decimal"
                  />
                </div>
              )}
            </div>

            <div className="active-set-actions">
              <Button onClick={handleSetComplete} disabled={saving}>
                {saving ? "Saving..." : "Complete Set"}
              </Button>
              <Button variant="secondary" onClick={handleFinishWorkout} disabled={finishing}>
                {finishing ? "Finishing..." : "Finish Workout"}
              </Button>
            </div>
          </Card>

          <Card>
            <div className="active-set-table-header">
              <h3>All sets</h3>
            </div>
            <div className="active-set-table">
              {currentExercise.sets.map((set) => (
                <div
                  key={set.id}
                  className={`active-set-row${set.completed ? " completed" : ""}${
                    set.id === currentSet.id ? " current" : ""
                  }`}
                >
                  <span className="active-set-number">Set {set.setNumber}</span>
                  <span>{set.reps} reps</span>
                  <span>{formatWeight(set)}</span>
                  <span className="active-set-status" aria-label={set.completed ? "Completed" : "Pending"}>
                    {set.completed ? "✓" : "•"}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}