import { useCallback, useEffect, useState } from "react";
import {
  getDailyNutritionSummary,
  getFoodItems,
  getFoodLogs,
  getNutritionProfile,
  getWeeklyNutritionSummary,
  createFoodLog,
  updateFoodLog,
  deleteFoodLog,
  updateNutritionProfile,
  type DailyNutritionSummary,
  type FoodItem,
  type FoodLog,
  type MealType,
  type NutritionFitnessGoal,
  type ActivityLevel,
  type WeeklyNutritionSummary,
} from "../api/client";
import { Button } from "../components/ui/Button";
import { Card, CardHeader } from "../components/ui/Card";
import { LoadingState, ErrorState } from "../components/ui/States";

const MEAL_TYPES: { type: MealType; label: string; icon: string }[] = [
  { type: "BREAKFAST", label: "Breakfast", icon: "☕" },
  { type: "LUNCH", label: "Lunch", icon: "🍱" },
  { type: "DINNER", label: "Dinner", icon: "🍽️" },
  { type: "SNACK", label: "Snacks", icon: "🍎" },
];

const FITNESS_GOAL_LABELS: Record<NutritionFitnessGoal, string> = {
  LOSE_WEIGHT: "Weight / Fat Loss",
  MAINTAIN_WEIGHT: "Maintenance / Fitness",
  GAIN_MUSCLE: "Muscle Gain / Bulking",
};

const ACTIVITY_LEVEL_LABELS: Record<ActivityLevel, string> = {
  SEDENTARY: "Sedentary (desk job)",
  LIGHTLY_ACTIVE: "Lightly Active (1-3 days/wk)",
  MODERATELY_ACTIVE: "Moderately Active (3-5 days/wk)",
  VERY_ACTIVE: "Very Active (6 days/wk)",
  EXTRA_ACTIVE: "Extra Active (Athletic/Hard labor)",
};

const formatDate = (date: Date): string => date.toISOString().slice(0, 10);

export function Nutrition() {
  const [selectedDate, setSelectedDate] = useState<string>(() => formatDate(new Date()));
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Data state
  const [dailySummary, setDailySummary] = useState<DailyNutritionSummary | null>(null);
  const [weeklySummary, setWeeklySummary] = useState<WeeklyNutritionSummary | null>(null);
  const [foodLogs, setFoodLogs] = useState<FoodLog[]>([]);

  // Modals & form state
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isEditingLog, setIsEditingLog] = useState<FoodLog | null>(null);

  // Log food form state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FoodItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [selectedMealType, setSelectedMealType] = useState<MealType>("LUNCH");
  const [servings, setServings] = useState<string>("1");
  const [notes, setNotes] = useState<string>("");
  const [submittingLog, setSubmittingLog] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);

  // Settings form state
  const [currentGoal, setCurrentGoal] = useState<NutritionFitnessGoal>("MAINTAIN_WEIGHT");
  const [currentActivity, setCurrentActivity] = useState<ActivityLevel>("MODERATELY_ACTIVE");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  // Load daily & weekly data
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryRes, logsRes, weeklyRes, profileRes] = await Promise.all([
        getDailyNutritionSummary(selectedDate),
        getFoodLogs(selectedDate),
        getWeeklyNutritionSummary(selectedDate),
        getNutritionProfile().catch(() => null),
      ]);

      setDailySummary(summaryRes);
      setFoodLogs(logsRes);
      setWeeklySummary(weeklyRes);

      if (profileRes?.nutritionProfile) {
        setCurrentGoal(profileRes.nutritionProfile.fitnessGoal);
        setCurrentActivity(profileRes.nutritionProfile.activityLevel);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load nutrition data.");
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  // Search foods when query changes
  useEffect(() => {
    if (!isLogModalOpen) return;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const results = await getFoodItems(searchQuery.trim());
        setSearchResults(results);
      } catch (err) {
        console.error("Food search error:", err);
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery, isLogModalOpen]);

  const handlePrevDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 1);
    setSelectedDate(formatDate(d));
  };

  const handleNextDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 1);
    setSelectedDate(formatDate(d));
  };

  const handleToday = () => {
    setSelectedDate(formatDate(new Date()));
  };

  const openAddModal = (mealType: MealType = "LUNCH") => {
    setIsEditingLog(null);
    setSelectedFood(null);
    setSelectedMealType(mealType);
    setServings("1");
    setNotes("");
    setSearchQuery("");
    setLogError(null);
    setIsLogModalOpen(true);
  };

  const openEditModal = (log: FoodLog) => {
    setIsEditingLog(log);
    setSelectedFood(log.foodItem);
    setSelectedMealType(log.mealType);
    setServings(String(log.servings));
    setNotes(log.notes || "");
    setLogError(null);
    setIsLogModalOpen(true);
  };

  const handleSaveFoodLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFood && !isEditingLog) {
      setLogError("Please select a food item.");
      return;
    }
    const numServings = Number(servings);
    if (!numServings || numServings <= 0) {
      setLogError("Please enter a valid serving quantity greater than 0.");
      return;
    }

    setSubmittingLog(true);
    setLogError(null);

    try {
      if (isEditingLog) {
        await updateFoodLog(isEditingLog.id, {
          mealType: selectedMealType,
          servings: numServings,
          notes: notes.trim() || undefined,
        });
      } else if (selectedFood) {
        await createFoodLog({
          foodItemId: selectedFood.id,
          mealType: selectedMealType,
          servings: numServings,
          date: selectedDate,
          notes: notes.trim() || undefined,
        });
      }

      setIsLogModalOpen(false);
      await loadData();
    } catch (err) {
      setLogError(err instanceof Error ? err.message : "Failed to save food log.");
    } finally {
      setSubmittingLog(false);
    }
  };

  const handleDeleteFoodLog = async (logId: string) => {
    if (!window.confirm("Remove this food log entry?")) return;
    try {
      await deleteFoodLog(logId);
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete log.");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsError(null);
    try {
      await updateNutritionProfile({
        fitnessGoal: currentGoal,
        activityLevel: currentActivity,
      });
      setIsSettingsModalOpen(false);
      await loadData();
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : "Failed to update target settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  if (loading && !dailySummary) {
    return <LoadingState label="Loading your nutrition plan & logs..." />;
  }

  if (error && !dailySummary) {
    return <ErrorState message={error} onRetry={loadData} />;
  }

  const totals = dailySummary?.totals ?? { calories: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0 };
  const target = dailySummary?.target ?? { dailyCalories: 2000, proteinGrams: 150, carbsGrams: 200, fatGrams: 65 };
  const remaining = dailySummary?.remaining ?? {
    calories: target.dailyCalories - totals.calories,
    proteinGrams: target.proteinGrams - totals.proteinGrams,
    carbsGrams: target.carbsGrams - totals.carbsGrams,
    fatGrams: target.fatGrams - totals.fatGrams,
  };

  const caloriesPercent = Math.min(100, Math.round((totals.calories / Math.max(1, target.dailyCalories)) * 100));
  const proteinPercent = Math.min(100, Math.round((totals.proteinGrams / Math.max(1, target.proteinGrams)) * 100));
  const carbsPercent = Math.min(100, Math.round((totals.carbsGrams / Math.max(1, target.carbsGrams)) * 100));
  const fatPercent = Math.min(100, Math.round((totals.fatGrams / Math.max(1, target.fatGrams)) * 100));

  const isToday = selectedDate === formatDate(new Date());

  // Calculate live preview in modal
  const servingNum = Number(servings) || 0;
  const activeFood = selectedFood || isEditingLog?.foodItem;
  const previewCalories = activeFood ? Math.round(activeFood.calories * servingNum) : 0;
  const previewProtein = activeFood ? Number((activeFood.proteinGrams * servingNum).toFixed(1)) : 0;
  const previewCarbs = activeFood ? Number((activeFood.carbsGrams * servingNum).toFixed(1)) : 0;
  const previewFat = activeFood ? Number((activeFood.fatGrams * servingNum).toFixed(1)) : 0;

  return (
    <div className="page nutrition-page">
      {/* Header & Date Controls */}
      <header className="page-header nutrition-header">
        <div>
          <h1>Nutrition Tracker</h1>
          <p className="page-subtitle">Track your macros and stay aligned with your fitness goals.</p>
        </div>

        <div className="nutrition-header-actions">
          <div className="date-nav">
            <button type="button" className="btn btn-secondary date-nav-btn" onClick={handlePrevDay}>
              &larr; Prev
            </button>
            <span className="current-date-badge">
              {isToday ? "Today, " : ""}
              {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
            <button type="button" className="btn btn-secondary date-nav-btn" onClick={handleNextDay}>
              Next &rarr;
            </button>
            {!isToday && (
              <button type="button" className="btn btn-ghost date-today-btn" onClick={handleToday}>
                Today
              </button>
            )}
          </div>
          <Button variant="secondary" onClick={() => setIsSettingsModalOpen(true)}>
            ⚙️ Target Settings
          </Button>
          <Button onClick={() => openAddModal("LUNCH")}>+ Log Food</Button>
        </div>
      </header>

      {/* Macro Overview Cards */}
      <div className="nutrition-overview-grid">
        <Card className="calorie-card">
          <CardHeader title="Daily Energy" subtitle={`${totals.calories} / ${target.dailyCalories} kcal consumed`} />
          <div className="calorie-display-wrap">
            <div className="calorie-metric-hero">
              <span className="calorie-number">{Math.max(0, remaining.calories)}</span>
              <span className="calorie-label">{remaining.calories >= 0 ? "kcal remaining" : "kcal over budget"}</span>
            </div>
            <div className="progress-bar-track">
              <div
                className={`progress-bar-fill ${remaining.calories < 0 ? "progress-bar-over" : ""}`}
                style={{ width: `${caloriesPercent}%` }}
              />
            </div>
          </div>
        </Card>

        <Card className="macro-card">
          <CardHeader title="Macronutrients" subtitle="Target breakdown & progress" />
          <div className="macros-breakdown-grid">
            <div className="macro-chip protein-chip">
              <div className="macro-chip-header">
                <span className="macro-title">Protein</span>
                <span className="macro-value">
                  {totals.proteinGrams} / {target.proteinGrams}g
                </span>
              </div>
              <div className="macro-progress-track">
                <div className="macro-progress-fill protein-fill" style={{ width: `${proteinPercent}%` }} />
              </div>
              <span className="macro-rem">{remaining.proteinGrams > 0 ? `${remaining.proteinGrams}g left` : "Goal met!"}</span>
            </div>

            <div className="macro-chip carbs-chip">
              <div className="macro-chip-header">
                <span className="macro-title">Carbs</span>
                <span className="macro-value">
                  {totals.carbsGrams} / {target.carbsGrams}g
                </span>
              </div>
              <div className="macro-progress-track">
                <div className="macro-progress-fill carbs-fill" style={{ width: `${carbsPercent}%` }} />
              </div>
              <span className="macro-rem">{remaining.carbsGrams > 0 ? `${remaining.carbsGrams}g left` : "Goal met!"}</span>
            </div>

            <div className="macro-chip fat-chip">
              <div className="macro-chip-header">
                <span className="macro-title">Fats</span>
                <span className="macro-value">
                  {totals.fatGrams} / {target.fatGrams}g
                </span>
              </div>
              <div className="macro-progress-track">
                <div className="macro-progress-fill fat-fill" style={{ width: `${fatPercent}%` }} />
              </div>
              <span className="macro-rem">{remaining.fatGrams > 0 ? `${remaining.fatGrams}g left` : "Goal met!"}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Meals Breakdown Sections */}
      <div className="meals-container">
        {MEAL_TYPES.map(({ type, label, icon }) => {
          const logsForMeal = foodLogs.filter((l) => l.mealType === type);
          const mealStats = dailySummary?.mealBreakdown[type] || { calories: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0 };

          return (
            <Card key={type} className="meal-section-card">
              <div className="meal-header-row">
                <div className="meal-title-wrap">
                  <span className="meal-icon">{icon}</span>
                  <div>
                    <h3 className="meal-title">{label}</h3>
                    <span className="meal-meta">
                      {mealStats.calories} kcal &bull; {mealStats.proteinGrams}g P &bull; {mealStats.carbsGrams}g C &bull; {mealStats.fatGrams}g F
                    </span>
                  </div>
                </div>
                <Button variant="ghost" onClick={() => openAddModal(type)}>
                  + Add {label}
                </Button>
              </div>

              {logsForMeal.length === 0 ? (
                <div className="meal-empty-note">No items logged for {label.toLowerCase()} yet.</div>
              ) : (
                <div className="meal-items-list">
                  {logsForMeal.map((log) => (
                    <div key={log.id} className="food-log-row">
                      <div className="food-info">
                        <span className="food-name">{log.foodItem.name}</span>
                        <span className="food-serving-desc">
                          {log.servings} &times; {log.foodItem.servingSize} {log.foodItem.servingUnit}
                          {log.notes ? ` (${log.notes})` : ""}
                        </span>
                      </div>
                      <div className="food-macros">
                        <span className="food-cal">{log.calories} kcal</span>
                        <span className="food-macro-split">
                          {log.proteinGrams}g P | {log.carbsGrams}g C | {log.fatGrams}g F
                        </span>
                      </div>
                      <div className="food-row-actions">
                        <button
                          type="button"
                          className="btn-icon"
                          title="Edit log"
                          onClick={() => openEditModal(log)}
                        >
                          ✏️
                        </button>
                        <button
                          type="button"
                          className="btn-icon btn-icon-danger"
                          title="Delete log"
                          onClick={() => handleDeleteFoodLog(log.id)}
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Weekly Intake Trend Overview */}
      {weeklySummary && weeklySummary.days.length > 0 && (
        <Card className="weekly-trend-card">
          <CardHeader
            title="7-Day Calorie Trend"
            subtitle={`Average intake: ${weeklySummary.averageCalories} kcal / day`}
          />
          <div className="weekly-bars-grid">
            {weeklySummary.days.map((day) => {
              const heightPercent = Math.min(100, Math.round((day.calories / Math.max(1, target.dailyCalories)) * 100));
              const isCurrent = day.date === selectedDate;
              return (
                <div
                  key={day.date}
                  className={`trend-day-col ${isCurrent ? "trend-day-active" : ""}`}
                  onClick={() => setSelectedDate(day.date)}
                >
                  <span className="trend-bar-cal">{day.calories}</span>
                  <div className="trend-bar-track">
                    <div
                      className="trend-bar-fill"
                      style={{ height: `${heightPercent}%` }}
                    />
                  </div>
                  <span className="trend-day-label">
                    {new Date(`${day.date}T00:00:00`).toLocaleDateString(undefined, { weekday: "narrow" })}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Log Food Modal */}
      {isLogModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h2>{isEditingLog ? "Edit Food Entry" : "Log Food"}</h2>
              <button
                type="button"
                className="btn-close"
                onClick={() => setIsLogModalOpen(false)}
              >
                &times;
              </button>
            </header>

            <form onSubmit={handleSaveFoodLog} className="modal-form">
              {/* Food selection */}
              {!isEditingLog && (
                <div className="field">
                  <label htmlFor="food-search-input">Search Food</label>
                  <input
                    id="food-search-input"
                    type="text"
                    placeholder="e.g. Chicken breast, Oats, Rice..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    autoComplete="off"
                  />
                  {searching && <span className="field-hint">Searching food database...</span>}

                  <div className="food-search-results">
                    {searchResults.map((food) => (
                      <div
                        key={food.id}
                        className={`food-search-item ${selectedFood?.id === food.id ? "selected" : ""}`}
                        onClick={() => setSelectedFood(food)}
                      >
                        <div>
                          <strong>{food.name}</strong>
                          <span className="food-result-unit">
                            ({food.servingSize} {food.servingUnit})
                          </span>
                        </div>
                        <div className="food-result-cal">{food.calories} kcal</div>
                      </div>
                    ))}
                    {!searching && searchQuery && searchResults.length === 0 && (
                      <div className="field-hint" style={{ padding: "8px 0" }}>
                        No foods matching "{searchQuery}".
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeFood && (
                <div className="selected-food-preview">
                  <h4>Selected: {activeFood.name}</h4>
                  <div className="preview-macros">
                    <span>{previewCalories} kcal</span> &bull;
                    <span>{previewProtein}g Protein</span> &bull;
                    <span>{previewCarbs}g Carbs</span> &bull;
                    <span>{previewFat}g Fat</span>
                  </div>
                </div>
              )}

              <div className="field-row">
                <div className="field">
                  <label htmlFor="meal-type-select">Meal</label>
                  <select
                    id="meal-type-select"
                    value={selectedMealType}
                    onChange={(e) => setSelectedMealType(e.target.value as MealType)}
                  >
                    {MEAL_TYPES.map((m) => (
                      <option key={m.type} value={m.type}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="serving-input">Servings</label>
                  <input
                    id="serving-input"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={servings}
                    onChange={(e) => setServings(e.target.value)}
                    placeholder="1"
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="notes-input">Notes (optional)</label>
                <input
                  id="notes-input"
                  type="text"
                  placeholder="e.g. Post-workout meal"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {logError && (
                <div className="form-errors" role="alert">
                  <p>{logError}</p>
                </div>
              )}

              <div className="modal-actions">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsLogModalOpen(false)}
                  disabled={submittingLog}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submittingLog || (!selectedFood && !isEditingLog)}>
                  {submittingLog ? "Saving..." : isEditingLog ? "Update Entry" : "Add to Log"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Target Settings Modal */}
      {isSettingsModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <header className="modal-header">
              <h2>Nutrition Target Settings</h2>
              <button
                type="button"
                className="btn-close"
                onClick={() => setIsSettingsModalOpen(false)}
              >
                &times;
              </button>
            </header>

            <form onSubmit={handleSaveSettings} className="modal-form">
              <p className="field-hint" style={{ marginBottom: 12 }}>
                Calorie and macronutrient targets are computed based on your profile measurements and fitness preferences using the Mifflin-St Jeor equation.
              </p>

              <div className="field">
                <label htmlFor="settings-goal">Fitness Goal</label>
                <select
                  id="settings-goal"
                  value={currentGoal}
                  onChange={(e) => setCurrentGoal(e.target.value as NutritionFitnessGoal)}
                >
                  {(Object.keys(FITNESS_GOAL_LABELS) as NutritionFitnessGoal[]).map((goal) => (
                    <option key={goal} value={goal}>
                      {FITNESS_GOAL_LABELS[goal]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="settings-activity">Activity Level</label>
                <select
                  id="settings-activity"
                  value={currentActivity}
                  onChange={(e) => setCurrentActivity(e.target.value as ActivityLevel)}
                >
                  {(Object.keys(ACTIVITY_LEVEL_LABELS) as ActivityLevel[]).map((level) => (
                    <option key={level} value={level}>
                      {ACTIVITY_LEVEL_LABELS[level]}
                    </option>
                  ))}
                </select>
              </div>

              {settingsError && (
                <div className="form-errors" role="alert">
                  <p>{settingsError}</p>
                </div>
              )}

              <div className="modal-actions">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsSettingsModalOpen(false)}
                  disabled={savingSettings}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingSettings}>
                  {savingSettings ? "Recalculating..." : "Save & Recalculate"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}