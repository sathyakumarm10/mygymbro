import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getWorkoutById, type Workout } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { ErrorState, LoadingState } from "../../components/ui/States";

const formatDuration = (startedAt: string | null, completedAt: string | null): string => {
  if (!startedAt || !completedAt) {
    return "—";
  }

  const start = new Date(startedAt).getTime();
  const end = new Date(completedAt).getTime();
  const minutes = Math.max(1, Math.round((end - start) / 60000));

  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
};

const formatVolume = (volume: number): string => {
  if (volume >= 1000) {
    return `${(volume / 1000).toFixed(1)}k`;
  }
  return String(Math.round(volume));
};

const getMotivationalMessage = (): string => {
  const messages = [
    "Great work! Every rep counts toward your goals.",
    "You showed up and put in the work. That's what matters.",
    "Consistency beats intensity. Keep showing up!",
    "Strong effort! Your future self will thank you.",
    "Another session in the books. Keep building!",
  ];
  return messages[Math.floor(Math.random() * messages.length)];
};

export function WorkoutSummary() {
  const { id } = useParams();
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      return;
    }

    const loadWorkout = async () => {
      try {
        setLoading(true);
        setError(null);
        const result = await getWorkoutById(id);
        setWorkout(result);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Unable to load workout summary.");
      } finally {
        setLoading(false);
      }
    };

    void loadWorkout();
  }, [id]);

  const stats = useMemo(() => {
    if (!workout) {
      return null;
    }

    const totalSets = workout.exercises.reduce(
      (sum, exercise) => sum + exercise.sets.length,
      0
    );

    const completedSets = workout.exercises.reduce(
      (sum, exercise) => sum + exercise.sets.filter((set) => set.completed).length,
      0
    );

    const totalReps = workout.exercises.reduce(
      (sum, exercise) =>
        sum +
        exercise.sets
          .filter((set) => set.completed)
          .reduce((setSum, set) => setSum + set.reps, 0),
      0
    );

    const totalVolume = workout.exercises.reduce((sum, exercise) => {
      let exerciseVolume = 0;
      for (const set of exercise.sets) {
        if (set.completed && set.weight !== null && set.weight !== undefined) {
          exerciseVolume += set.weight * set.reps;
        }
      }
      return sum + exerciseVolume;
    }, 0);

    return {
      totalSets,
      completedSets,
      totalReps,
      totalVolume,
      exerciseCount: workout.exercises.length,
    };
  }, [workout]);

  if (loading) {
    return <LoadingState label="Loading workout summary..." />;
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  if (!workout || !stats) {
    return <ErrorState message="Workout not found." />;
  }

  const motivationalMessage = getMotivationalMessage();

  return (
    <div className="page">
      <header className="page-header workout-summary-header">
        <div className="workout-summary-badge" aria-hidden="true">
          ✓
        </div>
        <h1>Workout Complete!</h1>
        <p className="page-subtitle">{workout.name}</p>
      </header>

      <Card className="workout-summary-card">
        <CardHeader title="Session summary" subtitle="Here's how your workout went" />
        <div className="workout-summary-grid">
          <div className="workout-summary-stat">
            <span className="metric-label">Duration</span>
            <strong>{formatDuration(workout.startedAt, workout.completedAt)}</strong>
          </div>
          <div className="workout-summary-stat">
            <span className="metric-label">Exercises</span>
            <strong>{stats.exerciseCount}</strong>
          </div>
          <div className="workout-summary-stat">
            <span className="metric-label">Sets completed</span>
            <strong>{stats.completedSets}/{stats.totalSets}</strong>
          </div>
          <div className="workout-summary-stat">
            <span className="metric-label">Total reps</span>
            <strong>{stats.totalReps}</strong>
          </div>
          <div className="workout-summary-stat">
            <span className="metric-label">Training volume</span>
            <strong>{stats.totalVolume > 0 ? `${formatVolume(stats.totalVolume)} kg` : "—"}</strong>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Well done" subtitle="Keep the momentum going" />
        <p className="workout-summary-message">{motivationalMessage}</p>
        <div className="workout-summary-actions">
          <Link to="/workout">
            <Button>Back to Workouts</Button>
          </Link>
          <Link to="/workout/builder">
            <Button variant="secondary">Create Another</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}