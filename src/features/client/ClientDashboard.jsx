import { useEffect, useState } from "react";
import { TOKENS, inputStyle, primaryBtn, secondaryBtn, priorityColor } from "../../styles/tokens";
import { SectionHeader, EmptyState, TaskRow } from "../../components/Shared";
import { FocusRing } from "../../components/FocusRing";
import { ParcoursSpace } from "../parcours/ParcoursSpace";
import { fetchTasks, addTask, toggleTask, fetchHabits, setHabitDone, fetchClientNote, upsertClientNote } from "../../lib/api";

// Utilisé à la fois pour l'espace client réel (connecté avec son
// propre compte) et pour la prévisualisation en lecture/écriture que
// le coach obtient sur ses propres clients — dans les deux cas, c'est
// la RLS côté base qui autorise ou bloque chaque requête, pas l'UI.
export function ClientDashboard({ clientId, client, onExit, previewBanner }) {
  const [tasks, setTasks] = useState([]);
  const [habits, setHabits] = useState([]);
  const [note, setNote] = useState(null);
  const [taskInput, setTaskInput] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState("suivi");

  useEffect(() => {
    let alive = true;
    (async () => {
      const [t, h, n] = await Promise.all([fetchTasks("client", clientId), fetchHabits("client", clientId), fetchClientNote(clientId)]);
      if (!alive) return;
      setTasks(t);
      setHabits(h);
      setNote(n);
      setNoteDraft(n?.note_client || "");
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [clientId]);

  const addPersonalTask = async () => {
    if (!taskInput.trim()) return;
    const created = await addTask("client", clientId, taskInput.trim());
    setTasks((prev) => [created, ...prev]);
    setTaskInput("");
  };
  const toggle = async (id) => {
    const t = tasks.find((x) => x.id === id);
    const updated = await toggleTask(id, !t.fait);
    setTasks((prev) => prev.map((x) => (x.id === id ? updated : x)));
  };
  const toggleHabit = async (h) => {
    const updated = await setHabitDone(h, !h.fait_aujourd_hui);
    setHabits((prev) => prev.map((x) => (x.id === h.id ? updated : x)));
  };
  const sendNote = async () => {
    const updated = await upsertClientNote(clientId, noteDraft);
    setNote(updated);
  };

  if (loading) return <div style={{ padding: 40, color: "rgba(246,244,239,0.62)" }}>Chargement de votre espace…</div>;

  const doneTasks = tasks.filter((t) => t.fait).length;
  const doneHabits = habits.filter((h) => h.fait_aujourd_hui).length;
  const progress = tasks.length || habits.length ? (doneTasks + doneHabits) / (tasks.length + habits.length) : 0;

  return (
    <div className="synchro-content" style={{ minHeight: 620, background: TOKENS.ink, borderRadius: previewBanner ? 0 : 20, padding: previewBanner ? 0 : "30px 36px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
        <SectionHeader eyebrow="Votre espace" title={`Bonjour, ${client?.nom || "vous"}`} subtitle={client?.focus} accent={TOKENS.sage} />
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <FocusRing size={56} stroke={5} progress={progress} color={TOKENS.sage} label={`${Math.round(progress * 100)}%`} />
          {onExit && (
            <button onClick={onExit} style={secondaryBtn}>
              Se déconnecter
            </button>
          )}
        </div>
      </div>

      <div role="tablist" style={{ display: "flex", gap: 8, margin: "4px 0 22px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
        {[
          ["suivi", "Mon suivi"],
          ["parcours", "Mon parcours"],
        ].map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={section === k}
            onClick={() => setSection(k)}
            style={{
              padding: "10px 18px",
              background: "transparent",
              border: "none",
              borderBottom: `3px solid ${section === k ? TOKENS.sage : "transparent"}`,
              color: section === k ? TOKENS.paper : "rgba(246,244,239,0.62)",
              fontWeight: 700,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {section === "parcours" && <ParcoursSpace clientId={clientId} clientNom={client?.nom} readOnly={!!previewBanner} />}

      <div className="synchro-grid-2" style={{ display: section === "suivi" ? "grid" : "none", gridTemplateColumns: "1.3fr 1fr", gap: 24, marginTop: 10 }}>
        <div>
          <div style={{ fontFamily: "'Inter'", fontWeight: 700, fontSize: 13, color: "rgba(246,244,239,0.62)", marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.6 }}>
            Mes tâches
          </div>
          <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
            <input value={taskInput} onChange={(e) => setTaskInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addPersonalTask()} placeholder="Ajouter une tâche personnelle…" style={inputStyle} />
            <button onClick={addPersonalTask} style={primaryBtn(TOKENS.sage)}>
              Ajouter
            </button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {tasks.length === 0 && <EmptyState text="Aucune tâche pour l'instant." />}
            {tasks.map((t) => (
              <TaskRow key={t.id} t={{ ...t, title: t.titre, done: t.fait, priority: t.priorite }} onToggle={toggle} priorityColor={priorityColor} />
            ))}
          </div>

          <div style={{ fontFamily: "'Inter'", fontWeight: 700, fontSize: 13, color: "rgba(246,244,239,0.62)", margin: "26px 0 10px", textTransform: "uppercase", letterSpacing: 0.6 }}>
            Mes habitudes
          </div>
          <div className="synchro-grid-auto" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px,1fr))", gap: 12 }}>
            {habits.map((h) => (
              <div key={h.id} style={{ padding: 14, borderRadius: 12, background: TOKENS.cardDark, border: "1px solid rgba(255,255,255,0.06)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <FocusRing size={40} stroke={4} progress={Math.min(h.serie / h.objectif_hebdo, 1)} color={h.couleur} label={h.serie} />
                  <div style={{ fontSize: 13, fontWeight: 700, color: TOKENS.paper }}>{h.nom}</div>
                </div>
                <button
                  onClick={() => toggleHabit(h)}
                  style={{
                    marginTop: 10,
                    width: "100%",
                    padding: "7px 0",
                    borderRadius: 8,
                    border: "none",
                    cursor: "pointer",
                    fontWeight: 700,
                    fontSize: 12,
                    background: h.fait_aujourd_hui ? h.couleur : "rgba(255,255,255,0.08)",
                    color: h.fait_aujourd_hui ? TOKENS.ink : "rgba(246,244,239,0.75)",
                  }}
                >
                  {h.fait_aujourd_hui ? "Fait ✓" : "Marquer comme fait"}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div style={{ padding: 16, borderRadius: 14, background: TOKENS.cardDark, border: "1px solid rgba(255,255,255,0.06)", marginBottom: 16 }}>
            <div style={{ fontSize: 12, color: "rgba(246,244,239,0.62)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>Prochaine séance</div>
            <div style={{ fontFamily: "'Fraunces', serif", fontSize: 18, color: TOKENS.paper }}>{client?.prochaine_seance || "Non planifiée"}</div>
            <div style={{ fontSize: 12, color: "rgba(246,244,239,0.62)", marginTop: 10 }}>Dernière séance : {client?.derniere_seance || "Jamais"}</div>
          </div>

          <div style={{ padding: 16, borderRadius: 14, background: TOKENS.cardDark, border: "1px solid rgba(255,255,255,0.06)" }}>
            <div style={{ fontSize: 12, color: "rgba(246,244,239,0.62)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
              Message pour mon coach
            </div>
            <textarea
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Un point à évoquer avant la prochaine séance…"
              rows={4}
              style={{ ...inputStyle, width: "100%", resize: "vertical", fontFamily: "'Inter'" }}
            />
            <button onClick={sendNote} style={{ ...primaryBtn(TOKENS.sage), marginTop: 10, width: "100%" }}>
              Envoyer au coach
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
