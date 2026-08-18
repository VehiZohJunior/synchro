import { useState } from "react";
import { TOKENS, inputStyle, primaryBtn } from "../../styles/tokens";
import { SectionHeader, EmptyState, ErrorNote } from "../../components/Shared";
import { addClient, inviteClient } from "../../lib/api";
import { CoachClientDetail } from "./CoachClientDetail";

const statusColor = { actif: TOKENS.sage, attention: TOKENS.clay, pause: "rgba(246,244,239,0.35)" };

export function CoachClients({ coachId, roster, setRoster, loading }) {
  const [selectedId, setSelectedId] = useState(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [focus, setFocus] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const addNewClient = async () => {
    if (!name.trim() || !email.trim()) {
      setError("Le nom et l'email sont obligatoires pour envoyer l'invitation.");
      return;
    }
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const created = await addClient(coachId, { nom: name.trim(), email: email.trim(), telephone: phone.trim(), focus: focus.trim() });
      setRoster((prev) => [...prev, created]);
      setName("");
      setEmail("");
      setFocus("");
      setPhone("");
      await inviteClient(created.id);
      setInfo(`Invitation envoyée à ${created.email}.`);
    } catch (err) {
      setError(err.message || "Impossible d'ajouter ce client.");
    } finally {
      setBusy(false);
    }
  };

  if (selectedId) {
    const onClientUpdate = (patch) => setRoster((prev) => prev.map((c) => (c.id === selectedId ? { ...c, ...patch } : c)));
    return <CoachClientDetail clientId={selectedId} client={roster.find((c) => c.id === selectedId)} onUpdate={onClientUpdate} onBack={() => setSelectedId(null)} />;
  }

  return (
    <div>
      <SectionHeader eyebrow="Vue d'ensemble" title="Mes clients" subtitle="Ajoutez un client pour lui envoyer une invitation par email. Cliquez sur un client pour assigner des tâches et ajouter des notes privées." />
      <ErrorNote text={error} />
      {info && (
        <div style={{ padding: "10px 14px", borderRadius: 10, background: "rgba(107,143,113,0.15)", border: "1px solid rgba(107,143,113,0.4)", color: TOKENS.sage, fontSize: 13, marginBottom: 14 }}>
          {info}
        </div>
      )}
      <div className="synchro-toolbar" style={{ display: "flex", gap: 10, marginBottom: 22, flexWrap: "wrap" }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom du client…" style={inputStyle} />
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email du client…" type="email" style={inputStyle} />
        <input value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="Axe de coaching…" style={inputStyle} />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Téléphone (+33…)" style={{ ...inputStyle, maxWidth: 170 }} />
        <button onClick={addNewClient} disabled={busy} style={{ ...primaryBtn(), opacity: busy ? 0.6 : 1 }}>
          {busy ? "…" : "Ajouter et inviter"}
        </button>
      </div>
      {loading ? (
        <div style={{ color: "rgba(246,244,239,0.5)", fontSize: 13.5 }}>Chargement…</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {roster.length === 0 && <EmptyState text="Aucun client pour le moment." />}
          {roster.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "14px 16px",
                borderRadius: 12,
                background: TOKENS.cardDark,
                border: "1px solid rgba(255,255,255,0.06)",
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: statusColor[c.statut], flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: "'Inter'", fontWeight: 700, fontSize: 14.5, color: TOKENS.paper }}>{c.nom}</div>
                <div style={{ fontSize: 12, color: "rgba(246,244,239,0.5)", marginTop: 2 }}>
                  {c.focus} {!c.user_id && <span style={{ color: TOKENS.ember }}>· en attente d'activation</span>}
                </div>
              </div>
              <span style={{ fontSize: 16, color: "rgba(246,244,239,0.3)" }}>→</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
