import React, { useEffect, useRef, useState } from "react";

/**
 * Interactive Guided Exercise Player Modal used by both ExercisePortal & PatientPortal.
 * Auto-advances through Sets 1 -> 2 -> 3 with a compact sparkle celebration popup between sets.
 */
export default function ExerciseSessionModal({ card, onClose }) {
  const totalSets = 3;
  const defaultSeconds = 45;
  const [secondsLeft, setSecondsLeft] = useState(defaultSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [completedSets, setCompletedSets] = useState(0);
  const [setPopup, setSetPopup] = useState(null); // { key, title, sub, isAllDone }
  const popupTimerRef = useRef(null);
  const secondsLeftRef = useRef(defaultSeconds);
  const completedSetsRef = useRef(0);

  const syncSeconds = (val) => {
    secondsLeftRef.current = val;
    setSecondsLeft(val);
  };

  const syncCompletedSets = (val) => {
    completedSetsRef.current = val;
    setCompletedSets(val);
  };

  useEffect(() => {
    syncSeconds(defaultSeconds);
    setIsRunning(false);
    syncCompletedSets(0);
    setSetPopup(null);
    if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
  }, [card?.src]);

  useEffect(() => {
    return () => {
      if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
    };
  }, []);

  const triggerSetSparklePopup = (doneSetNum, allDone) => {
    if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
    setSetPopup({
      key: Date.now() + doneSetNum,
      title: allDone ? `All ${totalSets} Sets Completed!` : `Set ${doneSetNum} Done!`,
      sub: allDone ? "Session Complete" : `Set ${doneSetNum + 1} Auto-Started ⚡`,
      badge: allDone ? "Completed" : "Done",
      isAllDone: allDone
    });
    popupTimerRef.current = setTimeout(() => {
      setSetPopup(null);
    }, allDone ? 2600 : 1700);
  };

  useEffect(() => {
    if (!isRunning) return undefined;
    const id = setInterval(() => {
      if (secondsLeftRef.current > 1) {
        syncSeconds(secondsLeftRef.current - 1);
        return;
      }
      const nextDone = Math.min(totalSets, completedSetsRef.current + 1);
      syncCompletedSets(nextDone);
      const allDone = nextDone >= totalSets;
      triggerSetSparklePopup(nextDone, allDone);
      if (allDone) {
        setIsRunning(false);
      }
      syncSeconds(defaultSeconds);
    }, 1000);
    return () => clearInterval(id);
  }, [isRunning]);

  if (!card) return null;

  const activeSetNum = Math.min(totalSets, completedSets + 1);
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
            <img src="/vindhy-symbol.png" alt="Vindhy Logo" className="ex-portal-logo" />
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
          <div className={`ex-timer-card ${setPopup ? "has-set-sparkle" : ""} ${completedSets >= totalSets ? "is-session-completed" : ""}`}>
            {setPopup && (
              <div key={setPopup.key} className={`ex-set-sparkle-popup ${setPopup.isAllDone ? "is-all-done" : ""}`} role="status">
                <span className="ex-sparkle-particles" aria-hidden="true">
                  <i /><i /><i /><i /><i /><i /><i /><i /><i /><i />
                </span>
                <span className="ex-done-circle" aria-hidden="true">✓</span>
                <div className="ex-popup-copy">
                  <strong>{setPopup.title}</strong>
                  <span>{setPopup.sub}</span>
                </div>
                <span className="ex-done-status-pill">{setPopup.badge}</span>
              </div>
            )}

            <div className="ex-timer-left">
              <span className="ex-timer-label">
                GUIDED TIMER • {completedSets >= totalSets ? "COMPLETE ✓" : `SET ${activeSetNum} OF ${totalSets}`}
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {completedSets >= totalSets && (
                  <span className="ex-completed-circle-badge">✓ Done</span>
                )}
                <strong className="ex-timer-clock">{mins}:{secs}</strong>
              </div>
            </div>
            <div className="ex-timer-actions">
              <button
                type="button"
                className={`ex-timer-play-btn ${isRunning ? "is-running" : ""}`}
                onClick={() => {
                  if (!isRunning && completedSets >= totalSets) {
                    syncCompletedSets(0);
                    syncSeconds(defaultSeconds);
                  }
                  setIsRunning((r) => !r);
                }}
              >
                {isRunning ? "⏸ Pause" : completedSets >= totalSets ? "▶ Restart Sets" : "▶ Start Timer"}
              </button>
              <button
                type="button"
                className="ex-timer-reset-btn"
                onClick={() => {
                  setIsRunning(false);
                  syncSeconds(defaultSeconds);
                  syncCompletedSets(0);
                  setSetPopup(null);
                }}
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
                const isActive = !done && setNum === activeSetNum && isRunning;
                return (
                  <button
                    key={setNum}
                    type="button"
                    className={`ex-set-pill ${done ? "done" : ""} ${isActive ? "is-active-set" : ""}`}
                    onClick={() => syncCompletedSets(done ? setNum - 1 : setNum)}
                  >
                    {done ? `✓ Set ${setNum}` : isActive ? `● Set ${setNum}` : `Set ${setNum}`}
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
