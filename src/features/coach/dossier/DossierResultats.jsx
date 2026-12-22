import { useState } from "react";
import { TOKENS, primaryBtn, secondaryBtn, ghostIconBtn } from "../../../styles/tokens";
import { EmptyState } from "../../../components/Shared";
import { addIndicateur, updateIndicateur, removeIndicateur, noterMesure, removeMesure } from "../../../lib/dossiersApi";
import { nouvelId } from "../../../lib/fichesStore";
import { RYTHMES, aMettreAJour, motPeriode } from "../../../../shared/reperes.js";
import { Carte, Libelle, Erreur, champ, MUTED, aujourdhui, fmtJour, fmtNombre } from "../../../components/suivi/ui";
import { Courbe, progressionIndicateur } from "../../../components/suivi/Courbe";

function CarteIndicateur({ ind, onMesure, onSupprimerMesure, onSupprimer, onRythme }) {
  const [date, setDate] = useState(aujourdhui());
  const [valeur, setValeur] = useState("");
  const [erreur, setErreur] = useState("");
  const { dernier, bon, ecart, progression } = progressionIndicateur(ind);

  const ajouter = async (e) => {
    e.preventDefault();
    if (valeur.trim() === "") return setErreur("Indiquez la valeur mesurée.");
    setErreur("");
    try {
      await onMesure(ind, { date, valeur: valeur.trim() });
      setValeur("");
    } catch (err) {
      setErreur(err.message);
    }
  };

  return (
    <Carte>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 15, color: TOKENS.paper }}>{ind.nom}</div>
          <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>Objectif : {ind.sens === "hausse" ? "augmenter" : "réduire"}</div>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: MUTED, marginTop: 6 }}>
            Le client le note
            <select aria-label={`Rythme de ${ind.nom}`} value={ind.rythme || "mois"} onChange={(e) => onRythme(ind, e.target.value)} style={{ ...champ, width: "auto", padding: "4px 8px", fontSize: 12 }}>
              {RYTHMES.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label.toLowerCase()}
                </option>
              ))}
            </select>
          </label>
          {aMettreAJour(ind) && <div style={{ fontSize: 12, color: "#e3a44f", fontWeight: 700, marginTop: 4 }}>Rien de noté {motPeriode(ind.rythme)}</div>}
        </div>
        <button onClick={() => onSupprimer(ind)} aria-label={`Supprimer l'indicateur ${ind.nom}`} style={{ ...ghostIconBtn, fontSize: 13 }}>
          ✕
        </button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, margin: "12px 0" }}>
        <div>
          <div style={{ fontSize: 11, color: MUTED, textTransform: "uppercase" }}>Départ</div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, color: TOKENS.paper }}>{fmtNombre(ind.valeur_depart, ind.unite)}</div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: MUTED, textTransform: "uppercase" }}>Aujourd'hui</div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, color: ecart === 0 ? TOKENS.paper : bon ? TOKENS.sageText : TOKENS.clayText }}>{fmtNombre(dernier, ind.unite)}</div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: MUTED, textTransform: "uppercase" }}>Cible</div>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, color: TOKENS.paper }}>{fmtNombre(ind.valeur_cible, ind.unite)}</div>
        </div>
      </div>
      {progression !== null && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ height: 6, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
            <div style={{ width: `${progression}%`, height: "100%", background: TOKENS.sage }} />
          </div>
          <div style={{ fontSize: 11.5, color: MUTED, marginTop: 4 }}>{progression} % du chemin vers la cible</div>
        </div>
      )}
      <Courbe ind={ind} />
      {ind.mesures.length > 0 && (
        <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
          {[...ind.mesures].reverse().map((m) => (
            <div key={m.id} style={{ fontSize: 12.5, color: MUTED }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ minWidth: 120 }}>{fmtJour(m.date)}</span>
                <span style={{ fontFamily: "'JetBrains Mono', monospace", color: TOKENS.paper, flex: 1 }}>{fmtNombre(m.valeur, ind.unite)}</span>
                <span style={{ fontSize: 11.5, color: m.auteur === "client" ? TOKENS.sageText : MUTED }}>{m.auteur === "client" ? "noté par le client" : "noté par vous"}</span>
                <button onClick={() => onSupprimerMesure(ind, m)} aria-label="Supprimer cette mesure" style={{ ...ghostIconBtn, fontSize: 12 }}>
                  ✕
                </button>
              </div>
              {m.note && <div style={{ fontSize: 12, marginTop: 1, overflowWrap: "anywhere" }}>« {m.note} »</div>}
            </div>
          ))}
        </div>
      )}
      <form onSubmit={ajouter} style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        <input type="date" aria-label="Date de la mesure" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...champ, width: 150, colorScheme: "dark", padding: "8px 10px" }} />
        <input inputMode="decimal" aria-label="Valeur mesurée" value={valeur} onChange={(e) => setValeur(e.target.value)} placeholder={`Valeur${ind.unite ? ` (${ind.unite})` : ""}`} style={{ ...champ, flex: 1, width: "auto", minWidth: 110, padding: "8px 10px" }} />
        <button type="submit" style={{ ...secondaryBtn, fontSize: 12.5, padding: "8px 14px" }}>
          + Mesure
        </button>
      </form>
      <Erreur texte={erreur} />
    </Carte>
  );
}

const vide = { nom: "", unite: "", sens: "hausse", valeur_depart: "", valeur_cible: "", rythme: "mois" };

export function DossierResultats({ client, indicateurs, setIndicateurs }) {
  const [form, setForm] = useState(vide);
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState("");

  const creer = async (e) => {
    e.preventDefault();
    if (!form.nom.trim() || form.valeur_depart === "") return setErreur("Le nom et la valeur de départ sont obligatoires.");
    setErreur("");
    try {
      const created = await addIndicateur(client.id, { ...form, nom: form.nom.trim(), valeur_cible: form.valeur_cible === "" ? null : form.valeur_cible });
      setIndicateurs((prev) => [...prev, created]);
      setForm(vide);
      setOuvert(false);
    } catch (err) {
      setErreur(err.message);
    }
  };
  const mesurer = async (ind, mesure) => {
    // Un seul chiffre par jour : celui qui existait à cette date est remplacé.
    const { mesure: notee, remplaces } = await noterMesure(nouvelId(), { ...mesure, indicateur_id: ind.id });
    setIndicateurs((prev) => prev.map((i) => (i.id === ind.id ? { ...i, mesures: [...i.mesures.filter((x) => !remplaces.includes(x.id)), notee].sort((a, b) => a.date.localeCompare(b.date)) } : i)));
  };
  const changerRythme = async (ind, rythme) => {
    try {
      const upd = await updateIndicateur(ind.id, { rythme });
      setIndicateurs((prev) => prev.map((i) => (i.id === ind.id ? { ...i, rythme: upd.rythme } : i)));
    } catch (e) {
      window.alert(e.message || "Le rythme n'a pas pu être changé.");
    }
  };
  const supprimerMesure = async (ind, m) => {
    await removeMesure(m.id);
    setIndicateurs((prev) => prev.map((i) => (i.id === ind.id ? { ...i, mesures: i.mesures.filter((x) => x.id !== m.id) } : i)));
  };
  const supprimer = async (ind) => {
    if (!window.confirm(`Supprimer l'indicateur « ${ind.nom} » et toutes ses mesures ?`)) return;
    await removeIndicateur(ind.id);
    setIndicateurs((prev) => prev.filter((i) => i.id !== ind.id));
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <div style={{ fontSize: 13.5, color: MUTED, maxWidth: 560, lineHeight: 1.5 }}>
          Choisissez quelques repères chiffrés et mesurez-les au départ. Ensuite, le client note lui-même ses chiffres depuis son espace, au rythme choisi ; vous pouvez aussi les noter. Exemples : écart de caisse, délai de livraison, chiffre d'affaires mensuel, heures perdues par semaine.
        </div>
        {!ouvert && (
          <button onClick={() => setOuvert(true)} style={primaryBtn()}>
            + Nouvel indicateur
          </button>
        )}
      </div>
      {ouvert && (
        <Carte style={{ marginBottom: 20 }} accent="rgba(226,113,29,0.35)">
          <form onSubmit={creer}>
            <Libelle>Nouvel indicateur</Libelle>
            <div className="synchro-grid-3" style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 10, marginBottom: 10 }}>
              <label style={{ fontSize: 12, color: MUTED }}>
                Nom
                <input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} placeholder="Ex : Écart de caisse mensuel" style={{ ...champ, marginTop: 4 }} />
              </label>
              <label style={{ fontSize: 12, color: MUTED }}>
                Unité
                <input value={form.unite} onChange={(e) => setForm({ ...form, unite: e.target.value })} placeholder="FCFA, jours, %…" style={{ ...champ, marginTop: 4 }} />
              </label>
              <label style={{ fontSize: 12, color: MUTED }}>
                Objectif
                <select value={form.sens} onChange={(e) => setForm({ ...form, sens: e.target.value })} style={{ ...champ, marginTop: 4 }}>
                  <option value="hausse">Augmenter</option>
                  <option value="baisse">Réduire</option>
                </select>
              </label>
              <label style={{ fontSize: 12, color: MUTED }}>
                Valeur de départ
                <input inputMode="decimal" value={form.valeur_depart} onChange={(e) => setForm({ ...form, valeur_depart: e.target.value })} style={{ ...champ, marginTop: 4 }} />
              </label>
              <label style={{ fontSize: 12, color: MUTED }}>
                Cible (facultatif)
                <input inputMode="decimal" value={form.valeur_cible} onChange={(e) => setForm({ ...form, valeur_cible: e.target.value })} style={{ ...champ, marginTop: 4 }} />
              </label>
              <label style={{ fontSize: 12, color: MUTED }}>
                Le client le note
                <select value={form.rythme} onChange={(e) => setForm({ ...form, rythme: e.target.value })} style={{ ...champ, marginTop: 4 }}>
                  {RYTHMES.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Erreur texte={erreur} />
            <div style={{ display: "flex", gap: 10 }}>
              <button type="submit" style={primaryBtn()}>
                Créer l'indicateur
              </button>
              <button type="button" onClick={() => setOuvert(false)} style={{ ...ghostIconBtn, fontSize: 13 }}>
                Fermer
              </button>
            </div>
          </form>
        </Carte>
      )}
      {indicateurs.length === 0 ? (
        <EmptyState text="Aucun indicateur pour le moment." />
      ) : (
        <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 16, alignItems: "start" }}>
          {indicateurs.map((ind) => (
            <CarteIndicateur key={ind.id} ind={ind} onMesure={mesurer} onSupprimerMesure={supprimerMesure} onSupprimer={supprimer} onRythme={changerRythme} />
          ))}
        </div>
      )}
    </div>
  );
}
