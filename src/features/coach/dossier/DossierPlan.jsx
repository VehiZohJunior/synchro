import { useState } from "react";
import { TOKENS, primaryBtn, ghostIconBtn, priorityColor } from "../../../styles/tokens";
import { EmptyState } from "../../../components/Shared";
import { addAction, updateAction, removeAction } from "../../../lib/dossiersApi";
import { Carte, Libelle, Puce, Erreur, champ, zone, MUTED, LIBELLE_DOMAINE, aujourdhui, fmtJour } from "../../../components/suivi/ui";

const COLONNES = [
  { key: "a_faire", label: "À faire" },
  { key: "en_cours", label: "En cours" },
  { key: "fait", label: "Fait" },
];
const RESPONSABLES = { client: "Le client", consultant: "Le consultant", ensemble: "Ensemble" };
const vide = { titre: "", domaine: "", responsable: "client", echeance: "", priorite: "moyenne", commentaire: "" };

export function DossierPlan({ client, actions, setActions }) {
  const [form, setForm] = useState(vide);
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState("");
  const [busy, setBusy] = useState(false);
  const domaines = client.domaines?.length ? client.domaines : Object.keys(LIBELLE_DOMAINE);
  const today = aujourdhui();

  const ajouter = async (e) => {
    e.preventDefault();
    if (!form.titre.trim()) return setErreur("Écrivez l'action à mener.");
    setErreur("");
    setBusy(true);
    try {
      const created = await addAction(client.id, { ...form, titre: form.titre.trim() });
      setActions((prev) => [...prev, created]);
      setForm({ ...vide, domaine: form.domaine, responsable: form.responsable });
    } catch (err) {
      setErreur(err.message);
    } finally {
      setBusy(false);
    }
  };
  const changer = async (a, patch) => {
    try {
      const upd = await updateAction(a.id, patch);
      setActions((prev) => prev.map((x) => (x.id === a.id ? upd : x)));
    } catch (err) {
      setErreur(err.message);
    }
  };
  const supprimer = async (a) => {
    if (!window.confirm(`Supprimer l'action « ${a.titre} » ?`)) return;
    await removeAction(a.id);
    setActions((prev) => prev.filter((x) => x.id !== a.id));
  };

  const faites = actions.filter((a) => a.statut === "fait").length;

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
        <div style={{ fontSize: 13.5, color: MUTED }}>
          {actions.length ? (
            <>
              <strong style={{ color: TOKENS.paper }}>{faites}</strong> action{faites > 1 ? "s" : ""} faite{faites > 1 ? "s" : ""} sur {actions.length}. Le client voit ce plan dans son espace et peut faire avancer ses actions.
            </>
          ) : (
            "Chaque action a un responsable et, si possible, une échéance. Le client verra ce plan dans son espace."
          )}
        </div>
        {!ouvert && (
          <button onClick={() => setOuvert(true)} style={primaryBtn()}>
            + Ajouter une action
          </button>
        )}
      </div>

      {ouvert && (
        <Carte style={{ marginBottom: 20 }} accent="rgba(226,113,29,0.35)">
          <form onSubmit={ajouter}>
            <Libelle>Nouvelle action</Libelle>
            <input aria-label="Action à mener" value={form.titre} onChange={(e) => setForm({ ...form, titre: e.target.value })} placeholder="Ex : Compter la caisse chaque soir et noter l'écart" style={{ ...champ, marginBottom: 10 }} />
            <div className="synchro-grid-4" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 10, marginBottom: 10 }}>
              <label style={{ fontSize: 12, color: MUTED }}>
                Domaine
                <select value={form.domaine} onChange={(e) => setForm({ ...form, domaine: e.target.value })} style={{ ...champ, marginTop: 4 }}>
                  <option value="">—</option>
                  {domaines.map((k) => (
                    <option key={k} value={k}>
                      {LIBELLE_DOMAINE[k]}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ fontSize: 12, color: MUTED }}>
                Responsable
                <select value={form.responsable} onChange={(e) => setForm({ ...form, responsable: e.target.value })} style={{ ...champ, marginTop: 4 }}>
                  {Object.entries(RESPONSABLES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ fontSize: 12, color: MUTED }}>
                Échéance
                <input type="date" value={form.echeance} onChange={(e) => setForm({ ...form, echeance: e.target.value })} style={{ ...champ, marginTop: 4, colorScheme: "dark" }} />
              </label>
              <label style={{ fontSize: 12, color: MUTED }}>
                Priorité
                <select value={form.priorite} onChange={(e) => setForm({ ...form, priorite: e.target.value })} style={{ ...champ, marginTop: 4 }}>
                  <option value="haute">Haute</option>
                  <option value="moyenne">Moyenne</option>
                  <option value="basse">Basse</option>
                </select>
              </label>
            </div>
            <textarea aria-label="Précisions pour le client" value={form.commentaire} onChange={(e) => setForm({ ...form, commentaire: e.target.value })} rows={2} placeholder="Précisions pour le client (facultatif)" style={{ ...zone, marginBottom: 10 }} />
            <Erreur texte={erreur} />
            <div style={{ display: "flex", gap: 10 }}>
              <button type="submit" disabled={busy} style={{ ...primaryBtn(), opacity: busy ? 0.6 : 1 }}>
                {busy ? "…" : "Ajouter au plan"}
              </button>
              <button type="button" onClick={() => setOuvert(false)} style={{ ...ghostIconBtn, fontSize: 13 }}>
                Fermer
              </button>
            </div>
          </form>
        </Carte>
      )}
      {!ouvert && <Erreur texte={erreur} />}

      {actions.length === 0 ? (
        <EmptyState text="Aucune action pour le moment. Commencez par le diagnostic, puis traduisez chaque constat en actions." />
      ) : (
        <div className="synchro-grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 14, alignItems: "start" }}>
          {COLONNES.map((col) => {
            const liste = actions.filter((a) => a.statut === col.key);
            return (
              <div key={col.key}>
                <Libelle color={col.key === "fait" ? TOKENS.sageText : MUTED}>
                  {col.label} · {liste.length}
                </Libelle>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {liste.map((a) => {
                    const retard = a.statut !== "fait" && a.echeance && a.echeance < today;
                    return (
                      <Carte key={a.id} style={{ padding: 13, opacity: a.statut === "fait" ? 0.75 : 1 }} accent={retard ? "rgba(180,101,74,0.5)" : undefined}>
                        <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                          <span title={`Priorité ${a.priorite}`} style={{ width: 8, height: 8, borderRadius: "50%", background: priorityColor[a.priorite], marginTop: 6, flexShrink: 0 }} />
                          <div style={{ flex: 1, fontSize: 13.5, color: TOKENS.paper, fontWeight: 600, lineHeight: 1.4, textDecoration: a.statut === "fait" ? "line-through" : "none" }}>{a.titre}</div>
                          <button onClick={() => supprimer(a)} aria-label={`Supprimer ${a.titre}`} style={{ ...ghostIconBtn, fontSize: 13 }}>
                            ✕
                          </button>
                        </div>
                        {a.commentaire && <div style={{ fontSize: 12.5, color: MUTED, margin: "6px 0 0 16px", lineHeight: 1.45 }}>{a.commentaire}</div>}
                        <div style={{ margin: "8px 0 0 16px" }}>
                          {a.domaine && <Puce>{LIBELLE_DOMAINE[a.domaine]}</Puce>}
                          <Puce color={MUTED}>{RESPONSABLES[a.responsable]}</Puce>
                          {a.echeance && (
                            <Puce color={retard ? TOKENS.clayText : MUTED} fond={retard ? "rgba(180,101,74,0.15)" : undefined}>
                              {retard ? "En retard · " : ""}
                              {fmtJour(a.echeance)}
                            </Puce>
                          )}
                        </div>
                        <select
                          aria-label={`Avancement de ${a.titre}`}
                          value={a.statut}
                          onChange={(e) => changer(a, { statut: e.target.value })}
                          style={{ ...champ, marginTop: 10, padding: "7px 10px", fontSize: 12.5 }}
                        >
                          {COLONNES.map((c) => (
                            <option key={c.key} value={c.key}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </Carte>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
