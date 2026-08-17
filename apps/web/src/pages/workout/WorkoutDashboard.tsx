import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getWorkouts, type WorkoutSummary } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";

const formatDate = (value: string | null): string => {
  if (!value) {
    return "Not started";
  }
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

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

export function WorkoutDashboard() {
  const navigate = useNavigate();
  const [workouts, setWorkouts] = useState<WorkoutSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWorkouts = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getWorkouts();
      setWorkouts(result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load workouts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadWorkouts();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const completedWorkouts = workouts.filter((workout) => workout.completedAt);
  const recentWorkouts = workouts.slice(0, 5);

  return (
    <div className="page">
      <header className="page-header">
        <h1>Workout</h1>
        <p className="page-subtitle">Build, start and track your training sessions.</p>
      </header>

      <div className="workout-actions">
        <Link to="/workout/builder">
          <Button>Create Workout</Button>
        </Link>
        {workouts.length > 0 && (
          <Link to={`/workout/active/${workouts[0].id}`}>
            <Button variant="secondary">Start Workout</Button>
          </Link>
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading your workouts..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadWorkouts} />
      ) : workouts.length === 0 ? (
        <Card>
          <CardHeader title="No workouts yet" subtitle="Your training history will appear here" />
          <EmptyState
            title="Ready to train?"
            description="Create your first workout by adding exercises from the library."
            action={
              <Link to="/workout/builder">
                <Button>Create Workout</Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="workout-dashboard-grid">
          <Card className="workout-dashboard-wide">
            <CardHeader
              title="Recent Workouts"
              subtitle={`${completedWorkouts.length} completed · ${workouts.length} total`}
            />
            <div className="workout-list">
              {recentWorkouts.map((workout) => (
                <article key={workout.id} className="workout-list-item">
                  <div className="workout-list-main">
                    <h3>{workout.name}</h3>
                    <p className="workout-list-meta">
                      {formatDate(workout.createdAt)}
                      {workout.completedAt ? ` · ${formatDuration(workout.startedAt, workout.completedAt)}` : ""}
                    </p>
                  </div>
                  <div className="workout-list-stats">
                    <span className="pill">{workout.exerciseCount} exercises</span>
                    <span className="pill">
                      {workout.completedSets}/{workout.totalSets} sets
                    </span>
                    {workout.completedAt ? (
                      <span className="pill pill-accent">Completed</span>
                    ) : (
                      <span className="pill">In progress</span>
                    )}
                  </div>
                  <div className="workout-list-actions">
                    <Button
                      variant="secondary"
                      onClick={() => navigate(`/workout/active/${workout.id}`)}
                    >
                      {workout.completedAt ? "View" : "Continue"}
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Quick Start" subtitle="Jump straight into training" />
            <div className="quick-actions">
              <Link to="/workout/builder">
                <Button>Create Workout</Button>
              </Link>
              {workouts.length > 0 && (
                <Link to={`/workout/active/${workouts[0].id}`}>
                  <Button variant="secondary">Start Workout</Button>
                </Link>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}