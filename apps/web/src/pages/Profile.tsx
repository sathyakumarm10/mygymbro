import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getProfile,
  createProfile,
  updateProfile,
  type ProfileInput,
  type UserProfile,
} from "../api/client";
import { Button } from "../components/ui/Button";
import { Card, CardHeader } from "../components/ui/Card";
import { LoadingState, ErrorState } from "../components/ui/States";

const GENDERS = ["male", "female", "other", "prefer_not_to_say"] as const;
const FITNESS_LEVELS = ["beginner", "intermediate", "advanced"] as const;
const TRAINING_GOALS = [
  "muscle_gain",
  "fat_loss",
  "strength",
  "general_fitness",
  "calisthenics",
  "endurance",
] as const;

type FormState = {
  name: string;
  age: string;
  heightCm: string;
  weightKg: string;
  gender: string;
  fitnessLevel: string;
  trainingGoal: string;
  trainingDaysPerWeek: string;
};

const EMPTY_FORM: FormState = {
  name: "",
  age: "",
  heightCm: "",
  weightKg: "",
  gender: "",
  fitnessLevel: "",
  trainingGoal: "",
  trainingDaysPerWeek: "",
};

const toFormState = (profile: UserProfile): FormState => ({
  name: profile.name,
  age: String(profile.age),
  heightCm: String(profile.heightCm),
  weightKg: String(profile.weightKg),
  gender: profile.gender ?? "",
  fitnessLevel: profile.fitnessLevel,
  trainingGoal: profile.trainingGoal,
  trainingDaysPerWeek: String(profile.trainingDaysPerWeek),
});

const toProfileInput = (form: FormState): ProfileInput => ({
  name: form.name.trim(),
  age: Number(form.age),
  heightCm: Number(form.heightCm),
  weightKg: Number(form.weightKg),
  gender: form.gender || null,
  fitnessLevel: form.fitnessLevel as ProfileInput["fitnessLevel"],
  trainingGoal: form.trainingGoal as ProfileInput["trainingGoal"],
  trainingDaysPerWeek: Number(form.trainingDaysPerWeek),
});

const validateStep = (step: number, form: FormState): string[] => {
  const errors: string[] = [];

  if (step === 1) {
    if (!form.name.trim()) errors.push("Please enter your name.");
    if (!form.age) errors.push("Please enter your age.");
    else {
      const age = Number(form.age);
      if (!Number.isFinite(age) || age < 13 || age > 120)
        errors.push("Age must be between 13 and 120.");
    }
  }

  if (step === 2) {
    if (!form.heightCm) errors.push("Please enter your height.");
    else {
      const height = Number(form.heightCm);
      if (!Number.isFinite(height) || height < 50 || height > 300)
        errors.push("Height must be between 50 and 300 cm.");
    }
    if (!form.weightKg) errors.push("Please enter your weight.");
    else {
      const weight = Number(form.weightKg);
      if (!Number.isFinite(weight) || weight < 20 || weight > 500)
        errors.push("Weight must be between 20 and 500 kg.");
    }
  }

  if (step === 3) {
    if (!form.fitnessLevel) errors.push("Please select your fitness level.");
    if (!form.trainingGoal) errors.push("Please select your training goal.");
    if (!form.trainingDaysPerWeek) errors.push("Please enter your training days.");
    else {
      const days = Number(form.trainingDaysPerWeek);
      if (!Number.isFinite(days) || days < 1 || days > 7)
        errors.push("Training days must be between 1 and 7.");
    }
  }

  return errors;
};

const STEP_META = [
  { step: 1, title: "About you", description: "Let's start with the basics." },
  { step: 2, title: "Your body", description: "These help us personalise your plan." },
  { step: 3, title: "Your goals", description: "Tell us what you're training for." },
];

export function Profile() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "saving" | "error">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const profile = await getProfile();
        setForm(toFormState(profile));
      } catch (err) {
        if (!(err instanceof Error && err.message.includes("404"))) {
          setLoadError(err instanceof Error ? err.message : "Unable to load your profile.");
        }
      } finally {
        setStatus("ready");
      }
    };
    load();
  }, []);

  const updateField = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors([]);
    setSuccessMessage(null);
  };

  const handleNext = () => {
    const stepErrors = validateStep(step, form);
    if (stepErrors.length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors([]);
    setStep((prev) => Math.min(prev + 1, 3));
  };

  const handleBack = () => {
    setErrors([]);
    setStep((prev) => Math.max(prev - 1, 1));
  };

  const handleSubmit = async () => {
    const stepErrors = validateStep(3, form);
    if (stepErrors.length > 0) {
      setErrors(stepErrors);
      return;
    }

    setStatus("saving");
    setErrors([]);
    setSuccessMessage(null);

    try {
      const input = toProfileInput(form);
      let profile: UserProfile;
      try {
        profile = await updateProfile(input);
      } catch (err) {
        if (err instanceof Error && err.message.includes("404")) {
          profile = await createProfile(input);
        } else {
          throw err;
        }
      }
      setSuccessMessage(`Profile saved. Welcome, ${profile.name}!`);
      setStatus("ready");
      navigate("/");
    } catch (err) {
      setStatus("error");
      setErrors([err instanceof Error ? err.message : "Failed to save your profile."]);
    }
  };

  if (status === "loading") {
    return <LoadingState label="Loading your profile..." />;
  }

  if (loadError) {
    return <ErrorState message={loadError} />;
  }

  const meta = STEP_META[step - 1];

  return (
    <div className="page">
      <header className="page-header">
        <h1>Your Profile</h1>
        <p className="page-subtitle">
          {status === "saving" ? "Saving your profile..." : "Set up your fitness profile."}
        </p>
      </header>

      <Card className="profile-card">
        <div className="step-indicator" aria-label={`Step ${step} of 3`}>
          <span className="step-label">Step {step} of 3</span>
          <div className="step-track" aria-hidden="true">
            {[1, 2, 3].map((s) => (
              <span key={s} className={`step-dot${s <= step ? " active" : ""}`} />
            ))}
          </div>
        </div>

        <CardHeader title={meta.title} subtitle={meta.description} />

        {step === 1 && (
          <div className="form-fields">
            <div className="field">
              <label htmlFor="name">Name</label>
              <input
                id="name"
                type="text"
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="Your name"
                autoComplete="name"
              />
              <p className="field-hint">We'll use this to greet you on your dashboard.</p>
            </div>
            <div className="field">
              <label htmlFor="age">Age</label>
              <input
                id="age"
                type="number"
                min={13}
                max={120}
                value={form.age}
                onChange={(e) => updateField("age", e.target.value)}
                placeholder="e.g. 28"
                inputMode="numeric"
              />
              <p className="field-hint">Helps us estimate your training needs.</p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="form-fields">
            <div className="field">
              <label htmlFor="heightCm">Height (cm)</label>
              <input
                id="heightCm"
                type="number"
                min={50}
                max={300}
                value={form.heightCm}
                onChange={(e) => updateField("heightCm", e.target.value)}
                placeholder="e.g. 175"
                inputMode="decimal"
              />
            </div>
            <div className="field">
              <label htmlFor="weightKg">Weight (kg)</label>
              <input
                id="weightKg"
                type="number"
                min={20}
                max={500}
                value={form.weightKg}
                onChange={(e) => updateField("weightKg", e.target.value)}
                placeholder="e.g. 72"
                inputMode="decimal"
              />
            </div>
            <div className="field">
              <label htmlFor="gender">Gender (optional)</label>
              <select
                id="gender"
                value={form.gender}
                onChange={(e) => updateField("gender", e.target.value)}
              >
                <option value="">Prefer not to say</option>
                {GENDERS.map((g) => (
                  <option key={g} value={g}>
                    {g.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="form-fields">
            <div className="field">
              <label htmlFor="fitnessLevel">Fitness level</label>
              <select
                id="fitnessLevel"
                value={form.fitnessLevel}
                onChange={(e) => updateField("fitnessLevel", e.target.value)}
              >
                <option value="">Select your level</option>
                {FITNESS_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level.charAt(0).toUpperCase() + level.slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="trainingGoal">Training goal</label>
              <select
                id="trainingGoal"
                value={form.trainingGoal}
                onChange={(e) => updateField("trainingGoal", e.target.value)}
              >
                <option value="">Select your goal</option>
                {TRAINING_GOALS.map((goal) => (
                  <option key={goal} value={goal}>
                    {goal.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="trainingDaysPerWeek">Training days per week</label>
              <input
                id="trainingDaysPerWeek"
                type="number"
                min={1}
                max={7}
                value={form.trainingDaysPerWeek}
                onChange={(e) => updateField("trainingDaysPerWeek", e.target.value)}
                placeholder="e.g. 4"
                inputMode="numeric"
              />
              <p className="field-hint">How many days can you realistically train?</p>
            </div>
          </div>
        )}

        {errors.length > 0 && (
          <div className="form-errors" role="alert">
            {errors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        )}

        {successMessage && (
          <div className="form-success" role="status">
            <p>{successMessage}</p>
          </div>
        )}

        <div className="form-actions">
          {step > 1 && (
            <Button variant="ghost" onClick={handleBack} disabled={status === "saving"}>
              Back
            </Button>
          )}
          {step < 3 ? (
            <Button onClick={handleNext}>Continue</Button>
          ) : (
            <Button onClick={handleSubmit} disabled={status === "saving"}>
              {status === "saving" ? "Saving..." : "Save Profile"}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}