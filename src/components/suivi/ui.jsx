// Briques communes aux écrans du dossier client (console du cabinet).
import { createContext, useContext } from "react";
import { TOKENS, inputStyle, primaryBtn, primaryBtnVerre } from "../../styles/tokens";
import { CARTE as CARTE_COMPTA } from "../compta/styles";

// Vrai seulement dans la VRAIE vue client (Mon espace perso), jamais dans la tour de contrôle
// ni dans l'aperçu du consultant : les cartes et boutons y prennent alors l'habillage « verre ».
export const VerreContext = createContext(false);

// Renvoie le style du bouton principal adapté au contexte : « verre » dans l'espace client,
// plein (identique à aujourd'hui) partout ailleurs. S'utilise comme primaryBtn : btnP(couleur).
export function useBoutonPrincipal() {
  const verre = useContext(VerreContext);
  return verre ? primaryBtnVerre : primaryBtn;
}

// Style de carte de la comptabilité adapté au contexte : « verre » (reflet + liseré) dans l'espace
// client, carte sombre d'origine partout ailleurs. S'utilise en remplaçant l'import CARTE.
export function useCarteCompta() {
  const verre = useContext(VerreContext);
  if (!verre) return CARTE_COMPTA;
  return {
    ...CARTE_COMPTA,
    border: "1px solid rgba(255,255,255,0.18)",
    background: "linear-gradient(152deg, rgba(255,255,255,0.12), rgba(255,255,255,0.04))",
    boxShadow: "0 12px 30px rgba(0,0,0,0.26), inset 0 1px 0 rgba(255,255,255,0.28)",
  };
}
import { DOMAINES, OFFRE_LEADERSHIP } from "../../features/site/contenu";

export const DOMAINES_DOSSIER = [...DOMAINES, { key: OFFRE_LEADERSHIP.key || "leadership", titre: "Leadership" }];
export const LIBELLE_DOMAINE = Object.fromEntries(DOMAINES_DOSSIER.map((d) => [d.key, d.titre]));
export const LIBELLE_PROFIL = { entreprise: "Entreprise", solo: "Entrepreneur solo" };

export const MUTED = "rgba(246,244,239,0.62)";
export const LIGNE = "1px solid rgba(255,255,255,0.08)";

export const champ = { ...inputStyle, width: "100%", flex: "none", boxSizing: "border-box" };
export const zone = { ...champ, resize: "vertical", fontFamily: "'Inter', sans-serif", lineHeight: 1.5 };

// Date du jour à Abidjan (UTC+0) au format AAAA-MM-JJ.
export const aujourdhui = () => new Date().toISOString().slice(0, 10);

export function fmtJour(iso) {
  if (!iso) return "";
  return new Date(iso.slice(0, 10) + "T00:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
export function fmtSeance(debut) {
  const t = new Date(debut + ":00Z").toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}
export function fmtNombre(n, unite = "") {
  if (n === null || n === undefined) return "—";
  return `${Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 2 })}${unite ? ` ${unite}` : ""}`;
}

export function Libelle({ children, color = MUTED, style }) {
  return <div style={{ fontSize: 11.5, color, textTransform: "uppercase", letterSpacing: 0.6, fontWeight: 700, marginBottom: 8, ...style }}>{children}</div>;
}

export function Carte({ children, style, accent }) {
  const verre = useContext(VerreContext);
  // En « verre » : fond translucide clair + reflet net sur le bord haut + ombre douce (aspect
  // verre dépoli), sans flou coûteux pour rester fluide au défilement sur tous les téléphones.
  const base = verre
    ? {
        background: "linear-gradient(152deg, rgba(255,255,255,0.12), rgba(255,255,255,0.04))",
        border: accent ? `1px solid ${accent}` : "1px solid rgba(255,255,255,0.18)",
        boxShadow: "0 12px 30px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.28)",
      }
    : {
        background: "linear-gradient(152deg, #283029, #1E2421)",
        border: accent ? `1px solid ${accent}` : "1px solid rgba(255,255,255,0.08)",
        boxShadow: "0 8px 22px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.05)",
      };
  return (
    <div style={{ padding: 16, borderRadius: 16, ...base, ...style }}>
      {children}
    </div>
  );
}

export function Puce({ children, color = TOKENS.sand, fond = "rgba(255,255,255,0.06)" }) {
  return (
    <span style={{ display: "inline-block", fontSize: 11.5, fontWeight: 600, padding: "3px 9px", borderRadius: 999, background: fond, color, marginRight: 6, marginBottom: 4, whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

export function ProfilPuce({ profil }) {
  return profil === "entreprise" ? <Puce color={TOKENS.ember} fond="rgba(226,113,29,0.12)">Entreprise</Puce> : <Puce color={TOKENS.sageText} fond="rgba(107,143,113,0.14)">Entrepreneur solo</Puce>;
}

// Choix multiple de domaines sous forme de pastilles cliquables.
export function ChoixDomaines({ valeur, onChange }) {
  const basculer = (k) => onChange(valeur.includes(k) ? valeur.filter((x) => x !== k) : [...valeur, k]);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {DOMAINES_DOSSIER.map((d) => {
        const actif = valeur.includes(d.key);
        return (
          <button
            key={d.key}
            type="button"
            aria-pressed={actif}
            onClick={() => basculer(d.key)}
            style={{
              padding: "7px 12px",
              borderRadius: 999,
              border: actif ? `1px solid ${TOKENS.ember}` : "1px solid rgba(255,255,255,0.14)",
              background: actif ? "rgba(226,113,29,0.14)" : "transparent",
              color: actif ? TOKENS.ember : TOKENS.paper,
              fontSize: 12.5,
              fontWeight: 600,
              cursor: "pointer",
              fontFamily: "'Inter', sans-serif",
            }}
          >
            {d.titre}
          </button>
        );
      })}
    </div>
  );
}

// Onglets internes au dossier.
export function Onglets({ items, actif, onChange }) {
  return (
    <div role="tablist" style={{ display: "flex", gap: 4, flexWrap: "wrap", borderBottom: LIGNE, marginBottom: 22 }}>
      {items.map((it) => {
        const on = it.key === actif;
        return (
          <button
            key={it.key}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(it.key)}
            style={{
              padding: "10px 14px",
              border: "none",
              borderBottom: on ? `2px solid ${TOKENS.ember}` : "2px solid transparent",
              background: "transparent",
              color: on ? TOKENS.paper : MUTED,
              fontWeight: on ? 700 : 600,
              fontSize: 13.5,
              cursor: "pointer",
              fontFamily: "'Inter', sans-serif",
              marginBottom: -1,
            }}
          >
            {it.label}
            {it.compte ? <span style={{ marginLeft: 6, fontSize: 11.5, color: TOKENS.ember }}>{it.compte}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

// Niveau à bulle : la note 1 à 5 d'un domaine, dans l'esprit du site du cabinet.
// « avant » (facultatif) montre la position du diagnostic initial en pointillés.
export function Niveau({ note, avant, label }) {
  const pos = (n) => ((n - 1) / 4) * 100;
  const couleur = note >= 4 ? TOKENS.sage : note === 3 ? TOKENS.ember : TOKENS.clay;
  return (
    <div role="img" aria-label={`${label} : ${note ? `${note} sur 5` : "non évalué"}${avant ? `, au départ ${avant} sur 5` : ""}`} style={{ position: "relative", height: 22, margin: "4px 11px" }}>
      <div style={{ position: "absolute", inset: "7px -11px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.03)" }} />
      {[1, 2, 3, 4, 5].map((n) => (
        <div key={n} style={{ position: "absolute", left: `${pos(n)}%`, top: 4, width: 1, height: 14, background: "rgba(255,255,255,0.12)" }} />
      ))}
      {avant && avant !== note && (
        <div title={`Au départ : ${avant}/5`} style={{ position: "absolute", left: `calc(${pos(avant)}% - 8px)`, top: 3, width: 16, height: 16, borderRadius: "50%", border: `1.5px dashed ${MUTED}` }} />
      )}
      {note ? <div style={{ position: "absolute", left: `calc(${pos(note)}% - 8px)`, top: 3, width: 16, height: 16, borderRadius: "50%", background: couleur, boxShadow: `0 0 0 3px rgba(0,0,0,0.25)` }} /> : null}
    </div>
  );
}

export function Erreur({ texte }) {
  if (!texte) return null;
  return (
    <div role="alert" style={{ color: TOKENS.clayText, fontSize: 12.5, margin: "8px 0" }}>
      {texte}
    </div>
  );
}

// Lecture « domaine par domaine » d'une série de diagnostics : un questionnaire de module ne note
// qu'un seul domaine, donc on prend pour chaque domaine sa première note (avant) et sa dernière (aujourd'hui).
export function vueParDomaine(diagnostics) {
  const tries = [...diagnostics].sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at));
  const parDomaine = {};
  for (const d of tries)
    for (const [k, e] of Object.entries(d.evaluations || {})) {
      if (!parDomaine[k]) parDomaine[k] = { key: k, note: null, avant: null, notes: 0 };
      if (Number.isInteger(e?.note)) {
        const x = parDomaine[k];
        if (x.notes === 0) x.avant = e.note;
        x.note = e.note;
        x.notes += 1;
      }
    }
  const domaines = Object.values(parDomaine).map((x) => ({ key: x.key, note: x.note, avant: x.notes > 1 ? x.avant : null }));
  return { tries, domaines, debut: tries[0], fin: tries[tries.length - 1], comparer: domaines.some((x) => x.avant !== null) };
}
