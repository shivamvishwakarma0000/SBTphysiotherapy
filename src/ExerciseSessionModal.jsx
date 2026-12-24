import React, { useEffect, useState } from "react";

/**
 * Interactive Guided Exercise Player Modal used by both ExercisePortal & PatientPortal.
 * Keeps guidance short & visual while adding a live Countdown Timer and Set tracker.
 */
export default function ExerciseSessionModal({ card, onClose }) {
  const totalSets = 3;
  const defaultSeconds = 45;
  const [secondsLeft, setSecondsLeft] = useState(defaultSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [completedSets, setCompletedSets] = useState(0);

  useEffect(() => {
    setSecondsLeft(defaultSeconds);
    setIsRunning(false);
    setCompletedSets(0);
  }, [card?.src]);

  useEffect(() => {
    if (!isRunning) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          setCompletedSets((s) => Math.min(totalSets, s + 1));
          return defaultSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isRunning]);

  if (!card) return null;

  const pct = Math.round(((defaultSeconds - secondsLeft) / defaultSeconds) * 100);
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div
      className="ex-zoom-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${card.title} guided session`}
      onClick={onClose}
    >
      <div className="ex-session-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="ex-session-head">
          <div className="ex-session-brand">
            <img src="/vindhy-circle-logo.png" alt="Vindhy Logo" className="ex-portal-logo" />
            <div>
              <h3>{card.title}</h3>
              <div className="ex-card-tags">
                <span className={`ex-tag ex-tag-focus focus-${(card.focus || "mobility").toLowerCase()}`}>{card.focus}</span>
                <span className={`ex-tag ex-tag-level level-${(card.level || "beginner").toLowerCase()}`}>{card.level}</span>
                <span className="ex-tag ex-tag-dosage-inline">{card.dosage}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="ex-session-close"
            onClick={onClose}
            aria-label="Close exercise player"
          >
            ✕
          </button>
        </div>

        <div className="ex-session-visual">
          <img src={card.thumbSrc || card.src} alt={card.alt || card.title} />
        </div>

        <div className="ex-session-coach">
          <div className="ex-timer-card">
            <div className="ex-timer-left">
              <span className="ex-timer-label">GUIDED TIMER</span>
              <strong className="ex-timer-clock">{mins}:{secs}</strong>
            </div>
            <div className="ex-timer-actions">
              <button
                type="button"
                className={`ex-timer-play-btn ${isRunning ? "is-running" : ""}`}
                onClick={() => setIsRunning((r) => !r)}
              >
                {isRunning ? "⏸ Pause" : "▶ Start Timer"}
              </button>
              <button
                type="button"
                className="ex-timer-reset-btn"
                onClick={() => { setIsRunning(false); setSecondsLeft(defaultSeconds); }}
                aria-label="Reset timer"
              >
                ↺
              </button>
            </div>
            <div className="ex-timer-progress-track">
              <div className="ex-timer-progress-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="ex-sets-tracker">
            <span className="ex-sets-label">SETS COMPLETED ({completedSets}/{totalSets})</span>
            <div className="ex-sets-pills">
              {[1, 2, 3].map((setNum) => {
                const done = completedSets >= setNum;
                return (
                  <button
                    key={setNum}
                    type="button"
                    className={`ex-set-pill ${done ? "done" : ""}`}
                    onClick={() => setCompletedSets(done ? setNum - 1 : setNum)}
                  >
                    {done ? `✓ Set ${setNum}` : `Set ${setNum}`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="ex-session-brief">
          <div className="ex-brief-item">
            <strong>How to do:</strong> {card.shortTip || "Move smoothly through a comfortable, controlled range."}
          </div>
          <div className="ex-brief-row">
            <span className="ex-brief-pill good">✓ {card.shortBenefit || "Improves mobility & eases stiffness"}</span>
            <span className="ex-brief-pill warn">! {card.shortCaution || "Stop if sharp pain or dizziness occurs"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
