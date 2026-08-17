import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getProfile, type UserProfile } from "../api/client";
import { DailyQuote } from "../components/DailyQuote";
import { Card, CardHeader } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { LoadingState, EmptyState, ErrorState } from "../components/ui/States";

type ProfileState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "empty" }
  | { status: "loaded"; profile: UserProfile };

export function Dashboard() {
  const [profileState, setProfileState] = useState<ProfileState>({ status: "loading" });

  const loadProfile = async () => {
    setProfileState({ status: "loading" });
    try {
      const profile = await getProfile();
      setProfileState({ status: "loaded", profile });
    } catch (err) {
      if (err instanceof Error && err.message.includes("404")) {
        setProfileState({ status: "empty" });
      } else {
        setProfileState({
          status: "error",
          message: err instanceof Error ? err.message : "Unable to load your profile.",
        });
      }
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProfile();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const greetingName =
    profileState.status === "loaded" ? profileState.profile.name.split(" ")[0] : "Athlete";

  return (
    <div className="page">
      <header className="page-header">
        <h1>Welcome back, {greetingName}</h1>
        <DailyQuote />
      </header>

      {profileState.status === "loading" ? (
        <LoadingState label="Loading your dashboard..." />
      ) : profileState.status === "error" ? (
        <ErrorState message={profileState.message} onRetry={loadProfile} />
      ) : (
        <div className="dashboard-grid">
          <Card>
            <CardHeader title="Today's Training" subtitle="Your workout plan for today" />
            <EmptyState
              title="No workout yet"
              description="Start your first workout to build your training history."
              action={
                <Link to="/workout">
                  <Button>Start Workout</Button>
                </Link>
              }
            />
          </Card>

          <Card>
            <CardHeader title="Body Weight" subtitle="Track your weight over time" />
            {profileState.status === "loaded" ? (
              <div className="metric">
                <span className="metric-value">{profileState.profile.weightKg}</span>
                <span className="metric-unit">kg</span>
              </div>
            ) : (
              <EmptyState
                title="No weight logged"
                description="Log your first weight to start tracking progress."
                action={
                  <Link to="/profile">
                    <Button variant="secondary">Log Weight</Button>
                  </Link>
                }
              />
            )}
          </Card>

          <Card>
            <CardHeader title="Sleep" subtitle="Your latest sleep record" />
            <EmptyState
              title="No sleep logged"
              description="Log your sleep to see recovery trends."
              action={
                <Link to="/sleep">
                  <Button variant="secondary">Log Sleep</Button>
                </Link>
              }
            />
          </Card>

          <Card>
            <CardHeader title="Weekly Streak" subtitle="Consistency builds results" />
            <EmptyState
              title="No training days yet"
              description="Complete a workout to start your streak."
            />
          </Card>

          <Card className="dashboard-wide">
            <CardHeader title="Progress Overview" subtitle="Your journey at a glance" />
            <EmptyState
              title="Nothing to show yet"
              description="Once you log workouts, weight and sleep, your progress will appear here."
            />
          </Card>

          <Card className="dashboard-wide">
            <CardHeader title="Quick Actions" />
            <div className="quick-actions">
              <Link to="/workout">
                <Button>Start Workout</Button>
              </Link>
              <Link to="/nutrition">
                <Button variant="secondary">Log Food</Button>
              </Link>
              <Link to="/profile">
                <Button variant="secondary">Log Weight</Button>
              </Link>
              <Link to="/sleep">
                <Button variant="secondary">Log Sleep</Button>
              </Link>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}