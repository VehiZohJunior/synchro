// Fiche outil d'un module : une vraie feuille de papier, à l'écran comme à l'impression.
// Le bouton « Imprimer » n'envoie à l'imprimante que cette feuille (voir index.css, @media print).
// Avec « saisie », la feuille est imprimée remplie (lignes, formulaires, blancs, cellules, cases cochées).
import { useEffect, useState } from "react";
import { TOKENS, secondaryBtn } from "../../styles/tokens";
import { calculerTableau, calculerGrille, cleCellule, remplirBlancs, trierLignes, typeColonne, typeChamp, lireNombre } from "../../../shared/fiches.js";
import { fmtNombre } from "./ui";

const ENCRE = TOKENS.ink;
const TRAIT = "1px solid rgba(28,35,33,0.35)";
const GRIS = "rgba(28,35,33,0.62)";

// Copie un message de relance, à coller ensuite dans WhatsApp ou un SMS.
function BoutonCopier({ texte }) {
  const [copie, setCopie] = useState(false);
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(true);
      window.setTimeout(() => setCopie(false), 2000);
    } catch {
      setCopie(false);
    }
  };
  return (
    <button className="synchro-pas-imprime" onClick={copier} style={{ marginTop: 6, background: "transparent", border: TRAIT, borderRadius: 6, padding: "4px 10px", fontSize: 12, color: ENCRE, cursor: "pointer", fontFamily: "'Inter', sans-serif" }}>
      {copie ? "Copié ✓" : "Copier le message"}
    </button>
  );
}

const afficher = (v, type) => {
  if (v === null || v === undefined || v === "") return "";
  if (v === "oui") return "✓";
  if (typeof v === "number") return fmtNombre(v);
  if (type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v.split("-").reverse().join("/");
  if (type === "nombre" && lireNombre(v) !== null) return fmtNombre(lireNombre(v));
  return String(v);
};

/** La feuille elle-même (sans bouton), vide ou remplie. */
export function FeuilleFiche({ mod, fiche, nom, saisie, impression = false }) {
  const doc = saisie?.document || {};
  const blancs = doc.blancs || {};
  const lignesTableau = trierLignes(fiche, (saisie?.lignes || []).filter((l) => l.partie === "ligne"));
  const exemplaires = (saisie?.lignes || []).filter((l) => l.partie === "exemplaire").sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  const calc = fiche.colonnes ? calculerTableau(fiche.colonnes, lignesTableau) : null;
  const grille = fiche.grille ? calculerGrille(fiche.grille, doc.cellules || {}) : null;
  const cochees = new Set(doc.cochees || []);
  const nbVides = fiche.colonnes ? (saisie ? Math.max(3, fiche.lignes - lignesTableau.length) : fiche.lignes) : 0;
  const nbFormulairesVides = fiche.champs ? Math.max(exemplaires.length ? 0 : 1, fiche.exemplaires - exemplaires.length) : 0;

  return (
    <div
      className={impression ? "synchro-impression" : undefined}
      style={{ background: TOKENS.paper, color: ENCRE, borderRadius: 6, padding: "26px 28px", fontFamily: "'Inter', sans-serif", boxShadow: "0 8px 24px rgba(0,0,0,0.35)" }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", color: GRIS, fontWeight: 700, borderBottom: `2px solid ${ENCRE}`, paddingBottom: 8 }}>
        <span>SYNCHRO · Module {mod.numero} — {mod.titre}</span>
        {nom && <span>{nom}</span>}
      </div>
      <h3 style={{ fontFamily: "'Fraunces', serif", fontSize: 24, fontWeight: 600, margin: "16px 0 6px" }}>{fiche.titre}</h3>
      <p style={{ fontSize: 13, color: GRIS, margin: "0 0 18px", lineHeight: 1.5 }}>{fiche.consigne}</p>

      {fiche.colonnes && (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
            <thead>
              <tr>
                {fiche.colonnes.map((c) => (
                  <th key={c} style={{ border: TRAIT, padding: "6px 6px", textAlign: "left", background: "rgba(28,35,33,0.06)", fontWeight: 700 }}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lignesTableau.map((l, i) => (
                <tr key={l.id}>
                  {fiche.colonnes.map((c) => (
                    <td key={c} style={{ border: TRAIT, height: 26, padding: "4px 6px" }}>
                      {afficher(calc.calculees[c] ? calc.parLigne[i][c] : l.valeurs?.[c], typeColonne(c, calc.calculees))}
                    </td>
                  ))}
                </tr>
              ))}
              {Array.from({ length: nbVides }, (_, i) => (
                <tr key={`vide-${i}`}>
                  {fiche.colonnes.map((c) => (
                    <td key={c} style={{ border: TRAIT, height: 26 }} />
                  ))}
                </tr>
              ))}
              {saisie && Object.keys(calc.totaux).length > 0 && (
                <tr>
                  {fiche.colonnes.map((c, i) => (
                    <td key={c} style={{ border: TRAIT, padding: "4px 6px", fontWeight: 700, background: "rgba(28,35,33,0.04)" }}>
                      {c in calc.totaux ? fmtNombre(calc.totaux[c]) : i === 0 ? "Total" : ""}
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {fiche.champs && (
        <>
          {exemplaires.map((ex, n) => (
            <div key={ex.id} style={{ border: TRAIT, borderStyle: "dashed", borderRadius: 4, padding: "12px 14px", marginBottom: 12, breakInside: "avoid" }}>
              {fiche.exemplaires > 1 && <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 8 }}>{fiche.titre} n° {n + 1}</div>}
              {fiche.champs.map((c) => (
                <div key={c} style={{ display: "flex", gap: 8, alignItems: "flex-end", fontSize: 12.5, marginBottom: 9 }}>
                  <span style={{ whiteSpace: "nowrap" }}>{c} :</span>
                  <span style={{ flex: 1, borderBottom: "1px dotted rgba(28,35,33,0.6)", minHeight: 14, whiteSpace: "pre-wrap" }}>{afficher(ex.valeurs?.[c], typeChamp(c))}</span>
                </div>
              ))}
            </div>
          ))}
          {Array.from({ length: nbFormulairesVides }, (_, i) => (
            <div key={`vide-${i}`} style={{ border: TRAIT, borderStyle: "dashed", borderRadius: 4, padding: "12px 14px", marginBottom: 12, breakInside: "avoid" }}>
              {fiche.exemplaires > 1 && <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 8 }}>{fiche.titre} n° ……</div>}
              {fiche.champs.map((c) => (
                <div key={c} style={{ display: "flex", gap: 8, alignItems: "flex-end", fontSize: 12.5, marginBottom: 9 }}>
                  <span style={{ whiteSpace: "nowrap" }}>{c} :</span>
                  <span style={{ flex: 1, borderBottom: "1px dotted rgba(28,35,33,0.6)", height: 14 }} />
                </div>
              ))}
            </div>
          ))}
        </>
      )}

      {fiche.grille && (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
            <thead>
              <tr>
                <th style={{ border: TRAIT, padding: "6px", textAlign: "left", background: "rgba(28,35,33,0.06)", width: "38%" }} />
                {fiche.grille.colonnes.map((c) => (
                  <th key={c} style={{ border: TRAIT, padding: "6px", textAlign: "center", background: "rgba(28,35,33,0.06)", fontWeight: 700, width: `${62 / fiche.grille.colonnes.length}%` }}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {fiche.grille.lignes.map((l) =>
                l.section ? (
                  <tr key={l.libelle}>
                    <td colSpan={fiche.grille.colonnes.length + 1} style={{ border: TRAIT, padding: "6px", fontWeight: 700, textTransform: "uppercase", fontSize: 10.5, letterSpacing: 0.6, background: "rgba(28,35,33,0.04)" }}>
                      {l.libelle}
                    </td>
                  </tr>
                ) : (
                  <tr key={l.libelle}>
                    <td style={{ border: TRAIT, padding: "6px", fontWeight: l.fort ? 700 : 400, paddingLeft: l.fort ? 6 : 14 }}>{l.libelle}</td>
                    {fiche.grille.colonnes.map((c) => {
                      const k = cleCellule(l.libelle, c);
                      const v = saisie ? (k in grille.valeurs ? grille.valeurs[k] : doc.cellules?.[k]) : "";
                      return (
                        <td key={c} style={{ border: TRAIT, height: 26, padding: "4px 6px", textAlign: "center", fontWeight: l.fort ? 700 : 400 }}>
                          {afficher(v)}
                        </td>
                      );
                    })}
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>
      )}

      {fiche.messages &&
        fiche.messages.map((m, i) => {
          const texte = saisie ? remplirBlancs(m.texte, blancs, `m${i}`) : m.texte;
          return (
            <div key={m.titre} style={{ marginBottom: 14, breakInside: "avoid" }}>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>{m.titre}</div>
              <div style={{ fontSize: 13.5, lineHeight: 1.6, padding: "10px 14px", borderLeft: `3px solid ${ENCRE}`, background: "rgba(28,35,33,0.05)" }}>{texte}</div>
              {!saisie && <BoutonCopier texte={texte} />}
            </div>
          );
        })}

      {fiche.cases && (
        <div style={{ fontSize: 13.5, lineHeight: 1.9 }}>
          {fiche.cases.map((c, i) => (
            <div key={c} style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
              <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 13, height: 13, border: TRAIT, borderRadius: 2, flexShrink: 0, transform: "translateY(2px)", fontSize: 11, lineHeight: 1, fontWeight: 700 }}>
                {cochees.has(i) ? "✓" : ""}
              </span>
              <span>{c}</span>
            </div>
          ))}
        </div>
      )}

      {fiche.etapes && (
        <ol style={{ margin: fiche.grille || fiche.colonnes ? "16px 0 0" : 0, paddingLeft: 20, fontSize: 13.5, lineHeight: 2.1 }}>
          {fiche.etapes.map((e, i) => (
            <li key={e}>{saisie ? remplirBlancs(e, blancs, `e${i}`) : e}</li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Feuille vide avec son bouton « Imprimer ». */
export function FicheOutil({ mod, fiche, nom }) {
  const [impression, setImpression] = useState(false);
  useEffect(() => {
    if (!impression) return;
    window.print();
    setImpression(false);
  }, [impression]);

  return (
    <div>
      <FeuilleFiche mod={mod} fiche={fiche} nom={nom} impression={impression} />
      <button className="synchro-pas-imprime" onClick={() => setImpression(true)} style={{ ...secondaryBtn, fontSize: 12.5, marginTop: 10 }}>
        Imprimer cette fiche
      </button>
    </div>
  );
}
