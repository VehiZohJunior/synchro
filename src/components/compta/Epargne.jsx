// « Épargne » : un ou plusieurs objectifs d'épargne (ex. « Voiture », « Scolarité »).
// Pour chaque objectif : montant visé, montant à mettre de côté chaque mois, déjà épargné → progression.
import { useState } from "react";
import { secondaryBtn } from "../../styles/tokens";
import { useBoutonPrincipal, useCarteCompta } from "../suivi/ui";
import { nettoyerEpargne } from "../../../shared/compta.js";
import { ChampMontant, Champ, Tuile, BoutonSupprimer, Erreur } from "./ComptaUi";
import { PAPIER, GRIS, VERT_TXT, ORANGE, fmtF, lireMontant, auteurTexte } from "./styles";

function FormEpargne({ c, accent, initial, id, onFini }) {
  const primaryBtn = useBoutonPrincipal();
  const CARTE = useCarteCompta();
  const v0 = initial?.valeurs;
  const [objectif, setObjectif] = useState(v0?.objectif || "");
  const [cible, setCible] = useState(v0 ? String(v0.cible) : "");
  const [parMois, setParMois] = useState(v0?.par_mois ? String(v0.par_mois) : "");
  const [deja, setDeja] = useState(v0?.deja ? String(v0.deja) : "");
  const [erreur, setErreur] = useState("");

  const enregistrer = () => {
    if (!objectif.trim()) return setErreur("Donnez un nom à votre objectif (par exemple « Voiture »).");
    const c1 = lireMontant(cible);
    if (!c1) return setErreur("Indiquez le montant visé (par exemple 2 000 000).");
    try {
      const valeurs = nettoyerEpargne({ objectif: objectif.trim(), cible: c1, par_mois: lireMontant(parMois) || 0, deja: lireMontant(deja) || 0, note: v0?.note || "" });
      c.enregistrer("epargne", valeurs, id);
      onFini();
    } catch (e) {
      setErreur(e.message);
    }
  };

  return (
    <div style={{ ...CARTE, border: `2px solid ${accent}`, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontWeight: 700, color: PAPIER, fontSize: 15 }}>{id && initial ? "Modifier l'objectif" : "Nouvel objectif d'épargne"}</div>
      <Champ id="ep-obj" label="Mon objectif" valeur={objectif} onChange={setObjectif} placeholder="Ex : Voiture, Scolarité, Agrandir la boutique" max={120} />
      <ChampMontant id="ep-cible" label="Montant visé (FCFA)" valeur={cible} onChange={setCible} autoFocus={!initial} />
      <ChampMontant id="ep-mois" label="À mettre de côté chaque mois (facultatif)" valeur={parMois} onChange={setParMois} />
      <ChampMontant id="ep-deja" label="Déjà épargné (facultatif)" valeur={deja} onChange={setDeja} />
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" onClick={enregistrer} style={{ ...primaryBtn(accent), minHeight: 46, flex: "1 1 160px", fontSize: 15 }}>
          Enregistrer
        </button>
        <button type="button" onClick={onFini} style={{ ...secondaryBtn, minHeight: 46 }}>
          Annuler
        </button>
        {id && initial && (
          <BoutonSupprimer
            onConfirmer={() => {
              c.supprimer("epargne", id);
              onFini();
            }}
          />
        )}
      </div>
    </div>
  );
}

function CarteObjectif({ e, cote, onOuvrir, lectureSeule }) {
  const CARTE = useCarteCompta();
  const v = e.valeurs;
  const pct = v.cible > 0 ? Math.min(100, Math.round((v.deja / v.cible) * 100)) : 0;
  const atteint = v.deja >= v.cible && v.cible > 0;
  const reste = Math.max(0, v.cible - v.deja);
  const mois = !atteint && v.par_mois > 0 ? Math.ceil(reste / v.par_mois) : null;
  const auteur = auteurTexte(e.auteur, cote);
  return (
    <button type="button" disabled={lectureSeule} onClick={onOuvrir} style={{ all: "unset", cursor: lectureSeule ? "default" : "pointer", display: "block", ...CARTE }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
        <div style={{ fontWeight: 700, fontSize: 15, color: PAPIER, overflowWrap: "anywhere" }}>{v.objectif}</div>
        <div style={{ fontSize: 13, color: atteint ? VERT_TXT : GRIS, fontWeight: 700, whiteSpace: "nowrap" }}>{pct}%</div>
      </div>
      <div style={{ height: 8, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden", margin: "8px 0" }}>
        <div style={{ width: `${pct}%`, height: "100%", borderRadius: 999, background: atteint ? VERT_TXT : ORANGE }} />
      </div>
      <div style={{ fontSize: 13, color: GRIS, fontVariantNumeric: "tabular-nums" }}>
        <span style={{ color: PAPIER, fontWeight: 600 }}>{fmtF(v.deja)}</span> / {fmtF(v.cible)} F
      </div>
      <div style={{ fontSize: 12.5, color: atteint ? VERT_TXT : GRIS, marginTop: 4 }}>
        {atteint ? "Objectif atteint 🎉" : mois ? `${fmtF(v.par_mois)} F / mois · encore ≈ ${mois} mois` : `Reste ${fmtF(reste)} F`}
      </div>
      {auteur && <div style={{ fontSize: 12, color: GRIS, marginTop: 4 }}>{auteur}</div>}
    </button>
  );
}

export function Epargne({ c, cote, accent, lectureSeule }) {
  const primaryBtn = useBoutonPrincipal();
  const [form, setForm] = useState(null);
  const objectifs = [...(c.epargnes || [])].sort((a, b) => b.valeurs.cible - a.valeurs.cible);
  const totalParMois = objectifs.reduce((s, e) => s + (e.valeurs.par_mois || 0), 0);
  const totalDeja = objectifs.reduce((s, e) => s + (e.valeurs.deja || 0), 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <p style={{ fontSize: 13.5, color: GRIS, margin: 0, lineHeight: 1.55 }}>
        {cote === "coach"
          ? "Les objectifs d'épargne du client et leur avancement."
          : "Fixez un ou plusieurs objectifs (une voiture, la scolarité, agrandir votre activité…). Vous voyez combien mettre de côté chaque mois et où vous en êtes."}
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <Tuile label="À épargner / mois" valeur={totalParMois} couleur={ORANGE} />
        <Tuile label="Déjà épargné" valeur={totalDeja} couleur={VERT_TXT} />
      </div>

      {!lectureSeule && !form && (
        <button type="button" onClick={() => setForm({ n: Date.now() })} style={{ ...primaryBtn(accent), minHeight: 48, fontSize: 15 }}>
          + Nouvel objectif d'épargne
        </button>
      )}
      {form && <FormEpargne key={form.n || form.id} c={c} accent={accent} initial={form.element} id={form.element?.id} onFini={() => setForm(null)} />}

      <div>
        <div style={{ fontSize: 12, color: GRIS, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>Mes objectifs · {objectifs.length}</div>
        {objectifs.length === 0 ? (
          <div style={{ fontSize: 13.5, color: GRIS }}>Aucun objectif pour le moment. Créez votre premier objectif d'épargne ci-dessus.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {objectifs.map((e) => (
              <CarteObjectif key={e.id} e={e} cote={cote} lectureSeule={lectureSeule} onOuvrir={() => setForm({ element: e, n: Date.now() })} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
