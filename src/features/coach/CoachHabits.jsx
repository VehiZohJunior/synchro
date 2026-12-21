import { useEffect, useState } from "react";
import { TOKENS, inputStyle, primaryBtn, ghostIconBtn } from "../../styles/tokens";
import { SectionHeader, EmptyState } from "../../components/Shared";
import { FocusRing } from "../../components/FocusRing";
import { fetchHabits, addHabit, setHabitDone, removeHabit } from "../../lib/api";

const PALETTE = [TOKENS.sage, TOKENS.ember, TOKENS.clay];

export function CoachHabits({ coachId }) {
  const [habits, setHabits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");

  useEffect(() => {
    let alive = true;
    fetchHabits("coach", coachId).then((rows) => alive && (setHabits(rows), setLoading(false)));
    return () => {
      alive = false;
    };
  }, [coachId]);

  const add = async () => {
    if (!input.trim()) return;
    const created = await addHabit("coach", coachId, input.trim(), PALETTE[habits.length % PALETTE.length]);
    setHabits((prev) => [...prev, created]);
    setInput("");
  };
  const toggle = async (h) => {
    const updated = await setHabitDone(h, !h.fait_aujourd_hui);
    setHabits((prev) => prev.map((x) => (x.id === h.id ? updated : x)));
  };
  const remove = async (id) => {
    await removeHabit(id);
    setHabits((prev) => prev.filter((x) => x.id !== id));
  };

  return (
    <div>
      <SectionHeader eyebrow="Privé — invisible des clients" title="Mes habitudes" subtitle="La régularité compte plus que l'intensité." />
      <div className="synchro-toolbar" style={{ display: "flex", gap: 10, marginBottom: 22 }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Nouvelle habitude…" style={inputStyle} />
        <button onClick={add} style={primaryBtn()}>
          Ajouter
        </button>
      </div>
      <div className="synchro-grid-auto" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 14 }}>
        {loading && <EmptyState text="Chargement…" />}
        {!loading && habits.length === 0 && <EmptyState text="Aucune habitude suivie." />}
        {habits.map((h) => (
          <div key={h.id} style={{ padding: 16, borderRadius: 14, background: TOKENS.cardDark, border: "1px solid rgba(255,255,255,0.06)", position: "relative" }}>
            <button onClick={() => remove(h.id)} style={{ ...ghostIconBtn, position: "absolute", top: 10, right: 10 }}>
              ✕
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <FocusRing size={48} stroke={5} progress={Math.min(h.serie / h.objectif_hebdo, 1)} color={h.couleur} label={h.serie} />
              <div>
                <div style={{ fontFamily: "'Inter'", fontWeight: 700, fontSize: 14, color: TOKENS.paper }}>{h.nom}</div>
                <div style={{ fontSize: 11.5, color: "rgba(246,244,239,0.62)" }}>{h.objectif_hebdo}/sem</div>
              </div>
            </div>
            <button
              onClick={() => toggle(h)}
              style={{
                marginTop: 14,
                width: "100%",
                padding: "8px 0",
                borderRadius: 9,
                border: "none",
                cursor: "pointer",
                fontWeight: 700,
                fontSize: 12.5,
                background: h.fait_aujourd_hui ? h.couleur : "rgba(255,255,255,0.08)",
                color: h.fait_aujourd_hui ? TOKENS.ink : "rgba(246,244,239,0.8)",
              }}
            >
              {h.fait_aujourd_hui ? "Fait ✓" : "Marquer comme fait"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
