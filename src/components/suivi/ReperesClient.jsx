// Repères chiffrés vus et notés par le client (MON ESPACE PERSO).
// Le consultant fixe le repère, la cible et le rythme ; le client note ses chiffres et ne corrige que les siens.
import { useState } from "react";
import { BoutonBilan } from "../bilan/BilanProgres";
import { TOKENS, secondaryBtn } from "../../styles/tokens";
import { Carte, Libelle, MUTED, champ, fmtJour, fmtNombre, useBoutonPrincipal } from "./ui";
import { Courbe, progressionIndicateur } from "./Courbe";
import { StatutCompta } from "../compta/ComptaUi";
import { aMettreAJour, motPeriode, lireValeur, aujourdhuiIso, MAX_NOTE_MESURE } from "../../../shared/reperes.js";

const VERT = TOKENS.sage;
const ORANGE = "#e3a44f";
const MOT_RYTHME = { semaine: "à noter chaque semaine", mois: "à noter chaque mois" };

function FormChiffre({ ind, r, initial, onFini }) {
  const btnP = useBoutonPrincipal();
  const [valeur, setValeur] = useState(initial ? String(initial.valeur).replace(".", ",") : "");
  const [date, setDate] = useState(initial?.date || aujourdhuiIso());
  const [note, setNote] = useState(initial?.note || "");
  const [plus, setPlus] = useState(!!initial);
  const [erreur, setErreur] = useState("");
  const [fait, setFait] = useState("");
  const id = `ch-${ind.id}`;
  const enregistrer = (e) => {
    e.preventDefault();
    const n = lireValeur(valeur);
    if (n === null) return setErreur(valeur.trim() ? "Ce chiffre n'est pas lisible. Écrivez par exemple 80 ou 150 000." : "Écrivez votre chiffre.");
    if (!date || date > aujourdhuiIso()) return setErreur("Choisissez une date qui n'est pas dans le futur.");
    if (note.length > MAX_NOTE_MESURE) return setErreur(`Le mot est trop long (${MAX_NOTE_MESURE} caractères au plus).`);
    setErreur("");
    r.noter(ind.id, { date, valeur: n, note: note.trim() }, initial?.id);
    setFait(`${fmtNombre(n, ind.unite)} noté${date === aujourdhuiIso() ? " pour aujourd'hui" : ` pour le ${fmtJour(date)}`} ✓`);
    setValeur("");
    setNote("");
    setDate(aujourdhuiIso());
    setPlus(false);
    onFini?.();
  };
  return (
    <form onSubmit={enregistrer} style={{ border: `1.5px solid ${initial ? ORANGE : "rgba(107,143,113,0.55)"}`, borderRadius: 12, padding: 12, marginTop: 12 }}>
      <label htmlFor={id} style={{ display: "block", fontSize: 13.5, fontWeight: 700, color: TOKENS.paper, marginBottom: 8 }}>
        {initial ? "Corriger mon chiffre" : `Mon chiffre de ${motPeriode(ind.rythme)}`}
      </label>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input id={id} inputMode="decimal" autoComplete="off" value={valeur} onChange={(e) => (setValeur(e.target.value), setFait(""))} placeholder="Votre chiffre" style={{ ...champ, flex: 1, fontSize: 16, minHeight: 44 }} />
        {ind.unite && <span style={{ fontSize: 14, color: MUTED, whiteSpace: "nowrap" }}>{ind.unite}</span>}
      </div>
      {plus ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
          <label style={{ fontSize: 12.5, color: MUTED, flex: "0 1 170px" }}>
            Date
            <input type="date" value={date} max={aujourdhuiIso()} onChange={(e) => setDate(e.target.value)} style={{ ...champ, marginTop: 4, fontSize: 16, colorScheme: "dark" }} />
          </label>
          <label style={{ fontSize: 12.5, color: MUTED, flex: "1 1 200px" }}>
            Un mot (facultatif)
            <input value={note} maxLength={MAX_NOTE_MESURE} onChange={(e) => setNote(e.target.value)} placeholder="Ex : semaine de fête, moins de clients" style={{ ...champ, marginTop: 4, fontSize: 16 }} />
          </label>
        </div>
      ) : (
        <button type="button" onClick={() => setPlus(true)} style={{ all: "unset", cursor: "pointer", fontSize: 12.5, color: MUTED, textDecoration: "underline", marginTop: 8, display: "inline-block" }}>
          Date : aujourd'hui · changer la date ou ajouter un mot
        </button>
      )}
      {erreur && (
        <div role="alert" style={{ fontSize: 13, color: TOKENS.clayText, marginTop: 8 }}>
          {erreur}
        </div>
      )}
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        <button type="submit" style={{ ...btnP(VERT), minHeight: 44, flex: "1 1 160px", color: "#16130f" }}>
          Enregistrer
        </button>
        {initial && (
          <button type="button" onClick={onFini} style={{ ...secondaryBtn, minHeight: 44 }}>
            Annuler
          </button>
        )}
      </div>
      {fait && (
        <div role="status" style={{ fontSize: 13, color: TOKENS.sageText, marginTop: 8, fontWeight: 600 }}>
          {fait}
        </div>
      )}
    </form>
  );
}

function Historique({ ind, r, lectureSeule, onCorriger }) {
  const [tout, setTout] = useState(false);
  const [aSupprimer, setASupprimer] = useState(null);
  const liste = [...ind.mesures].reverse();
  if (!liste.length) return null;
  const vus = tout ? liste : liste.slice(0, 4);
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ fontSize: 12, color: MUTED, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 4 }}>Historique</div>
      {vus.map((m) => {
        const mien = m.auteur === "client";
        return (
          <div key={m.id} style={{ borderTop: "1px solid rgba(255,255,255,0.07)", padding: "7px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13 }}>
              <span style={{ color: MUTED }}>
                {fmtJour(m.date)} · {mien ? "noté par vous" : "votre consultant"}
              </span>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", color: TOKENS.paper, whiteSpace: "nowrap" }}>{fmtNombre(m.valeur, ind.unite)}</span>
            </div>
            {m.note && <div style={{ fontSize: 12.5, color: MUTED, marginTop: 2, overflowWrap: "anywhere" }}>« {m.note} »</div>}
            {mien && !lectureSeule && (
              <div style={{ display: "flex", gap: 6, marginTop: 5 }}>
                {aSupprimer === m.id ? (
                  <>
                    <button type="button" onClick={() => (r.supprimer(ind.id, m.id), setASupprimer(null))} style={{ ...secondaryBtn, padding: "5px 10px", fontSize: 12, color: TOKENS.clayText }}>
                      Oui, supprimer
                    </button>
                    <button type="button" onClick={() => setASupprimer(null)} style={{ ...secondaryBtn, padding: "5px 10px", fontSize: 12 }}>
                      Non
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => onCorriger(m)} style={{ ...secondaryBtn, padding: "5px 10px", fontSize: 12 }}>
                      Corriger
                    </button>
                    <button type="button" onClick={() => setASupprimer(m.id)} style={{ ...secondaryBtn, padding: "5px 10px", fontSize: 12 }}>
                      Supprimer
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
      {liste.length > 4 && (
        <button type="button" onClick={() => setTout(!tout)} style={{ all: "unset", cursor: "pointer", fontSize: 12.5, color: MUTED, textDecoration: "underline", marginTop: 4 }}>
          {tout ? "Voir moins" : `Voir les ${liste.length} chiffres`}
        </button>
      )}
    </div>
  );
}

export function CarteRepereClient({ ind, r, lectureSeule }) {
  const [correction, setCorrection] = useState(null);
  const p = progressionIndicateur(ind);
  const enRetard = aMettreAJour(ind);
  return (
    <Carte accent={enRetard ? "rgba(227,164,79,0.45)" : undefined}>
      <div style={{ fontWeight: 700, fontSize: 15, color: TOKENS.paper }}>{ind.nom}</div>
      <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>
        Objectif : {ind.sens === "hausse" ? "augmenter" : "réduire"} · {MOT_RYTHME[ind.rythme] || MOT_RYTHME.mois}
      </div>
      {enRetard && <div style={{ fontSize: 12.5, color: ORANGE, fontWeight: 700, marginTop: 6 }}>À mettre à jour : rien de noté {motPeriode(ind.rythme)}</div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, margin: "12px 0" }}>
        {[
          ["Départ", ind.valeur_depart, TOKENS.paper],
          ["Aujourd'hui", p.dernier, p.ecart === 0 ? TOKENS.paper : p.bon ? TOKENS.sageText : TOKENS.clayText],
          ["Cible", ind.valeur_cible, TOKENS.paper],
        ].map(([l, v, c]) => (
          <div key={l}>
            <div style={{ fontSize: 11, color: MUTED, textTransform: "uppercase" }}>{l}</div>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 13, color: c }}>{fmtNombre(v, ind.unite)}</div>
          </div>
        ))}
      </div>
      {p.progression !== null && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ height: 6, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
            <div style={{ width: `${p.progression}%`, height: "100%", background: VERT }} />
          </div>
          <div style={{ fontSize: 11.5, color: MUTED, marginTop: 4 }}>{p.progression} % du chemin vers la cible</div>
        </div>
      )}
      <Courbe ind={ind} />
      {!lectureSeule &&
        (correction ? (
          <FormChiffre key={correction.id} ind={ind} r={r} initial={correction} onFini={() => setCorrection(null)} />
        ) : (
          <FormChiffre key="nouveau" ind={ind} r={r} />
        ))}
      <Historique ind={ind} r={r} lectureSeule={lectureSeule} onCorriger={setCorrection} />
    </Carte>
  );
}

/** Section « Mes résultats ». */
export function MesResultats({ r, lectureSeule, Titre, clientId }) {
  const enRetard = r.indicateurs.filter((i) => aMettreAJour(i)).length;
  return (
    <div>
      <Titre
        sur="Accompagnement"
        titre="Mes résultats"
        texte="Vos repères chiffrés : d'où vous partez, où vous en êtes, où vous allez. Notez vous-même vos chiffres : la courbe se met à jour tout de suite."
      />
      {clientId && (
        <div style={{ marginBottom: 16 }}>
          <BoutonBilan clientId={clientId} cote="client" accent={VERT} />
          <div style={{ fontSize: 12.5, color: MUTED, marginTop: 6 }}>Une page à imprimer ou à enregistrer en PDF : vos chiffres, vos actions faites, vos séances.</div>
        </div>
      )}
      {r.indicateurs.length > 0 && !lectureSeule && (
        <div style={{ marginBottom: 14 }}>
          <StatutCompta c={r} />
        </div>
      )}
      {!r.charge && r.indicateurs.length === 0 ? (
        <div style={{ color: MUTED, fontSize: 13.5 }}>Chargement…</div>
      ) : r.indicateurs.length === 0 ? (
        <Carte>
          <div style={{ fontSize: 14, color: MUTED, lineHeight: 1.5 }}>Vos repères chiffrés apparaîtront ici dès que votre consultant les aura choisis avec vous.</div>
        </Carte>
      ) : (
        <>
          {enRetard > 0 && !lectureSeule && (
            <div style={{ fontSize: 13.5, color: ORANGE, fontWeight: 600, marginBottom: 12 }}>
              {enRetard === 1 ? "1 repère attend votre chiffre." : `${enRetard} repères attendent votre chiffre.`}
            </div>
          )}
          <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 16, alignItems: "start" }}>
            {r.indicateurs.map((ind) => (
              <CarteRepereClient key={ind.id} ind={ind} r={r} lectureSeule={lectureSeule} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** Rappel sur l'accueil : les repères dont le chiffre est en retard. */
export function RappelReperes({ indicateurs, aller, lectureSeule }) {
  const btnP = useBoutonPrincipal();
  const enRetard = indicateurs.filter((i) => aMettreAJour(i));
  if (!enRetard.length || lectureSeule) return null;
  const dernier = (ind) => (ind.mesures.length ? `dernier chiffre le ${fmtJour(ind.mesures[ind.mesures.length - 1].date)}` : "aucun chiffre noté pour l'instant");
  return (
    <div style={{ marginBottom: 20 }}>
      <Carte accent="rgba(227,164,79,0.45)">
        <Libelle color={ORANGE}>{enRetard.length === 1 ? "1 repère à mettre à jour" : `${enRetard.length} repères à mettre à jour`}</Libelle>
        <div style={{ fontSize: 13.5, color: MUTED, lineHeight: 1.5, marginBottom: 8 }}>Une minute suffit : notez vos chiffres pour voir vos progrès.</div>
        {enRetard.slice(0, 4).map((ind) => (
          <div key={ind.id} style={{ borderTop: "1px solid rgba(255,255,255,0.07)", padding: "7px 0", fontSize: 13.5 }}>
            <div style={{ color: TOKENS.paper, fontWeight: 600 }}>{ind.nom}</div>
            <div style={{ color: MUTED, fontSize: 12.5 }}>
              rien de noté {motPeriode(ind.rythme)} · {dernier(ind)}
            </div>
          </div>
        ))}
        <button type="button" onClick={() => aller("resultats")} style={{ ...btnP(ORANGE), color: "#16130f", minHeight: 44, width: "100%", marginTop: 8 }}>
          Noter mes chiffres
        </button>
      </Carte>
    </div>
  );
}
