import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { Dashboard } from "./pages/Dashboard";
import { ExerciseDetailPage, ExerciseLibraryPage } from "./pages/Exercises";
import { Login } from "./pages/Login";
import { Signup } from "./pages/Signup";
import { Profile } from "./pages/Profile";
import { SleepPage, ProgressPage } from "./pages/PlaceholderPages";
import { Nutrition } from "./pages/Nutrition";
import { WorkoutDashboard } from "./pages/workout/WorkoutDashboard";
import { WorkoutBuilder } from "./pages/workout/WorkoutBuilder";
import { ActiveWorkout } from "./pages/workout/ActiveWorkout";
import { WorkoutSummary } from "./pages/workout/WorkoutSummary";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LoadingState } from "./components/ui/States";

function ProtectedApp() {
  const { state } = useAuth();

  if (state.status === "loading") {
    return <LoadingState label="Checking your session..." />;
  }

  if (state.status === "unauthenticated") {
    return <Navigate to="/login" replace />;
  }

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/exercises" element={<ExerciseLibraryPage />} />
        <Route path="/exercises/:id" element={<ExerciseDetailPage />} />
        <Route path="/workout" element={<WorkoutDashboard />} />
        <Route path="/workout/builder" element={<WorkoutBuilder />} />
        <Route path="/workout/active/:id" element={<ActiveWorkout />} />
        <Route path="/workout/summary/:id" element={<WorkoutSummary />} />
        <Route path="/nutrition" element={<Nutrition />} />
        <Route path="/sleep" element={<SleepPage />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/profile" element={<Profile />} />
      </Route>
    </Routes>
  );
}

function PublicApp() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

function AppRoutes() {
  const { state } = useAuth();

  if (state.status === "loading") {
    return <LoadingState label="Checking your session..." />;
  }

  if (state.status === "authenticated") {
    return <ProtectedApp />;
  }

  return <PublicApp />;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;