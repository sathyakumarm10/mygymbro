import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getExerciseById, getExercises, getMuscleGroups, type ExerciseDetail, type ExerciseSummary, type MuscleGroup } from "../api/client";
import { EmptyState, ErrorState, LoadingState } from "../components/ui/States";

const formatDifficulty = (value: string) => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

const formatExerciseType = (value: string) =>
  value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");

const formatEquipment = (value: string) => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

export function ExerciseLibraryPage() {
  const [muscleGroups, setMuscleGroups] = useState<MuscleGroup[]>([]);
  const [exercises, setExercises] = useState<ExerciseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    muscle: "",
    type: "",
    difficulty: "",
    equipment: "",
    search: "",
  });

  const loadLibrary = async () => {
    setLoading(true);
    setError(null);

    try {
      const [muscles, exerciseList] = await Promise.all([
        getMuscleGroups(),
        getExercises(filters),
      ]);

      setMuscleGroups(muscles);
      setExercises(exerciseList);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load exercise library.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadLibrary();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [filters.muscle, filters.type, filters.difficulty, filters.equipment, filters.search]);

  const filteredExerciseCount = exercises.length;

  const visibleExercises = useMemo(() => {
    const term = filters.search.trim().toLowerCase();
    if (!term) {
      return exercises;
    }

    return exercises.filter((exercise) => {
      const haystack = [
        exercise.name,
        exercise.description,
        exercise.primaryMuscleGroup.name,
        exercise.equipment,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(term);
    });
  }, [exercises, filters.search]);

  const handleFilterChange = (key: keyof typeof filters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const clearFilters = () => {
    setFilters({
      muscle: "",
      type: "",
      difficulty: "",
      equipment: "",
      search: "",
    });
  };

  if (loading) {
    return <LoadingState label="Loading exercise library..." />;
  }

  if (error) {
    return <ErrorState title="Exercise library unavailable" message={error} onRetry={loadLibrary} />;
  }

  return (
    <div className="page exercise-library-page">
      <header className="page-header">
        <h1>Exercise library</h1>
        <p className="page-subtitle">Build strength, mobility and calisthenics work around your goals.</p>
      </header>

      <section className="card">
        <div className="exercise-toolbar">
          <div className="field field-search">
            <label htmlFor="exercise-search">Search exercises</label>
            <input
              id="exercise-search"
              type="search"
              placeholder="Search by name or movement..."
              value={filters.search}
              onChange={(event) => handleFilterChange("search", event.target.value)}
            />
          </div>

          <div className="exercise-filters">
            <div className="field">
              <label htmlFor="muscle-filter">Muscle</label>
              <select id="muscle-filter" value={filters.muscle} onChange={(event) => handleFilterChange("muscle", event.target.value)}>
                <option value="">All muscles</option>
                {muscleGroups.map((group) => (
                  <option key={group.id} value={group.name}>
                    {group.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="type-filter">Type</label>
              <select id="type-filter" value={filters.type} onChange={(event) => handleFilterChange("type", event.target.value)}>
                <option value="">All types</option>
                <option value="STRENGTH">Strength</option>
                <option value="BODYWEIGHT">Bodyweight</option>
                <option value="CALISTHENICS">Calisthenics</option>
                <option value="CARDIO">Cardio</option>
                <option value="MOBILITY">Mobility</option>
                <option value="STRETCHING">Stretching</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="difficulty-filter">Difficulty</label>
              <select id="difficulty-filter" value={filters.difficulty} onChange={(event) => handleFilterChange("difficulty", event.target.value)}>
                <option value="">All levels</option>
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="equipment-filter">Equipment</label>
              <select id="equipment-filter" value={filters.equipment} onChange={(event) => handleFilterChange("equipment", event.target.value)}>
                <option value="">Any</option>
                <option value="Barbell">Barbell</option>
                <option value="Dumbbell">Dumbbell</option>
                <option value="Cable">Cable</option>
                <option value="Machine">Machine</option>
                <option value="Bodyweight">Bodyweight</option>
              </select>
            </div>
          </div>

          <div className="exercise-toolbar-actions">
            <button type="button" className="btn btn-secondary" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div className="card-title">Library overview</div>
          <div className="card-subtitle">{filteredExerciseCount} exercises ready to explore</div>
        </div>

        {visibleExercises.length === 0 ? (
          <EmptyState
            title="No exercises match your filters"
            description="Try adjusting the muscle group, difficulty, or equipment filters."
            action={<button type="button" className="btn btn-primary" onClick={clearFilters}>Reset search</button>}
          />
        ) : (
          <div className="exercise-grid">
            {visibleExercises.map((exercise) => (
              <article key={exercise.id} className="exercise-card">
                <div className="exercise-image" aria-hidden="true">
                  {exercise.imageUrl ? <img src={exercise.imageUrl} alt={exercise.name} /> : exercise.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="exercise-card-body">
                  <div className="exercise-meta-row">
                    <span className="pill pill-accent">{exercise.primaryMuscleGroup.name}</span>
                    <span className="pill">{formatDifficulty(exercise.difficulty)}</span>
                  </div>
                  <h3>{exercise.name}</h3>
                  <p>{exercise.description}</p>
                  <div className="exercise-meta-list">
                    <span>{formatExerciseType(exercise.exerciseType)}</span>
                    <span>{formatEquipment(exercise.equipment)}</span>
                  </div>
                  <Link to={`/exercises/${exercise.id}`} className="btn btn-primary exercise-detail-button">
                    View details
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function ExerciseDetailPage() {
  const { id } = useParams();
  const [exercise, setExercise] = useState<ExerciseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!id) {
        setError("Missing exercise id.");
        setLoading(false);
        return;
      }

      const loadExercise = async () => {
        try {
          setLoading(true);
          setError(null);
          const result = await getExerciseById(id);
          setExercise(result);
        } catch (loadError) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load exercise details.");
        } finally {
          setLoading(false);
        }
      };

      void loadExercise();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [id]);

  if (loading) {
    return <LoadingState label="Loading exercise details..." />;
  }

  if (error) {
    return <ErrorState title="Exercise not available" message={error} />;
  }

  if (!exercise) {
    return <EmptyState title="Exercise not found" description="This exercise may have been removed or never existed." action={<Link to="/exercises" className="btn btn-primary">Back to library</Link>} />;
  }

  const secondaryMuscles = exercise.secondaryMuscles.map((entry) => entry.muscleGroup.name);

  return (
    <div className="page exercise-detail-page">
      <Link to="/exercises" className="btn btn-secondary detail-back-link">← Back to library</Link>

      <section className="exercise-detail-hero card">
        <div className="exercise-detail-visual" aria-hidden="true">
          {exercise.imageUrl ? <img src={exercise.imageUrl} alt={exercise.name} /> : exercise.name.slice(0, 2).toUpperCase()}
        </div>
        <div className="exercise-detail-header">
          <div className="exercise-meta-row">
            <span className="pill pill-accent">{exercise.primaryMuscleGroup.name}</span>
            <span className="pill">{formatDifficulty(exercise.difficulty)}</span>
          </div>
          <h1>{exercise.name}</h1>
          <p className="exercise-summary">{exercise.description}</p>
          <div className="exercise-pill-list">
            <span>{formatExerciseType(exercise.exerciseType)}</span>
            <span>{exercise.equipment}</span>
          </div>
        </div>
      </section>

      <section className="exercise-detail-grid">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Movement cues</div>
            <div className="card-subtitle">How to perform this exercise well</div>
          </div>
          <ul className="detail-list">
            {exercise.instructions.split("\n").filter(Boolean).map((step, index) => (
              <li key={`${exercise.id}-step-${index}`}>{step}</li>
            ))}
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Muscle focus</div>
            <div className="card-subtitle">Primary and supporting work</div>
          </div>
          <div className="detail-key-metrics">
            <div>
              <span className="metric-label">Primary</span>
              <strong>{exercise.primaryMuscleGroup.name}</strong>
            </div>
            <div>
              <span className="metric-label">Secondary</span>
              <strong>{secondaryMuscles.length > 0 ? secondaryMuscles.join(", ") : "None listed"}</strong>
            </div>
            <div>
              <span className="metric-label">Difficulty</span>
              <strong>{formatDifficulty(exercise.difficulty)}</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="exercise-detail-grid">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Common mistakes</div>
            <div className="card-subtitle">Avoid these movement errors</div>
          </div>
          <ul className="detail-list">
            {exercise.commonMistakes.split("\n").filter(Boolean).map((mistake, index) => (
              <li key={`${exercise.id}-mistake-${index}`}>{mistake}</li>
            ))}
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Safety tips</div>
            <div className="card-subtitle">Use this to stay consistent and safe</div>
          </div>
          <ul className="detail-list">
            {exercise.safetyTips.split("\n").filter(Boolean).map((tip, index) => (
              <li key={`${exercise.id}-tip-${index}`}>{tip}</li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
