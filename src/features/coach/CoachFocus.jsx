import { useEffect, useRef, useState } from "react";
import { TOKENS, primaryBtn, secondaryBtn } from "../../styles/tokens";
import { SectionHeader } from "../../components/Shared";
import { FocusRing } from "../../components/FocusRing";
import { logFocusSession, fetchTodaySessionCount } from "../../lib/api";

const WORK = 25 * 60;
const BREAK = 5 * 60;

export function CoachFocus({ coachId }) {
  const [sessionsToday, setSessionsToday] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(WORK);
  const [running, setRunning] = useState(false);
  const [mode, setMode] = useState("focus");
  const intervalRef = useRef(null);

  useEffect(() => {
    fetchTodaySessionCount(coachId).then(setSessionsToday);
  }, [coachId]);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSecondsLeft((s) => {
          if (s <= 1) {
            const nextMode = mode === "focus" ? "pause" : "focus";
            if (mode === "focus") {
              setSessionsToday((n) => n + 1);
              logFocusSession(coachId, WORK / 60).catch(() => {});
            }
            setMode(nextMode);
            return nextMode === "focus" ? WORK : BREAK;
          }
          return s - 1;
        });
      }, 1000);
    }
    return () => clearInterval(intervalRef.current);
  }, [running, mode, coachId]);

  const total = mode === "focus" ? WORK : BREAK;
  const progress = 1 - secondsLeft / total;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const reset = () => {
    setRunning(false);
    setMode("focus");
    setSecondsLeft(WORK);
  };

  return (
    <div>
      <SectionHeader eyebrow={mode === "focus" ? "Session de concentration" : "Pause"} title="Focus" subtitle={`${sessionsToday} session(s) aujourd'hui.`} />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "44px 20px", borderRadius: 18, background: TOKENS.cardDark, border: "1px solid rgba(255,255,255,0.06)" }}>
        <FocusRing
          size={200}
          stroke={11}
          progress={progress}
          color={mode === "focus" ? TOKENS.ember : TOKENS.sage}
          label={
            <span style={{ fontSize: 36, fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>
              {mm}:{ss}
            </span>
          }
        />
        <div style={{ marginTop: 24, display: "flex", gap: 12 }}>
          <button onClick={() => setRunning((r) => !r)} style={{ ...primaryBtn(), padding: "12px 28px", fontSize: 14.5 }}>
            {running ? "Pause" : "Démarrer"}
          </button>
          <button onClick={reset} style={secondaryBtn}>
            Réinitialiser
          </button>
        </div>
      </div>
    </div>
  );
}
