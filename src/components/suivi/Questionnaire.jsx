// Questionnaire d'un module : formulaire (consultant) et relecture des réponses (consultant et client).
import { useState } from "react";
import { TOKENS, secondaryBtn, ghostIconBtn } from "../../styles/tokens";
import { moduleParCle, questionsPour, noterQuestionnaire } from "../../../shared/modules.js";
import { Carte, Libelle, Erreur, champ, MUTED, aujourdhui, useBoutonPrincipal } from "./ui";

const LIBELLE_REPONSE = { oui: "Oui", parfois: "Parfois", non: "Non" };

// Relecture des réponses d'un questionnaire de module, sous la note du diagnostic.
export function ReponsesQuestionnaire({ d, profil, pourClient = false }) {
  const [ouvert, setOuvert] = useState(false);
  const mod = d.module ? moduleParCle(d.module) : null;
  if (!mod || !d.reponses || !Object.keys(d.reponses).length) return null;
  const qs = questionsPour(mod, profil || "solo").filter((q) => d.reponses[q.key]);
  return (
    <div style={{ marginTop: 10 }}>
      <button onClick={() => setOuvert(!ouvert)} aria-expanded={ouvert} style={{ ...ghostIconBtn, fontSize: 12.5, padding: 0, color: pourClient ? TOKENS.sageText : TOKENS.ember }}>
        {ouvert ? "Masquer les réponses" : `Voir les ${qs.length} réponses`}
      </button>
      {ouvert && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
          {qs.map((q) => {
            const r = d.reponses[q.key];
            const couleur = r === q.bonne ? TOKENS.sageText : r === "parfois" ? TOKENS.ember : TOKENS.clayText;
            return (
              <div key={q.key} style={{ display: "flex", gap: 10, fontSize: 13, lineHeight: 1.45, color: TOKENS.paper }}>
                <span style={{ flex: 1 }}>{q.texte}</span>
                <strong style={{ color: couleur, whiteSpace: "nowrap" }}>{LIBELLE_REPONSE[r]}</strong>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Formulaire rempli par le consultant avec le client (en séance).
export function FormQuestionnaire({ mod, profil, onEnregistrer, onAnnuler }) {
  const btnP = useBoutonPrincipal();
  const qs = questionsPour(mod, profil);
  const [reponses, setReponses] = useState({});
  const [date, setDate] = useState(aujourdhui());
  const [partage, setPartage] = useState(true);
  const [erreur, setErreur] = useState("");
  const [busy, setBusy] = useState(false);
  const completes = qs.every((q) => reponses[q.key]);
  const apercu = completes ? noterQuestionnaire(mod, profil, reponses) : null;

  const enregistrer = async () => {
    if (!completes) return setErreur("Répondez à toutes les questions.");
    setErreur("");
    setBusy(true);
    try {
      await onEnregistrer({ reponses, date, partage });
    } catch (e) {
      setErreur(e.message);
      setBusy(false);
    }
  };

  return (
    <Carte accent="rgba(226,113,29,0.35)">
      <Libelle color={TOKENS.ember}>Questionnaire · à remplir avec le client</Libelle>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 16 }}>
        {qs.map((q, i) => (
          <div key={q.key} style={{ paddingBottom: 12, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            <div id={`q-${q.key}`} style={{ fontSize: 14, color: TOKENS.paper, lineHeight: 1.45, marginBottom: 8 }}>
              {i + 1}. {q.texte}
            </div>
            <div role="radiogroup" aria-labelledby={`q-${q.key}`} style={{ display: "flex", gap: 6 }}>
              {["oui", "parfois", "non"].map((r) => {
                const on = reponses[q.key] === r;
                return (
                  <button
                    key={r}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setReponses((prev) => ({ ...prev, [q.key]: r }))}
                    style={{ ...secondaryBtn, flex: 1, maxWidth: 120, padding: "7px 0", fontSize: 12.5, borderColor: on ? TOKENS.ember : "rgba(255,255,255,0.15)", color: on ? TOKENS.ember : TOKENS.paper, background: on ? "rgba(226,113,29,0.14)" : "transparent" }}
                  >
                    {LIBELLE_REPONSE[r]}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 16, alignItems: "flex-end", flexWrap: "wrap", marginBottom: 12 }}>
        <label style={{ fontSize: 12, color: MUTED }}>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...champ, width: 170, marginTop: 4, colorScheme: "dark" }} />
        </label>
        <div aria-live="polite" style={{ fontSize: 13.5, color: apercu ? TOKENS.paper : MUTED }}>
          {apercu ? `${apercu.points} points sur ${apercu.max} (${apercu.pct} %) → note ${apercu.note}/5` : `${Object.keys(reponses).length} réponse(s) sur ${qs.length}`}
        </div>
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 10, margin: "4px 0 14px", fontSize: 13.5, color: TOKENS.paper, cursor: "pointer" }}>
        <input type="checkbox" checked={partage} onChange={(e) => setPartage(e.target.checked)} style={{ width: 18, height: 18, accentColor: TOKENS.ember }} />
        Partager le résultat avec le client (il le verra dans « Mon diagnostic »)
      </label>
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={enregistrer} disabled={busy} style={{ ...btnP(), opacity: busy || !completes ? 0.6 : 1 }}>
          {busy ? "…" : "Enregistrer le questionnaire"}
        </button>
        <button onClick={onAnnuler} style={{ ...ghostIconBtn, fontSize: 13 }}>
          Annuler
        </button>
      </div>
    </Carte>
  );
}
