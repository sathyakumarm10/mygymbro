import { Card, CardHeader } from "../components/ui/Card";
import { EmptyState } from "../components/ui/States";

type PlaceholderPageProps = {
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
};

function PlaceholderPage({
  title,
  description,
  emptyTitle,
  emptyDescription,
}: PlaceholderPageProps) {
  return (
    <div className="page">
      <header className="page-header">
        <h1>{title}</h1>
        <p className="page-subtitle">{description}</p>
      </header>
      <Card>
        <CardHeader title={title} subtitle={description} />
        <EmptyState title={emptyTitle} description={emptyDescription} />
      </Card>
    </div>
  );
}

export function WorkoutPage() {
  return (
    <PlaceholderPage
      title="Workout"
      description="Your training sessions will live here."
      emptyTitle="No workouts yet"
      emptyDescription="The workout engine is coming soon. For now, set up your profile to get started."
    />
  );
}

export function NutritionPage() {
  return (
    <PlaceholderPage
      title="Nutrition"
      description="Track your food and nutrition goals."
      emptyTitle="No meals logged"
      emptyDescription="Food tracking is coming soon. Your nutrition dashboard will appear here."
    />
  );
}

export function SleepPage() {
  return (
    <PlaceholderPage
      title="Sleep"
      description="Monitor your recovery through sleep."
      emptyTitle="No sleep logged"
      emptyDescription="Sleep tracking is coming soon. Your sleep dashboard will appear here."
    />
  );
}

export function ProgressPage() {
  return (
    <PlaceholderPage
      title="Progress"
      description="See your improvements over time."
      emptyTitle="No progress data yet"
      emptyDescription="Once you log workouts, weight and sleep, your progress charts will appear here."
    />
  );
}