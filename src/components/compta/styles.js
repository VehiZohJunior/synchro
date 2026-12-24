// Styles et petits outils partagés par les écrans de « Ma comptabilité » (pensés d'abord pour le téléphone).
import { TOKENS } from "../../styles/tokens";
import { lireNombre } from "../../../shared/fiches.js";
import { MOYENS } from "../../../shared/compta.js";

export const PAPIER = TOKENS.paper;
export const GRIS = "rgba(246,244,239,0.62)";
export const BORD = "1px solid rgba(255,255,255,0.12)";
export const VERT_TXT = TOKENS.sageText;
export const ROUGE_TXT = TOKENS.clayText;
export const ORANGE = TOKENS.ember;

export const CHAMP = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 13px",
  minHeight: 46,
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.16)",
  background: "rgba(255,255,255,0.05)",
  color: PAPIER,
  fontFamily: "'Inter', sans-serif",
  fontSize: 16,
  outline: "none",
};
export const ETIQ = { display: "block", fontSize: 13, color: GRIS, margin: "0 0 6px", fontWeight: 600 };
export const CARTE = { border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: "12px 14px", background: "rgba(255,255,255,0.035)", boxShadow: "0 6px 18px rgba(0,0,0,0.16)" };

/** 12 500 → « 12 500 » (sans décimales, espaces des milliers). */
export const fmtF = (n) => (n === null || n === undefined ? "—" : Math.round(n).toLocaleString("fr-FR"));
/** « 12 500 », « 12.500 », « 12500 F » → 12500, sinon null. */
export const lireMontant = (s) => {
  const n = lireNombre(String(s ?? ""));
  return n === null || n < 0 ? null : Math.round(n);
};
export const libelleMoyen = (k) => MOYENS.find((m) => m.key === k)?.label || "";
export const fmtJourCourt = (iso) => (iso ? new Date(iso + "T00:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
export const auteurTexte = (auteur, cote) => (auteur === "coach" ? (cote === "coach" ? "Ajouté par vous" : "Ajouté par votre consultant") : cote === "coach" ? "Ajouté par le client" : "");
