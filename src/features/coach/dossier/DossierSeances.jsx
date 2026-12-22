import { useState } from "react";
import { TOKENS, primaryBtn, secondaryBtn, ghostIconBtn } from "../../../styles/tokens";
import { EmptyState } from "../../../components/Shared";
import { addSeance, updateSeance, removeSeance } from "../../../lib/dossiersApi";
import { Carte, Libelle, Puce, Erreur, champ, zone, MUTED, fmtSeance } from "../../../components/suivi/ui";

const MODES = { presentiel: "Présentiel", visio: "Visio", telephone: "Téléphone" };
const DUREES = { 30: "30 min", 45: "45 min", 60: "1 h", 90: "1 h 30", 120: "2 h", 180: "3 h" };
const maintenant = () => new Date().toISOString().slice(0, 16);

export function DossierSeances({ client, seances, setSeances, onClientChange }) {
  const [form, setForm] = useState({ jour: "", heure: "09:00", duree_min: 60, mode: "presentiel", objet: "" });
  const [erreur, setErreur] = useState("");
  const [busy, setBusy] = useState(false);
  const [crOuvert, setCrOuvert] = useState(null); // id de la séance dont on rédige le compte rendu
  const [crTexte, setCrTexte] = useState("");

  const now = maintenant();
  const aVenir = seances.filter((s) => s.statut === "prevue" && s.debut >= now).sort((a, b) => a.debut.localeCompare(b.debut));
  const aCloturer = seances.filter((s) => s.statut === "prevue" && s.debut < now);
  const passees = seances.filter((s) => s.statut !== "prevue");

  const planifier = async (e) => {
    e.preventDefault();
    if (!form.jour) return setErreur("Choisissez le jour de la séance.");
    setErreur("");
    setBusy(true);
    try {
      const created = await addSeance(client.id, { debut: `${form.jour}T${form.heure}`, duree_min: Number(form.duree_min), mode: form.mode, objet: form.objet.trim() });
      setSeances((prev) => [created, ...prev]);
      setForm({ ...form, jour: "", objet: "" });
      onClientChange();
    } catch (err) {
      setErreur(err.message);
    } finally {
      setBusy(false);
    }
  };
  const changer = async (s, patch) => {
    try {
      const upd = await updateSeance(s.id, patch);
      setSeances((prev) => prev.map((x) => (x.id === s.id ? upd : x)));
      onClientChange();
      return true;
    } catch (err) {
      setErreur(err.message);
      return false;
    }
  };
  const cloturer = async (s) => {
    if (await changer(s, { statut: "faite", compte_rendu: crTexte.trim() })) setCrOuvert(null);
  };
  const supprimer = async (s) => {
    if (!window.confirm("Supprimer cette séance ?")) return;
    await removeSeance(s.id);
    setSeances((prev) => prev.filter((x) => x.id !== s.id));
    onClientChange();
  };

  // Fonction de rendu (pas un composant) : la zone de compte rendu garde le focus pendant la frappe.
  const ligneSeance = (s) => {
    const enRedaction = crOuvert === s.id;
    return (
      <Carte key={s.id} style={{ padding: 14 }} accent={s.statut === "prevue" && s.debut < now ? "rgba(226,113,29,0.4)" : undefined}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: TOKENS.paper }}>{fmtSeance(s.debut)}</div>
            <div style={{ marginTop: 6 }}>
              <Puce color={MUTED}>{MODES[s.mode]}</Puce>
              <Puce color={MUTED}>{DUREES[s.duree_min] || `${s.duree_min} min`}</Puce>
              {s.statut === "faite" && <Puce color={TOKENS.sageText} fond="rgba(107,143,113,0.14)">Faite</Puce>}
              {s.statut === "annulee" && <Puce color={TOKENS.clayText} fond="rgba(180,101,74,0.15)">Annulée</Puce>}
            </div>
            {s.objet && <div style={{ fontSize: 13, color: TOKENS.paper, marginTop: 6 }}>{s.objet}</div>}
            {s.compte_rendu && !enRedaction && (
              <div style={{ fontSize: 13, color: MUTED, marginTop: 8, lineHeight: 1.5, whiteSpace: "pre-wrap", borderLeft: `2px solid ${TOKENS.sage}`, paddingLeft: 10 }}>{s.compte_rendu}</div>
            )}
          </div>
          <button onClick={() => supprimer(s)} aria-label="Supprimer la séance" style={{ ...ghostIconBtn, fontSize: 13 }}>
            ✕
          </button>
        </div>
        {enRedaction ? (
          <div style={{ marginTop: 10 }}>
            <textarea aria-label="Compte rendu de la séance" value={crTexte} onChange={(e) => setCrTexte(e.target.value)} rows={5} placeholder="Ce qui a été vu, les décisions prises, les prochaines étapes… (visible par le client)" style={zone} />
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button onClick={() => cloturer(s)} style={{ ...primaryBtn(TOKENS.sage), fontSize: 12.5, padding: "8px 14px" }}>
                Enregistrer : séance faite
              </button>
              <button onClick={() => setCrOuvert(null)} style={{ ...ghostIconBtn, fontSize: 12.5 }}>
                Annuler
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            {s.statut === "prevue" && (
              <>
                <button
                  onClick={() => {
                    setCrOuvert(s.id);
                    setCrTexte(s.compte_rendu || "");
                  }}
                  style={{ ...secondaryBtn, fontSize: 12, padding: "7px 12px", color: TOKENS.sageText }}
                >
                  ✓ Séance faite + compte rendu
                </button>
                <button onClick={() => changer(s, { statut: "annulee" })} style={{ ...secondaryBtn, fontSize: 12, padding: "7px 12px" }}>
                  Annulée
                </button>
              </>
            )}
            {s.statut === "faite" && (
              <button
                onClick={() => {
                  setCrOuvert(s.id);
                  setCrTexte(s.compte_rendu || "");
                }}
                style={{ ...secondaryBtn, fontSize: 12, padding: "7px 12px" }}
              >
                Modifier le compte rendu
              </button>
            )}
            {s.statut === "annulee" && (
              <button onClick={() => changer(s, { statut: "prevue" })} style={{ ...secondaryBtn, fontSize: 12, padding: "7px 12px" }}>
                Remettre au programme
              </button>
            )}
          </div>
        )}
      </Carte>
    );
  };

  return (
    <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 24, alignItems: "start" }}>
      <Carte accent="rgba(226,113,29,0.3)">
        <form onSubmit={planifier}>
          <Libelle>Planifier une séance</Libelle>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
            <label style={{ fontSize: 12, color: MUTED }}>
              Jour
              <input type="date" value={form.jour} onChange={(e) => setForm({ ...form, jour: e.target.value })} style={{ ...champ, marginTop: 4, colorScheme: "dark" }} />
            </label>
            <label style={{ fontSize: 12, color: MUTED }}>
              Heure
              <input type="time" value={form.heure} onChange={(e) => setForm({ ...form, heure: e.target.value })} style={{ ...champ, marginTop: 4, colorScheme: "dark" }} />
            </label>
            <label style={{ fontSize: 12, color: MUTED }}>
              Durée
              <select value={form.duree_min} onChange={(e) => setForm({ ...form, duree_min: e.target.value })} style={{ ...champ, marginTop: 4 }}>
                {Object.entries(DUREES).map(([d, label]) => (
                  <option key={d} value={d}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ fontSize: 12, color: MUTED }}>
              Mode
              <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} style={{ ...champ, marginTop: 4 }}>
                {Object.entries(MODES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <input aria-label="Objet de la séance" value={form.objet} onChange={(e) => setForm({ ...form, objet: e.target.value })} placeholder="Objet : ex. point sur la trésorerie" style={{ ...champ, marginBottom: 10 }} />
          <Erreur texte={erreur} />
          <button type="submit" disabled={busy} style={{ ...primaryBtn(), width: "100%", opacity: busy ? 0.6 : 1 }}>
            {busy ? "…" : "Planifier"}
          </button>
          <div style={{ fontSize: 11.5, color: MUTED, marginTop: 10, lineHeight: 1.45 }}>
            Heure d'Abidjan. La prochaine séance s'affiche dans l'espace de {client.nom.split(" ")[0]}.
          </div>
        </form>
      </Carte>

      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {aCloturer.length > 0 && (
          <div>
            <Libelle color={TOKENS.ember}>À clôturer · {aCloturer.length}</Libelle>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {aCloturer.map((s) => ligneSeance(s))}
            </div>
          </div>
        )}
        <div>
          <Libelle>À venir · {aVenir.length}</Libelle>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {aVenir.length === 0 && <EmptyState text="Aucune séance programmée." />}
            {aVenir.map((s) => (
              ligneSeance(s)
            ))}
          </div>
        </div>
        {passees.length > 0 && (
          <div>
            <Libelle>Historique · {passees.length}</Libelle>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {passees.map((s) => ligneSeance(s))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
