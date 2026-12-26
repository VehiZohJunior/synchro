// « Bilans » : jour → semaine (coupée au mois) → mois → trimestre civil → année, calculés depuis le journal.
import { useState } from "react";
import { secondaryBtn } from "../../styles/tokens";
import { useBoutonPrincipal, useCarteCompta } from "../suivi/ui";
import { TYPES_PERIODE, MOYENS, periode, periodePrecedente, periodeSuivante, sousPeriodes, calculerBilan, aujourdhuiIso, nettoyerDepart } from "../../../shared/compta.js";
import { ChampMontant, Champ, Tuile, Erreur } from "./ComptaUi";
import { LigneMouvement } from "./Noter";
import { PAPIER, GRIS, BORD, VERT_TXT, ROUGE_TXT, ORANGE, fmtF, lireMontant, fmtJourCourt } from "./styles";

const TITRE = { fontSize: 12, color: GRIS, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, margin: "4px 0 8px" };
const signe = (n) => `${n > 0 ? "+ " : n < 0 ? "− " : ""}${fmtF(Math.abs(n))}`;

/** L'argent disponible au départ (saisi une fois, modifiable). */
export function FormDepart({ c, accent, onFini }) {
  const primaryBtn = useBoutonPrincipal();
  const CARTE = useCarteCompta();
  const d = c.depart;
  const [date, setDate] = useState(d?.date || aujourdhuiIso());
  const [m, setM] = useState({ especes: d ? String(d.especes) : "", mobile_money: d ? String(d.mobile_money) : "", banque: d ? String(d.banque) : "" });
  const [erreur, setErreur] = useState("");
  const enregistrer = () => {
    const v = {};
    for (const k of Object.keys(m)) {
      const n = m[k].trim() === "" ? 0 : lireMontant(m[k]);
      if (n === null) return setErreur("Un montant n'est pas lisible. Écrivez par exemple 50 000.");
      v[k] = n;
    }
    try {
      c.enregistrerDepart(nettoyerDepart({ date, ...v }));
      onFini?.();
    } catch (e) {
      setErreur(e.message);
    }
  };
  return (
    <div style={{ ...CARTE, border: `2px solid ${ORANGE}`, display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        <div style={{ fontWeight: 700, color: PAPIER, fontSize: 15 }}>Mon argent au départ</div>
        <div style={{ fontSize: 13, color: GRIS, marginTop: 4, lineHeight: 1.45 }}>Comptez ce que vous avez le matin du jour de départ. Ensuite, chaque entrée et chaque sortie notée met à jour votre argent disponible.</div>
      </div>
      <Champ id="dep-date" type="date" label="Date de départ" valeur={date} onChange={setDate} />
      {MOYENS.map((mo) => (
        <ChampMontant key={mo.key} id={`dep-${mo.key}`} label={`${mo.key === "especes" ? "En espèces (caisse)" : mo.key === "mobile_money" ? "Sur Mobile Money" : "En banque"} (FCFA)`} valeur={m[mo.key]} onChange={(x) => setM({ ...m, [mo.key]: x })} />
      ))}
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" onClick={enregistrer} style={{ ...primaryBtn(accent), minHeight: 46, flex: "1 1 160px" }}>
          Enregistrer
        </button>
        {onFini && (
          <button type="button" onClick={onFini} style={{ ...secondaryBtn, minHeight: 46 }}>
            Annuler
          </button>
        )}
      </div>
    </div>
  );
}

function ParCategorie({ titre, donnees, couleur }) {
  const lignes = Object.entries(donnees).sort((a, b) => b[1] - a[1]);
  if (!lignes.length) return null;
  const max = lignes[0][1];
  return (
    <div>
      <div style={TITRE}>{titre}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        {lignes.map(([cat, n]) => (
          <div key={cat}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13.5, color: PAPIER }}>
              <span style={{ overflowWrap: "anywhere" }}>{cat}</span>
              <span style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{fmtF(n)}</span>
            </div>
            <div style={{ height: 5, borderRadius: 3, background: "rgba(255,255,255,0.06)", marginTop: 3 }}>
              <div style={{ width: `${Math.max(3, (n / max) * 100)}%`, height: "100%", borderRadius: 3, background: couleur }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Version papier du bilan (imprimée seule, fond blanc). */
function FeuilleBilan({ p, b, sous, c }) {
  const td = { padding: "5px 8px", borderBottom: "1px solid #ccc", textAlign: "right" };
  const tdg = { ...td, textAlign: "left" };
  const natureCharge = (e) => (e.valeurs.nature || "personnelle");
  const chEntreprise = (c.charges || []).filter((e) => natureCharge(e) === "entreprise").reduce((s, e) => s + e.valeurs.montant, 0);
  const chPerso = (c.charges || []).filter((e) => natureCharge(e) === "personnelle").reduce((s, e) => s + e.valeurs.montant, 0);
  const chTotal = chEntreprise + chPerso;
  return (
    <div className="synchro-cache-ecran">
      <div className="synchro-impression" style={{ background: "#fff", color: "#111", fontFamily: "'Inter', sans-serif", padding: 24, fontSize: 12.5 }}>
        <div style={{ fontSize: 11, color: "#555" }}>SYNCHRO · Ma comptabilité</div>
        <h1 style={{ fontSize: 20, margin: "4px 0 14px" }}>Bilan · {p.libelle}</h1>
        <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 14 }}>
          <tbody>
            <tr><td style={tdg}>Entrées</td><td style={td}>{fmtF(b.entrees)} F</td></tr>
            <tr><td style={tdg}>Sorties</td><td style={td}>{fmtF(b.sorties)} F</td></tr>
            <tr><td style={{ ...tdg, fontWeight: 700 }}>Résultat</td><td style={{ ...td, fontWeight: 700 }}>{signe(b.resultat)} F</td></tr>
            {b.disponible && <tr><td style={tdg}>Argent disponible à la fin (espèces {fmtF(b.disponible.especes)} · Mobile Money {fmtF(b.disponible.mobile_money)} · banque {fmtF(b.disponible.banque)})</td><td style={td}>{fmtF(b.disponible.total)} F</td></tr>}
            <tr><td style={tdg}>Mes créances à la fin ({b.creances.nombre})</td><td style={td}>{fmtF(b.creances.total)} F</td></tr>
            <tr><td style={tdg}>Mes dettes à la fin ({b.dettes.nombre})</td><td style={td}>{fmtF(b.dettes.total)} F</td></tr>
            {chTotal > 0 && <tr><td style={tdg}>Charges fixes du mois (entreprise {fmtF(chEntreprise)} · personnelles {fmtF(chPerso)})</td><td style={td}>{fmtF(chTotal)} F</td></tr>}
          </tbody>
        </table>
        {sous.length > 0 && (
          <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 14 }}>
            <thead>
              <tr><th style={tdg}>Détail</th><th style={td}>Entrées</th><th style={td}>Sorties</th><th style={td}>Résultat</th></tr>
            </thead>
            <tbody>
              {sous.map((s) => {
                const x = calculerBilan(c, s.debut, s.fin);
                return (
                  <tr key={s.debut}><td style={tdg}>{s.court}</td><td style={td}>{fmtF(x.entrees)}</td><td style={td}>{fmtF(x.sorties)}</td><td style={td}>{signe(x.resultat)}</td></tr>
                );
              })}
            </tbody>
          </table>
        )}
        {["sortie", "entree"].map((sens) =>
          Object.keys(b.parCategorie[sens]).length ? (
            <table key={sens} style={{ borderCollapse: "collapse", width: "100%", marginBottom: 14 }}>
              <thead><tr><th style={tdg}>{sens === "sortie" ? "Sorties par catégorie" : "Entrées par catégorie"}</th><th style={td}>Montant</th></tr></thead>
              <tbody>
                {Object.entries(b.parCategorie[sens]).sort((a, z) => z[1] - a[1]).map(([cat, n]) => (
                  <tr key={cat}><td style={tdg}>{cat}</td><td style={td}>{fmtF(n)} F</td></tr>
                ))}
              </tbody>
            </table>
          ) : null
        )}
        <div style={{ fontSize: 10.5, color: "#555", marginTop: 10 }}>Comptabilité de gestion pour piloter l'activité. Les documents officiels (SYSCOHADA) sont établis par un comptable. Imprimé le {fmtJourCourt(aujourdhuiIso())}.</div>
      </div>
    </div>
  );
}

export function Bilans({ c, cote, accent, lectureSeule }) {
  const primaryBtn = useBoutonPrincipal();
  const CARTE = useCarteCompta();
  const [type, setType] = useState("mois");
  const [ref, setRef] = useState(aujourdhuiIso());
  const [depart, setDepart] = useState(false);
  const [imprimer, setImprimer] = useState(false);
  const p = periode(type, ref);
  const b = calculerBilan(c, p.debut, p.fin);
  const sous = sousPeriodes(p);
  const opp = b.opportunites;
  // Charges fixes du mois (entreprise + personnelles) : mêmes chaque mois, indépendantes de la période choisie.
  const natureCharge = (e) => (e.valeurs.nature || "personnelle");
  const chEntreprise = (c.charges || []).filter((e) => natureCharge(e) === "entreprise").reduce((s, e) => s + e.valeurs.montant, 0);
  const chPerso = (c.charges || []).filter((e) => natureCharge(e) === "personnelle").reduce((s, e) => s + e.valeurs.montant, 0);
  const chTotal = chEntreprise + chPerso;
  const duJour = type === "jour" ? c.mouvements.filter((m) => m.valeurs.date === p.debut).sort((x, y) => (y.created_at || "").localeCompare(x.created_at || "")) : [];

  const lancerImpression = () => {
    setImprimer(true);
    setTimeout(() => {
      window.print();
      setImprimer(false);
    }, 50);
  };

  const ligne = (label, valeur, couleur = PAPIER) => (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 14, padding: "6px 0", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
      <span style={{ color: GRIS }}>{label}</span>
      <span style={{ color: couleur, fontWeight: 700, fontVariantNumeric: "tabular-nums", textAlign: "right" }}>{valeur}</span>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div role="tablist" aria-label="Période" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0,1fr))", gap: 4 }}>
        {TYPES_PERIODE.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={type === t.key} onClick={() => setType(t.key)} style={{ minHeight: 40, borderRadius: 8, border: type === t.key ? "none" : BORD, background: type === t.key ? accent : "transparent", color: type === t.key ? "#16130f" : PAPIER, fontWeight: 700, fontSize: 12.5, cursor: "pointer", padding: "0 2px", fontFamily: "'Inter', sans-serif" }}>
            {t.key === "trimestre" ? "Trim." : t.label}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button type="button" aria-label="Période précédente" onClick={() => setRef(periodePrecedente(p).debut)} style={{ ...secondaryBtn, padding: "8px 12px" }}>
          ‹
        </button>
        <div style={{ flex: 1, textAlign: "center", fontWeight: 700, color: PAPIER, fontSize: 15, lineHeight: 1.3 }}>{p.libelle}</div>
        <button type="button" aria-label="Période suivante" onClick={() => setRef(periodeSuivante(p).debut)} style={{ ...secondaryBtn, padding: "8px 12px" }}>
          ›
        </button>
      </div>
      {(ref < periode(type, aujourdhuiIso()).debut || ref > periode(type, aujourdhuiIso()).fin) && (
        <button type="button" onClick={() => setRef(aujourdhuiIso())} style={{ ...secondaryBtn, alignSelf: "center", padding: "6px 12px", fontSize: 12.5 }}>
          Revenir à la période actuelle
        </button>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <Tuile label="Entrées" valeur={b.entrees} couleur={VERT_TXT} />
        <Tuile label="Sorties" valeur={b.sorties} couleur={ROUGE_TXT} />
      </div>
      <Tuile label={type === "jour" ? "Résultat du jour" : "Résultat de la période"} valeur={b.resultat} couleur={b.resultat < 0 ? ROUGE_TXT : VERT_TXT} fond={b.resultat < 0 ? "rgba(180,101,74,0.14)" : "rgba(107,143,113,0.14)"} signe />

      <div style={CARTE}>
        <div style={{ ...TITRE, marginTop: 0 }}>À la fin de la période</div>
        {b.disponible ? (
          <>
            {ligne("Argent disponible", `${fmtF(b.disponible.total)} F`, b.disponible.total < 0 ? ROUGE_TXT : PAPIER)}
            <div style={{ fontSize: 12.5, color: GRIS, padding: "0 0 6px" }}>
              Espèces {fmtF(b.disponible.especes)} · Mobile Money {fmtF(b.disponible.mobile_money)} · Banque {fmtF(b.disponible.banque)}
            </div>
          </>
        ) : c.depart ? (
          ligne("Argent disponible", `noté à partir du ${fmtJourCourt(c.depart.date)}`, GRIS)
        ) : null}
        {ligne(`Mes créances${b.creances.nombre ? ` (${b.creances.nombre})` : ""}`, `${fmtF(b.creances.total)} F`, b.creances.total ? ORANGE : PAPIER)}
        {ligne(`Mes dettes${b.dettes.nombre ? ` (${b.dettes.nombre})` : ""}`, `${fmtF(b.dettes.total)} F`, b.dettes.total ? ROUGE_TXT : PAPIER)}
        {opp.en_cours.nombre + opp.gagnee.nombre + opp.perdue.nombre > 0 &&
          ligne(
            "Opportunités prévues dans la période",
            [opp.en_cours.nombre && `${opp.en_cours.nombre} en cours · ${fmtF(opp.en_cours.total)} F`, opp.gagnee.nombre && `${opp.gagnee.nombre} gagnée${opp.gagnee.nombre > 1 ? "s" : ""} · ${fmtF(opp.gagnee.total)} F`, opp.perdue.nombre && `${opp.perdue.nombre} perdue${opp.perdue.nombre > 1 ? "s" : ""}`].filter(Boolean).join(" · ")
          )}
      </div>

      {chTotal > 0 && (
        <div style={CARTE}>
          <div style={{ ...TITRE, marginTop: 0 }}>Mes charges fixes (chaque mois)</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <Tuile label="Charges entreprise" valeur={chEntreprise} couleur={ORANGE} />
            <Tuile label="Charges personnelles" valeur={chPerso} couleur={ROUGE_TXT} />
            <Tuile label="Total par mois" valeur={chTotal} couleur={PAPIER} />
            <Tuile label="Sur l'année (× 12)" valeur={chTotal * 12} couleur={GRIS} />
          </div>
          <div style={{ fontSize: 12, color: GRIS, marginTop: 8, lineHeight: 1.45 }}>Vos charges fixes, les mêmes chaque mois. Elles ne dépendent pas de la période choisie ci-dessus.</div>
        </div>
      )}

      {!c.depart && !lectureSeule && !depart && (
        <div style={{ ...CARTE, borderColor: "rgba(226,113,29,0.5)" }}>
          <div style={{ fontSize: 14, color: PAPIER, lineHeight: 1.45 }}>Indiquez une fois l'argent que vous aviez au départ (espèces, Mobile Money, banque) pour voir votre argent disponible à chaque bilan.</div>
          <button type="button" onClick={() => setDepart(true)} style={{ ...primaryBtn(ORANGE), marginTop: 10, minHeight: 44 }}>
            Indiquer mon argent de départ
          </button>
        </div>
      )}
      {depart && <FormDepart c={c} accent={accent} onFini={() => setDepart(false)} />}

      {sous.length > 0 && (
        <div>
          <div style={TITRE}>{type === "semaine" ? "Jour par jour" : type === "mois" ? "Semaine par semaine" : type === "trimestre" ? "Mois par mois" : "Trimestre par trimestre"}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {sous.map((s) => {
              const x = calculerBilan(c, s.debut, s.fin);
              const vide = !x.entrees && !x.sorties;
              return (
                <button key={s.debut} type="button" onClick={() => { setType(s.type); setRef(s.debut); }} style={{ all: "unset", cursor: "pointer", ...CARTE, padding: "9px 12px", display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ flex: 1, fontSize: 14, color: PAPIER, fontWeight: 600 }}>{s.court}</span>
                  {vide ? (
                    <span style={{ fontSize: 12.5, color: GRIS }}>rien de noté</span>
                  ) : (
                    <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                      <span style={{ display: "block", fontWeight: 700, fontSize: 14, color: x.resultat < 0 ? ROUGE_TXT : VERT_TXT }}>{signe(x.resultat)}</span>
                      <span style={{ fontSize: 11.5, color: GRIS }}>+{fmtF(x.entrees)} / −{fmtF(x.sorties)}</span>
                    </span>
                  )}
                  <span aria-hidden="true" style={{ color: GRIS }}>›</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {type === "jour" && duJour.length > 0 && (
        <div>
          <div style={TITRE}>Les mouvements du jour</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {duJour.map((m) => (
              <LigneMouvement key={m.id} m={m} cote={cote} lectureSeule />
            ))}
          </div>
        </div>
      )}

      <ParCategorie titre="Où part l'argent (sorties par catégorie)" donnees={b.parCategorie.sortie} couleur="#c98a75" />
      <ParCategorie titre="D'où vient l'argent (entrées par catégorie)" donnees={b.parCategorie.entree} couleur="#7fa889" />

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" onClick={lancerImpression} style={{ ...secondaryBtn, minHeight: 44 }}>
          Imprimer ce bilan
        </button>
        {c.depart && !lectureSeule && !depart && (
          <button type="button" onClick={() => setDepart(true)} style={{ all: "unset", cursor: "pointer", fontSize: 12.5, color: GRIS, textDecoration: "underline" }}>
            Argent de départ : {fmtF(c.depart.especes + c.depart.mobile_money + c.depart.banque)} F le {fmtJourCourt(c.depart.date)} · modifier
          </button>
        )}
      </div>
      <div style={{ fontSize: 12, color: GRIS, lineHeight: 1.5 }}>Comptabilité de gestion, pour piloter votre activité au jour le jour. Les documents officiels déposés aux impôts (SYSCOHADA) restent établis par un comptable.</div>
      {imprimer && <FeuilleBilan p={p} b={b} sous={sous} c={c} />}
    </div>
  );
}
