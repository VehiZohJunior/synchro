// Petits éléments d'écran de « Ma comptabilité ».
import { useState } from "react";
import { TOKENS, secondaryBtn } from "../../styles/tokens";
import { PAPIER, GRIS, BORD, CHAMP, ETIQ, fmtF } from "./styles";

/** Choix en pastilles (un seul choix). */
export function Puces({ options, valeur, onChange, label, couleur = TOKENS.ember }) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {options.map((o) => {
        const k = o.key ?? o;
        const on = valeur === k;
        return (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(k)}
            style={{ minHeight: 38, padding: "6px 12px", borderRadius: 99, border: on ? `2px solid ${couleur}` : BORD, background: on ? "rgba(255,255,255,0.08)" : "transparent", color: on ? PAPIER : GRIS, fontWeight: on ? 700 : 500, fontSize: 13.5, cursor: "pointer", fontFamily: "'Inter', sans-serif" }}
          >
            {o.label ?? o}
          </button>
        );
      })}
    </div>
  );
}

/** Champ de montant en FCFA (clavier numérique sur téléphone). */
export function ChampMontant({ id, label, valeur, onChange, autoFocus }) {
  return (
    <div>
      <label htmlFor={id} style={ETIQ}>
        {label}
      </label>
      <input id={id} inputMode="numeric" autoComplete="off" autoFocus={autoFocus} value={valeur} onChange={(e) => onChange(e.target.value)} placeholder="0" style={{ ...CHAMP, fontSize: 20, fontWeight: 700 }} />
    </div>
  );
}

export function Champ({ id, label, valeur, onChange, type = "text", placeholder, max = 160 }) {
  return (
    <div>
      <label htmlFor={id} style={ETIQ}>
        {label}
      </label>
      <input id={id} type={type} value={valeur} maxLength={type === "text" ? max : undefined} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} style={{ ...CHAMP, colorScheme: "dark" }} />
    </div>
  );
}

/** État de l'enregistrement (enregistré, envoi, sans réseau, erreur). */
export function StatutCompta({ c }) {
  const [texte, couleur] =
    c.statut === "erreur"
      ? [c.erreur, TOKENS.clayText]
      : c.statut === "hors-ligne"
        ? ["Sans réseau : gardé sur cet appareil, envoi automatique au retour du réseau", TOKENS.ember]
        : c.statut === "envoi"
          ? ["Enregistrement…", GRIS]
          : ["Enregistré ✓", TOKENS.sageText];
  return (
    <div role="status" aria-live="polite" style={{ fontSize: 12.5, color: couleur, fontWeight: 600, minHeight: 18, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
      <span>{texte}</span>
      {c.statut === "erreur" && (
        <button type="button" onClick={c.reessayer} style={{ ...secondaryBtn, padding: "4px 10px", fontSize: 12 }}>
          Réessayer
        </button>
      )}
    </div>
  );
}

// Lueur d'angle colorée selon la couleur du chiffre (effet premium, comme l'accueil).
const GLOW_TUILE = { "#86AD8C": "134,173,140", "#D9856A": "217,133,106", "#E2711D": "226,113,29", "#F6F4EF": "246,244,239" };

/** Tuile chiffre premium (entrées, sorties, résultat, totaux…). */
export function Tuile({ label, valeur, couleur = PAPIER, fond, signe = false, petit = false }) {
  const txt = valeur === null || valeur === undefined ? "—" : `${signe && valeur > 0 ? "+ " : signe && valeur < 0 ? "− " : ""}${fmtF(signe ? Math.abs(valeur) : valeur)}`;
  const rgb = GLOW_TUILE[couleur];
  const fondTuile = fond || `${rgb ? `radial-gradient(130px 90px at 90% -25%, rgba(${rgb},0.20), transparent 70%), ` : ""}linear-gradient(152deg, #283029, #1E2421)`;
  return (
    <div
      style={{
        borderRadius: 14,
        padding: "11px 13px",
        background: fondTuile,
        border: "1px solid rgba(255,255,255,0.08)",
        boxShadow: "0 10px 24px rgba(0,0,0,0.20), inset 0 1px 0 rgba(255,255,255,0.07)",
        minWidth: 0,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div style={{ fontSize: 11, color: GRIS, fontWeight: 600, lineHeight: 1.25 }}>{label}</div>
      <div
        style={{
          fontSize: petit ? "clamp(13px, 3.8vw, 16px)" : "clamp(15px, 4.4vw, 20px)",
          fontWeight: 700,
          color: couleur,
          fontVariantNumeric: "tabular-nums",
          whiteSpace: "nowrap",
          marginTop: "auto",
          paddingTop: 4,
        }}
      >
        {txt}
      </div>
    </div>
  );
}

/** Bouton de suppression avec confirmation. */
export function BoutonSupprimer({ onConfirmer, texte = "Supprimer" }) {
  const [confirme, setConfirme] = useState(false);
  if (!confirme)
    return (
      <button type="button" onClick={() => setConfirme(true)} style={{ ...secondaryBtn, padding: "8px 12px", fontSize: 13, color: TOKENS.clayText }}>
        {texte}
      </button>
    );
  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <span style={{ fontSize: 13, color: TOKENS.clayText }}>Vraiment ?</span>
      <button type="button" onClick={onConfirmer} style={{ ...secondaryBtn, padding: "8px 12px", fontSize: 13, color: TOKENS.clayText, borderColor: TOKENS.clayText }}>
        Oui, supprimer
      </button>
      <button type="button" onClick={() => setConfirme(false)} style={{ ...secondaryBtn, padding: "8px 12px", fontSize: 13 }}>
        Non
      </button>
    </span>
  );
}

export function Erreur({ texte }) {
  return texte ? (
    <div role="alert" style={{ color: TOKENS.clayText, fontSize: 13.5, fontWeight: 600 }}>
      {texte}
    </div>
  ) : null;
}
