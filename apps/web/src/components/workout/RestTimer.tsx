import { useEffect, useRef, useState } from "react";
import { Button } from "../ui/Button";

const PRESET_SECONDS = [30, 60, 90, 120];

const formatTime = (totalSeconds: number): string => {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
};

type RestTimerProps = {
  onComplete: () => void;
  onSkip: () => void;
};

export function RestTimer({ onComplete, onSkip }: RestTimerProps) {
  const [seconds, setSeconds] = useState(60);
  const [remaining, setRemaining] = useState(60);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef<number | null>(null);

  const stopTimer = () => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setRunning(false);
  };

  const startTimer = (duration: number) => {
    stopTimer();
    setSeconds(duration);
    setRemaining(duration);
    setRunning(true);
  };

  useEffect(() => {
    if (!running) {
      return;
    }

    intervalRef.current = window.setInterval(() => {
      setRemaining((current) => {
        if (current <= 1) {
          stopTimer();
          onComplete();
          return 0;
        }
        return current - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [running, onComplete]);

  const adjustSeconds = (delta: number) => {
    const next = Math.max(0, Math.min(600, seconds + delta));
    setSeconds(next);
    if (!running) {
      setRemaining(next);
    }
  };

  const progress = seconds > 0 ? remaining / seconds : 0;
  const progressPercent = Math.round(progress * 100);

  return (
    <div className="rest-timer" role="timer" aria-label="Rest timer">
      <div className="rest-timer-header">
        <span className="rest-timer-label">Rest</span>
        <span className="rest-timer-time">{formatTime(remaining)}</span>
      </div>

      <div className="rest-timer-track" aria-hidden="true">
        <div
          className="rest-timer-fill"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="rest-timer-presets">
        {PRESET_SECONDS.map((preset) => (
          <button
            key={preset}
            type="button"
            className={`rest-timer-preset${seconds === preset ? " active" : ""}`}
            onClick={() => startTimer(preset)}
          >
            {preset}s
          </button>
        ))}
      </div>

      <div className="rest-timer-controls">
        <Button variant="ghost" onClick={() => adjustSeconds(-10)} aria-label="Decrease rest time by 10 seconds">
          −10s
        </Button>
        <Button variant="ghost" onClick={() => adjustSeconds(10)} aria-label="Increase rest time by 10 seconds">
          +10s
        </Button>
        <Button variant="secondary" onClick={onSkip}>
          Skip
        </Button>
      </div>
    </div>
  );
}