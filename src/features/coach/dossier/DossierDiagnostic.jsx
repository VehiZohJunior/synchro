import { useState } from "react";
import { TOKENS, primaryBtn, secondaryBtn, ghostIconBtn } from "../../../styles/tokens";
import { EmptyState } from "../../../components/Shared";
import { addDiagnostic, updateDiagnostic, removeDiagnostic } from "../../../lib/dossiersApi";
import { Carte, Libelle, Puce, Niveau, Erreur, champ, zone, MUTED, LIBELLE_DOMAINE, aujourdhui, fmtJour } from "../../../components/suivi/ui";

const ECHELLE = { 1: "Critique", 2: "Fragile", 3: "Moyen", 4: "Solide", 5: "Excellent" };

// Éditeur d'un diagnostic (création ou modification). Composant à part : les champs gardent le focus.
function EditeurDiagnostic({ client, initial, premier, onSave, onCancel }) {
  const domaines = client.domaines?.length ? client.domaines : Object.keys(LIBELLE_DOMAINE);
  const [titre, setTitre] = useState(initial?.titre || (premier ? "Diagnostic initial" : "Point d'étape"));
  const [date, setDate] = useState(initial?.date || aujourdhui());
  const [evals, setEvals] = useState(() => {
    const base = {};
    for (const k of domaines) base[k] = { note: null, constat: "", ...(initial?.evaluations?.[k] || {}) };
    for (const [k, v] of Object.entries(initial?.evaluations || {})) base[k] = v;
    return base;
  });
  const [synthese, setSynthese] = useState(initial?.synthese || "");
  const [partage, setPartage] = useState(initial?.partage || false);
  const [erreur, setErreur] = useState("");
  const [busy, setBusy] = useState(false);

  const setEval = (k, patch) => setEvals((prev) => ({ ...prev, [k]: { ...prev[k], ...patch } }));
  const enregistrer = async () => {
    if (!titre.trim()) return setErreur("Donnez un titre au diagnostic.");
    setErreur("");
    setBusy(true);
    try {
      await onSave({ titre: titre.trim(), date, evaluations: evals, synthese: synthese.trim(), partage });
    } catch (err) {
      setErreur(err.message);
      setBusy(false);
    }
  };

  return (
    <Carte accent="rgba(226,113,29,0.35)">
      <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 10, marginBottom: 16 }}>
        <label style={{ fontSize: 12, color: MUTED }}>
          Titre
          <input value={titre} onChange={(e) => setTitre(e.target.value)} style={{ ...champ, marginTop: 4 }} />
        </label>
        <label style={{ fontSize: 12, color: MUTED }}>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...champ, marginTop: 4, colorScheme: "dark" }} />
        </label>
      </div>
      <Libelle>Évaluation par domaine (1 = critique, 5 = excellent)</Libelle>
      <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 16 }}>
        {Object.keys(evals).map((k) => (
          <div key={k} style={{ paddingBottom: 14, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 8 }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: TOKENS.paper, minWidth: 140 }}>{LIBELLE_DOMAINE[k]}</div>
              <div role="radiogroup" aria-label={`Note ${LIBELLE_DOMAINE[k]}`} style={{ display: "flex", gap: 6 }}>
                {[1, 2, 3, 4, 5].map((n) => {
                  const on = evals[k].note === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      title={ECHELLE[n]}
                      aria-label={`${n} sur 5, ${ECHELLE[n].toLowerCase()}`}
                      onClick={() => setEval(k, { note: on ? null : n })}
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 8,
                        border: on ? `1px solid ${TOKENS.ember}` : "1px solid rgba(255,255,255,0.15)",
                        background: on ? "rgba(226,113,29,0.18)" : "transparent",
                        color: on ? TOKENS.ember : TOKENS.paper,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
              <span style={{ fontSize: 12, color: MUTED }}>{evals[k].note ? ECHELLE[evals[k].note] : "Non évalué"}</span>
            </div>
            <textarea aria-label={`Constat ${LIBELLE_DOMAINE[k]}`} value={evals[k].constat} onChange={(e) => setEval(k, { constat: e.target.value })} rows={2} placeholder="Ce que vous avez constaté…" style={zone} />
          </div>
        ))}
      </div>
      <label style={{ fontSize: 12, color: MUTED }}>
        Synthèse et priorités
        <textarea value={synthese} onChange={(e) => setSynthese(e.target.value)} rows={4} placeholder="Les 2 ou 3 priorités qui en découlent…" style={{ ...zone, marginTop: 4 }} />
      </label>
      <label style={{ display: "flex", alignItems: "center", gap: 10, margin: "14px 0", fontSize: 13.5, color: TOKENS.paper, cursor: "pointer" }}>
        <input type="checkbox" checked={partage} onChange={(e) => setPartage(e.target.checked)} style={{ width: 18, height: 18, accentColor: TOKENS.ember }} />
        Partager avec le client (il le verra dans son espace)
      </label>
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={enregistrer} disabled={busy} style={{ ...primaryBtn(), opacity: busy ? 0.6 : 1 }}>
          {busy ? "…" : "Enregistrer le diagnostic"}
        </button>
        <button onClick={onCancel} style={{ ...ghostIconBtn, fontSize: 13 }}>
          Annuler
        </button>
      </div>
    </Carte>
  );
}

export function DossierDiagnostic({ client, diagnostics, setDiagnostics }) {
  const [edition, setEdition] = useState(null); // null | "nouveau" | id
  const tries = [...diagnostics].sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at));
  const initial = tries[0];
  const dernier = tries[tries.length - 1];

  const creer = async (data) => {
    const created = await addDiagnostic(client.id, data);
    setDiagnostics((prev) => [...prev, created]);
    setEdition(null);
  };
  const modifier = (id) => async (data) => {
    const upd = await updateDiagnostic(id, data);
    setDiagnostics((prev) => prev.map((d) => (d.id === id ? upd : d)));
    setEdition(null);
  };
  const supprimer = async (d) => {
    if (!window.confirm(`Supprimer « ${d.titre} » ?`)) return;
    await removeDiagnostic(d.id);
    setDiagnostics((prev) => prev.filter((x) => x.id !== d.id));
  };
  const basculerPartage = async (d) => {
    const upd = await updateDiagnostic(d.id, { partage: !d.partage });
    setDiagnostics((prev) => prev.map((x) => (x.id === d.id ? upd : x)));
  };

  if (edition === "nouveau") return <EditeurDiagnostic client={client} premier={!diagnostics.length} initial={dernier ? { evaluations: Object.fromEntries(Object.keys(dernier.evaluations).map((k) => [k, { note: null, constat: "" }])) } : null} onSave={creer} onCancel={() => setEdition(null)} />;
  if (edition) {
    const d = diagnostics.find((x) => x.id === edition);
    return <EditeurDiagnostic client={client} initial={d} onSave={modifier(d.id)} onCancel={() => setEdition(null)} />;
  }

  const comparer = tries.length > 1;
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <div style={{ fontSize: 13.5, color: MUTED, maxWidth: 560, lineHeight: 1.5 }}>
          {comparer
            ? "Le cercle en pointillés montre où en était chaque domaine au premier diagnostic ; la bulle pleine, où il en est aujourd'hui."
            : "Faites le point domaine par domaine. Refaites un point d'étape plus tard : la comparaison avant / après apparaîtra ici."}
        </div>
        <button onClick={() => setEdition("nouveau")} style={primaryBtn()}>
          {diagnostics.length ? "+ Nouveau point d'étape" : "+ Faire le diagnostic initial"}
        </button>
      </div>

      {!diagnostics.length ? (
        <EmptyState text="Aucun diagnostic pour le moment." />
      ) : (
        <>
          <Carte style={{ marginBottom: 22 }}>
            <Libelle>{comparer ? `Avant / après · ${fmtJour(initial.date)} → ${fmtJour(dernier.date)}` : `Situation au ${fmtJour(dernier.date)}`}</Libelle>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {Object.keys(dernier.evaluations).map((k) => {
                const note = dernier.evaluations[k]?.note;
                const avant = comparer ? initial.evaluations[k]?.note : null;
                const delta = note && avant ? note - avant : 0;
                return (
                  <div key={k} className="synchro-niveau-ligne" style={{ display: "grid", gridTemplateColumns: "150px 1fr 90px", alignItems: "center", gap: 12 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: TOKENS.paper }}>{LIBELLE_DOMAINE[k]}</div>
                    <Niveau note={note} avant={avant} label={LIBELLE_DOMAINE[k]} />
                    <div style={{ fontSize: 12.5, color: delta > 0 ? TOKENS.sageText : delta < 0 ? TOKENS.clayText : MUTED, textAlign: "right" }}>
                      {note ? `${note}/5` : "—"}
                      {delta ? ` (${delta > 0 ? "+" : ""}${delta})` : ""}
                    </div>
                  </div>
                );
              })}
            </div>
          </Carte>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {[...tries].reverse().map((d) => (
              <Carte key={d.id}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div style={{ fontWeight: 700, fontSize: 15, color: TOKENS.paper }}>{d.titre}</div>
                    <div style={{ fontSize: 12.5, color: MUTED, marginTop: 2 }}>{fmtJour(d.date)}</div>
                  </div>
                  {d.partage ? <Puce color={TOKENS.sageText} fond="rgba(107,143,113,0.14)">Partagé avec le client</Puce> : <Puce color={MUTED}>Privé</Puce>}
                </div>
                <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                  {Object.entries(d.evaluations)
                    .filter(([, e]) => e.note || e.constat)
                    .map(([k, e]) => (
                      <div key={k} style={{ fontSize: 13, color: TOKENS.paper, lineHeight: 1.45 }}>
                        <strong>{LIBELLE_DOMAINE[k]}</strong>
                        {e.note ? <span style={{ color: MUTED }}> · {e.note}/5 {ECHELLE[e.note].toLowerCase()}</span> : null}
                        {e.constat ? <span style={{ color: MUTED }}> — {e.constat}</span> : null}
                      </div>
                    ))}
                </div>
                {d.synthese && <div style={{ fontSize: 13, color: TOKENS.paper, marginTop: 10, lineHeight: 1.5, whiteSpace: "pre-wrap", borderLeft: `2px solid ${TOKENS.ember}`, paddingLeft: 10 }}>{d.synthese}</div>}
                <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                  <button onClick={() => setEdition(d.id)} style={{ ...secondaryBtn, fontSize: 12, padding: "7px 12px" }}>
                    Modifier
                  </button>
                  <button onClick={() => basculerPartage(d)} style={{ ...secondaryBtn, fontSize: 12, padding: "7px 12px" }}>
                    {d.partage ? "Ne plus partager" : "Partager avec le client"}
                  </button>
                  <button onClick={() => supprimer(d)} style={{ ...ghostIconBtn, fontSize: 12, color: TOKENS.clayText }}>
                    Supprimer
                  </button>
                </div>
              </Carte>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
