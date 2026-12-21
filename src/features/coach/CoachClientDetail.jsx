import { useEffect, useState } from "react";
import { TOKENS, inputStyle, primaryBtn, secondaryBtn, ghostIconBtn, priorityColor } from "../../styles/tokens";
import { SectionHeader, EmptyState, TaskRow } from "../../components/Shared";
import { FocusRing } from "../../components/FocusRing";
import { fetchTasks, addTask, toggleTask, removeTask, fetchHabits, fetchClientNote, fetchCoachPrivateNote, upsertCoachPrivateNote, updateClient, inviteClient } from "../../lib/api";
import { InviteLinkBox } from "./InviteLinkBox";
import { waLink, smsLink, telLink, buildReminderMessage } from "../../lib/reminders";

export function CoachClientDetail({ clientId, client, onUpdate, onBack }) {
  const [tasks, setTasks] = useState([]);
  const [habits, setHabits] = useState([]);
  const [clientNote, setClientNote] = useState(null);
  const [taskInput, setTaskInput] = useState("");
  const [privateDraft, setPrivateDraft] = useState("");
  const [nextSession, setNextSession] = useState(client?.prochaine_seance || "");
  const [loading, setLoading] = useState(true);
  const [link, setLink] = useState(null);
  const [linkError, setLinkError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      const [t, h, cn, pn] = await Promise.all([
        fetchTasks("client", clientId),
        fetchHabits("client", clientId),
        fetchClientNote(clientId),
        fetchCoachPrivateNote(clientId),
      ]);
      if (!alive) return;
      setTasks(t);
      setHabits(h);
      setClientNote(cn);
      setPrivateDraft(pn?.note_privee || "");
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [clientId]);

  const addAssignedTask = async () => {
    if (!taskInput.trim()) return;
    const created = await addTask("client", clientId, taskInput.trim());
    setTasks((prev) => [created, ...prev]);
    setTaskInput("");
  };
  const removeAssignedTask = async (id) => {
    await removeTask(id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };
  const toggleAssignedTask = async (id) => {
    const t = tasks.find((x) => x.id === id);
    const updated = await toggleTask(id, !t.fait);
    setTasks((prev) => prev.map((x) => (x.id === id ? updated : x)));
  };

  const setStatus = async (statut) => {
    const updated = await updateClient(clientId, { statut });
    onUpdate(updated);
  };
  const saveNextSession = async () => {
    if (nextSession === client.prochaine_seance) return;
    const updated = await updateClient(clientId, { prochaine_seance: nextSession });
    onUpdate(updated);
  };
  const makeLink = async () => {
    setLinkError("");
    try {
      setLink(await inviteClient(clientId));
    } catch (err) {
      setLinkError(err.message || "Impossible de créer le lien.");
    }
  };
  const savePrivateNote = async () => {
    await upsertCoachPrivateNote(clientId, privateDraft);
  };

  if (loading || !client) return <div style={{ color: "rgba(246,244,239,0.62)" }}>Chargement…</div>;

  const doneTasks = tasks.filter((t) => t.fait).length;
  const doneHabits = habits.filter((h) => h.fait_aujourd_hui).length;
  const progress = tasks.length || habits.length ? (doneTasks + doneHabits) / (tasks.length + habits.length) : 0;

  return (
    <div>
      <button onClick={onBack} style={{ ...ghostIconBtn, fontSize: 12.5, marginBottom: 14, color: "rgba(246,244,239,0.62)" }}>
        ← Retour à la liste
      </button>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <SectionHeader eyebrow={client.focus} title={client.nom} />
        <FocusRing size={56} stroke={5} progress={progress} color={TOKENS.ember} label={`${Math.round(progress * 100)}%`} />
      </div>

      <div style={{ marginBottom: 18 }}>
        <button onClick={makeLink} style={{ ...secondaryBtn, fontSize: 12.5 }}>
          {client.activated_at ? "Nouveau lien de mot de passe" : "Générer le lien d'activation"}
        </button>
        {!client.activated_at && <span style={{ marginLeft: 10, fontSize: 12, color: TOKENS.ember }}>En attente d'activation</span>}
        {linkError && <div style={{ color: TOKENS.clayText, fontSize: 12.5, marginTop: 8 }}>{linkError}</div>}
      </div>
      {link && <InviteLinkBox client={client} link={link} onClose={() => setLink(null)} />}

      <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 24 }}>
        <div>
          <div style={{ fontSize: 12, color: "rgba(246,244,239,0.62)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>Tâches assignées</div>
          <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
            <input value={taskInput} onChange={(e) => setTaskInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addAssignedTask()} placeholder="Assigner une tâche…" style={inputStyle} />
            <button onClick={addAssignedTask} style={primaryBtn()}>
              Assigner
            </button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {tasks.length === 0 && <EmptyState text="Aucune tâche assignée." />}
            {tasks.map((t) => (
              <TaskRow key={t.id} t={{ ...t, title: t.titre, done: t.fait, priority: t.priorite }} onToggle={toggleAssignedTask} onRemove={removeAssignedTask} priorityColor={priorityColor} />
            ))}
          </div>

          {clientNote?.note_client && (
            <div style={{ marginTop: 20, padding: 14, borderRadius: 12, background: "rgba(226,113,29,0.08)", border: "1px solid rgba(226,113,29,0.25)" }}>
              <div style={{ fontSize: 11.5, color: TOKENS.ember, fontWeight: 700, textTransform: "uppercase", marginBottom: 6 }}>Message du client</div>
              <div style={{ fontSize: 13.5, color: TOKENS.paper, lineHeight: 1.5 }}>{clientNote.note_client}</div>
            </div>
          )}
        </div>

        <div>
          <div style={{ padding: 16, borderRadius: 14, background: TOKENS.cardDark, border: "1px solid rgba(255,255,255,0.06)", marginBottom: 16 }}>
            <div style={{ fontSize: 12, color: "rgba(246,244,239,0.62)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>Prochaine séance</div>
            <input value={nextSession} onChange={(e) => setNextSession(e.target.value)} onBlur={saveNextSession} placeholder="Ex : Jeudi 14h" style={{ ...inputStyle, width: "100%" }} />
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button onClick={() => setStatus("actif")} style={{ ...secondaryBtn, flex: 1, fontSize: 12, padding: "8px 0", color: client.statut === "actif" ? TOKENS.sage : TOKENS.paper }}>
                Actif
              </button>
              <button onClick={() => setStatus("attention")} style={{ ...secondaryBtn, flex: 1, fontSize: 12, padding: "8px 0", color: client.statut === "attention" ? TOKENS.clay : TOKENS.paper }}>
                À relancer
              </button>
            </div>
          </div>

          {client.telephone && (
            <div style={{ padding: 16, borderRadius: 14, background: TOKENS.cardDark, border: "1px solid rgba(255,255,255,0.06)", marginBottom: 16 }}>
              <div style={{ fontSize: 12, color: "rgba(246,244,239,0.62)", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 }}>Contact rapide</div>
              <div style={{ fontSize: 13, color: TOKENS.paper, marginBottom: 10, fontFamily: "'JetBrains Mono', monospace" }}>{client.telephone}</div>
              {!client.consent_auto_contact && (
                <div style={{ fontSize: 11.5, color: TOKENS.clayText, marginBottom: 10 }}>⚠ Consentement RGPD non encore donné par ce client.</div>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <a href={waLink(client.telephone, buildReminderMessage(client))} target="_blank" rel="noreferrer" style={{ ...secondaryBtn, flex: 1, textAlign: "center", textDecoration: "none", display: "block", fontSize: 12, padding: "8px 0", color: TOKENS.sageText }}>
                  WhatsApp
                </a>
                <a href={smsLink(client.telephone, buildReminderMessage(client))} style={{ ...secondaryBtn, flex: 1, textAlign: "center", textDecoration: "none", display: "block", fontSize: 12, padding: "8px 0" }}>
                  SMS
                </a>
                <a href={telLink(client.telephone)} style={{ ...secondaryBtn, flex: 1, textAlign: "center", textDecoration: "none", display: "block", fontSize: 12, padding: "8px 0", color: TOKENS.ember }}>
                  Appeler
                </a>
              </div>
            </div>
          )}

          <div style={{ padding: 16, borderRadius: 14, background: "rgba(180,101,74,0.08)", border: "1px solid rgba(180,101,74,0.25)" }}>
            <div style={{ fontSize: 12, color: TOKENS.clayText, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8, fontWeight: 700 }}>
              Notes privées (invisibles du client)
            </div>
            <textarea
              value={privateDraft}
              onChange={(e) => setPrivateDraft(e.target.value)}
              onBlur={savePrivateNote}
              rows={5}
              placeholder="Observations, hypothèses de travail, points de vigilance…"
              style={{ ...inputStyle, width: "100%", resize: "vertical", fontFamily: "'Inter'" }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
