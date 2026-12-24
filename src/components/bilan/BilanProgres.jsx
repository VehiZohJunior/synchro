// Bilan de progrès imprimable : même document pour le client et pour son consultant.
// On choisit la période (et, au besoin, la caisse et le mot du consultant), on voit la feuille,
// puis on l'imprime ou on l'enregistre en PDF avec la fonction d'impression du téléphone ou du PC.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { TOKENS, primaryBtn, secondaryBtn } from "../../styles/tokens";
import { http } from "../../lib/http";
import { MUTED, LIBELLE_DOMAINE, fmtJour, fmtNombre, zone } from "../suivi/ui";
import { fmtF } from "../compta/styles";
import { PERIODES_BILAN, bornesPeriode, calculerBilanProgres, debutDossier } from "../../../shared/bilan.js";
import { moduleParCle } from "../../../shared/modules.js";

const MAX_MOT = 1500;
const MOT_METEO = { bonne: "bonne", moyenne: "moyenne", difficile: "difficile" };

/** Bouton qui ouvre le bilan. `cote` = « client » ou « coach ». */
export function BoutonBilan({ clientId, cote, accent = TOKENS.sage, style }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOuvert(true)} style={{ ...secondaryBtn, minHeight: 44, ...style }}>
        Bilan de progrès
      </button>
      {ouvert && <PanneauBilan clientId={clientId} cote={cote} accent={accent} onFermer={() => setOuvert(false)} />}
    </>
  );
}

function PanneauBilan({ clientId, cote, accent, onFermer }) {
  const [d, setD] = useState(null);
  const [erreur, setErreur] = useState("");
  const [periode, setPeriode] = useState("debut");
  const [caisse, setCaisse] = useState(true);
  const [mot, setMot] = useState("");
  const [imprimer, setImprimer] = useState(false);

  useEffect(() => {
    http("GET", `/api/clients/${clientId}/bilan`)
      .then(setD)
      .catch((e) => setErreur(e.message || "Impossible de préparer le bilan."));
  }, [clientId]);

  useEffect(() => {
    const echap = (e) => e.key === "Escape" && onFermer();
    window.addEventListener("keydown", echap);
    const avant = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", echap);
      document.body.style.overflow = avant;
    };
  }, [onFermer]);

  const lancer = () => {
    setImprimer(true);
    setTimeout(() => {
      window.print();
      setImprimer(false);
    }, 80);
  };

  const debutAcc = d ? debutDossier(d) : "";
  const bornes = d ? bornesPeriode(periode, debutAcc) : null;
  const b = d ? calculerBilanProgres(d, bornes.debut, bornes.fin) : null;
  const feuille = d && <Feuille d={d} b={b} bornes={bornes} caisse={caisse} mot={cote === "coach" ? mot.trim() : ""} />;

  return (
    <div role="dialog" aria-modal="true" aria-label="Bilan de progrès" className="synchro-pas-imprime" style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(10,9,8,0.82)", overflowY: "auto", padding: "16px 12px 40px" }}>
      <div style={{ maxWidth: 820, margin: "0 auto" }}>
        <div style={{ background: TOKENS.cardDark, borderRadius: 14, padding: 16, border: "1px solid rgba(255,255,255,0.08)", marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div style={{ fontFamily: "'Fraunces', serif", fontSize: 22, fontWeight: 600, color: TOKENS.paper }}>Bilan de progrès</div>
            <button type="button" onClick={onFermer} style={{ ...secondaryBtn, padding: "6px 12px", fontSize: 13 }}>
              Fermer
            </button>
          </div>
          <div style={{ fontSize: 12.5, color: MUTED, fontWeight: 700, marginBottom: 6 }}>Période</div>
          <div role="radiogroup" aria-label="Période du bilan" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
            {PERIODES_BILAN.map((p) => {
              const actif = periode === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  role="radio"
                  aria-checked={actif}
                  onClick={() => setPeriode(p.key)}
                  style={{ padding: "8px 12px", borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter', sans-serif", minHeight: 40, background: actif ? accent : "transparent", color: actif ? "#16130f" : TOKENS.paper, border: actif ? `1px solid ${accent}` : "1px solid rgba(255,255,255,0.18)" }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, color: TOKENS.paper, marginBottom: 12, cursor: "pointer" }}>
            <input type="checkbox" checked={caisse} onChange={(e) => setCaisse(e.target.checked)} style={{ width: 18, height: 18 }} />
            Inclure le résumé de caisse
          </label>
          {cote === "coach" && (
            <div style={{ marginBottom: 12 }}>
              <label htmlFor="mot-consultant" style={{ display: "block", fontSize: 12.5, color: MUTED, fontWeight: 700, marginBottom: 6 }}>
                Le mot du consultant (imprimé seulement, pas enregistré)
              </label>
              <textarea id="mot-consultant" value={mot} onChange={(e) => setMot(e.target.value.slice(0, MAX_MOT))} rows={3} placeholder="Ce qui a progressé, la prochaine étape…" style={{ ...zone, fontSize: 15 }} />
            </div>
          )}
          {erreur && (
            <div role="alert" style={{ color: TOKENS.clayText, fontSize: 13.5, marginBottom: 10 }}>
              {erreur}
            </div>
          )}
          <button type="button" disabled={!d} onClick={lancer} style={{ ...primaryBtn(accent), color: "#16130f", minHeight: 46, width: "100%", opacity: d ? 1 : 0.6 }}>
            Imprimer ou enregistrer en PDF
          </button>
          <div style={{ fontSize: 12, color: MUTED, marginTop: 6, lineHeight: 1.5 }}>Sur téléphone, choisissez « Enregistrer en PDF » dans la fenêtre d'impression pour l'envoyer par WhatsApp.</div>
        </div>
        {!d && !erreur && <div style={{ color: MUTED, fontSize: 13.5 }}>Préparation du bilan…</div>}
        {d && <div style={{ borderRadius: 8, overflow: "hidden", boxShadow: "0 6px 24px rgba(0,0,0,0.4)" }}>{feuille}</div>}
      </div>
      {imprimer && feuille && createPortal(<div className="synchro-cache-ecran"><div className="synchro-impression">{feuille}</div></div>, document.body)}
    </div>
  );
}

/** La feuille blanche (aperçu à l'écran et version imprimée). */
function Feuille({ d, b, bornes, caisse, mot }) {
  const titreClient = d.client.profil === "entreprise" && d.client.entreprise ? `${d.client.entreprise} · ${d.client.nom}` : d.client.nom;
  const h2 = { fontSize: 13.5, fontWeight: 700, margin: "16px 0 6px", paddingBottom: 3, borderBottom: "1px solid #d8d4cc", color: "#1c1a17" };
  const td = { padding: "4px 6px", borderBottom: "1px solid #ece8e0", verticalAlign: "top" };
  const tdn = { ...td, textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" };
  const meme = bornes.debut === bornes.fin;
  const p = b.plan;
  const rien = !b.reperes.length && !p.faites.length && !p.enCours && !p.aFaire && !b.seances.length && !b.points.nombre && !b.modules.length && !b.diagnostic && !(caisse && b.caisse);

  return (
    <div style={{ background: "#fff", color: "#1c1a17", fontFamily: "'Inter', sans-serif", fontSize: 12.5, lineHeight: 1.5, padding: "22px 24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", borderBottom: "2px solid #1c1a17", paddingBottom: 8 }}>
        <div>
          <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: 1 }}>SYNCHRO</div>
          <div style={{ fontSize: 12, color: "#555" }}>Bilan de progrès</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontWeight: 700 }}>{titreClient}</div>
          <div style={{ color: "#555" }}>{meme ? fmtJour(bornes.debut) : `Du ${fmtJour(bornes.debut)} au ${fmtJour(bornes.fin)}`}</div>
          {d.consultant && <div style={{ color: "#555" }}>Consultant : {d.consultant}</div>}
        </div>
      </div>

      {rien && <p style={{ marginTop: 16, color: "#555" }}>Rien n'a encore été noté dans le dossier pour cette période.</p>}

      {b.reperes.length > 0 && (
        <>
          <div style={h2}>Repères chiffrés</div>
          {b.reperes.map((r, i) => (
            <div key={i} style={{ padding: "5px 0", borderBottom: "1px solid #ece8e0", breakInside: "avoid" }}>
              <div style={{ fontWeight: 700 }}>{r.nom}</div>
              <div>
                Départ {fmtNombre(r.depart, r.unite)} → dernier chiffre{" "}
                <b>{r.actuel === null ? "pas encore noté" : fmtNombre(r.actuel, r.unite)}</b>
                {r.dateActuel ? <span style={{ color: "#666" }}> (le {fmtJour(r.dateActuel)})</span> : ""}
                {r.cible !== null && r.cible !== undefined ? ` · cible ${fmtNombre(r.cible, r.unite)}` : ""}
                {r.chemin !== null ? <b>{` · ${r.chemin} % du chemin`}</b> : ""}
              </div>
            </div>
          ))}
        </>
      )}

      {(p.faites.length > 0 || p.enCours > 0 || p.aFaire > 0) && (
        <>
          <div style={h2}>Plan d'action</div>
          <div>
            <b>{p.faites.length}</b> action{p.faites.length > 1 ? "s" : ""} faite{p.faites.length > 1 ? "s" : ""} sur la période · {p.enCours} en cours · {p.aFaire} à faire
            {p.enRetard > 0 ? ` · ${p.enRetard} en retard` : ""}
          </div>
          {p.faites.length > 0 && (
            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
              {p.faites.map((a, i) => (
                <li key={i}>
                  {a.titre} <span style={{ color: "#666" }}>({fmtJour(a.done_at)})</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {(b.seances.length > 0 || b.points.nombre > 0 || b.modules.length > 0) && (
        <>
          <div style={h2}>Séances et suivi</div>
          {b.seances.length > 0 && (
            <div>
              <b>{b.seances.length}</b> séance{b.seances.length > 1 ? "s" : ""} faite{b.seances.length > 1 ? "s" : ""} :{" "}
              {b.seances.map((s) => `${fmtJour(s.debut)}${s.objet ? ` (${s.objet})` : ""}`).join(" · ")}
            </div>
          )}
          {b.points.nombre > 0 && (
            <div>
              <b>{b.points.nombre}</b> point{b.points.nombre > 1 ? "s" : ""} de la semaine envoyé{b.points.nombre > 1 ? "s" : ""}
              {Object.entries(b.points.meteos).some(([, n]) => n)
                ? ` · semaines ${Object.entries(b.points.meteos)
                    .filter(([, n]) => n)
                    .map(([k, n]) => `${MOT_METEO[k]}${n > 1 ? "s" : ""} : ${n}`)
                    .join(", ")}`
                : ""}
            </div>
          )}
          {b.modules.length > 0 && (
            <div>
              Modules : {b.modules.map((m) => `${moduleParCle(m.module)?.titre || m.module} (${m.statut === "termine" ? "terminé" : "en cours"})`).join(" · ")}
            </div>
          )}
        </>
      )}

      {b.diagnostic && (
        <>
          <div style={h2}>{b.diagnostic.dernier ? "Diagnostic : premier et dernier" : "Diagnostic"}</div>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead>
              <tr style={{ color: "#555", fontSize: 11.5 }}>
                <th style={{ ...td, textAlign: "left" }}>Domaine</th>
                <th style={tdn}>{fmtJour(b.diagnostic.premier.date)}</th>
                {b.diagnostic.dernier && <th style={tdn}>{fmtJour(b.diagnostic.dernier.date)}</th>}
              </tr>
            </thead>
            <tbody>
              {Object.keys({ ...b.diagnostic.premier.evaluations, ...(b.diagnostic.dernier?.evaluations || {}) })
                .filter((k) => b.diagnostic.premier.evaluations[k]?.note || b.diagnostic.dernier?.evaluations?.[k]?.note)
                .map((k) => {
                  const n1 = b.diagnostic.premier.evaluations[k]?.note;
                  const n2 = b.diagnostic.dernier?.evaluations?.[k]?.note;
                  return (
                    <tr key={k}>
                      <td style={td}>{LIBELLE_DOMAINE[k] || k}</td>
                      <td style={tdn}>{n1 ? `${n1}/5` : "—"}</td>
                      {b.diagnostic.dernier && <td style={{ ...tdn, fontWeight: 700 }}>{n2 ? `${n2}/5` : "—"}</td>}
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </>
      )}

      {caisse && b.caisse && (
        <>
          <div style={h2}>Caisse sur la période</div>
          <div>
            Entrées <b>{fmtF(b.caisse.entrees)} F</b> · Sorties <b>{fmtF(b.caisse.sorties)} F</b> · Résultat{" "}
            <b>
              {b.caisse.resultat > 0 ? "+" : ""}
              {fmtF(b.caisse.resultat)} F
            </b>
          </div>
          {b.caisse.disponible && <div>Argent disponible à la fin : {fmtF(b.caisse.disponible.total)} F</div>}
          {(b.caisse.creances.nombre > 0 || b.caisse.dettes.nombre > 0) && (
            <div>
              Mes créances : {fmtF(b.caisse.creances.total)} F · Mes dettes : {fmtF(b.caisse.dettes.total)} F
            </div>
          )}
        </>
      )}

      {mot && (
        <>
          <div style={h2}>Le mot du consultant</div>
          <div style={{ whiteSpace: "pre-wrap" }}>{mot}</div>
        </>
      )}

      <div style={{ fontSize: 10.5, color: "#666", marginTop: 18, borderTop: "1px solid #d8d4cc", paddingTop: 6 }}>
        Établi le {fmtJour(new Date().toISOString())} à partir du dossier SYNCHRO.
        {caisse && b.caisse ? " Comptabilité de gestion pour piloter l'activité, pas un document comptable officiel." : ""}
      </div>
    </div>
  );
}
