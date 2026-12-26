// Charges du mois, en deux natures : « Charges entreprise » et « Charges personnelles ».
// Les dépenses fixes qui reviennent chaque mois ; le total par mois et sur l'année se calcule tout seul.
import { useState } from "react";
import { secondaryBtn } from "../../styles/tokens";
import { useBoutonPrincipal, useCarteCompta } from "../suivi/ui";
import { CATEGORIES_CHARGES, nettoyerCharge } from "../../../shared/compta.js";
import { Puces, ChampMontant, Champ, Tuile, BoutonSupprimer, Erreur } from "./ComptaUi";
import { PAPIER, GRIS, ETIQ, ROUGE_TXT, ORANGE, fmtF, lireMontant, auteurTexte } from "./styles";

// Textes propres à chaque nature de charge.
const TEXTES = {
  entreprise: {
    exemplesPlaceholderCat: "Ex : commission bancaire",
    exemplesPlaceholderLib: "Ex : loyer du magasin",
    aide: {
      client: "Notez ici ce que votre entreprise paie chaque mois : loyer du local, salaires, électricité, fournitures… Vous voyez tout de suite combien votre activité vous coûte.",
      coach: "Les charges fixes que l'entreprise paie chaque mois. Le total se calcule tout seul.",
    },
  },
  personnelle: {
    exemplesPlaceholderCat: "Ex : scolarité des enfants",
    exemplesPlaceholderLib: "Ex : loyer de la maison",
    aide: {
      client: "Notez ici vos dépenses personnelles de chaque mois : loyer de la maison, factures, nourriture… Vous voyez tout de suite combien votre mois vous coûte.",
      coach: "Les charges personnelles que le client paie chaque mois. Le total se calcule tout seul.",
    },
  },
};

function FormCharge({ c, accent, initial, id, onFini, nature, categories }) {
  const primaryBtn = useBoutonPrincipal();
  const CARTE = useCarteCompta();
  const v0 = initial?.valeurs;
  const connue = v0 ? categories.includes(v0.categorie) : true;
  const [categorie, setCategorie] = useState(v0?.categorie || "");
  const [autre, setAutre] = useState(v0 ? !connue : false);
  const [libelle, setLibelle] = useState(v0?.libelle || "");
  const [montant, setMontant] = useState(v0 ? String(v0.montant) : "");
  const [erreur, setErreur] = useState("");
  const txt = TEXTES[nature];

  const choisir = (k) => {
    if (k === "Autre") {
      setAutre(true);
      setCategorie("");
    } else {
      setAutre(false);
      setCategorie(k);
    }
  };

  const enregistrer = () => {
    const n = lireMontant(montant);
    if (!categorie.trim()) return setErreur("Choisissez une catégorie.");
    if (!n) return setErreur("Indiquez un montant (par exemple 50 000).");
    try {
      const valeurs = nettoyerCharge({ nature, categorie: categorie.trim(), libelle: libelle.trim(), montant: n });
      c.enregistrer("charge", valeurs, id);
      onFini();
    } catch (e) {
      setErreur(e.message);
    }
  };

  return (
    <div style={{ ...CARTE, border: `2px solid ${accent}`, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontWeight: 700, color: PAPIER, fontSize: 15 }}>{id && initial ? "Modifier une charge" : "Nouvelle charge mensuelle"}</div>
      <div>
        <div style={ETIQ}>Catégorie</div>
        <Puces options={[...categories, "Autre"]} valeur={autre ? "Autre" : categorie} onChange={choisir} label="Catégorie de la charge" couleur={accent} />
      </div>
      {autre && <Champ id="ch-cat" label="Votre catégorie" valeur={categorie} onChange={setCategorie} placeholder={txt.exemplesPlaceholderCat} max={60} />}
      <ChampMontant id="ch-montant" label="Montant par mois (FCFA)" valeur={montant} onChange={setMontant} autoFocus={!initial} />
      <Champ id="ch-lib" label="Précision (facultatif)" valeur={libelle} onChange={setLibelle} placeholder={txt.exemplesPlaceholderLib} max={120} />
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
              c.supprimer("charge", id);
              onFini();
            }}
          />
        )}
      </div>
    </div>
  );
}

function LigneCharge({ e, cote, onOuvrir, lectureSeule }) {
  const CARTE = useCarteCompta();
  const v = e.valeurs;
  const auteur = auteurTexte(e.auteur, cote);
  return (
    <button type="button" disabled={lectureSeule} onClick={onOuvrir} style={{ all: "unset", cursor: lectureSeule ? "default" : "pointer", display: "flex", gap: 10, alignItems: "center", ...CARTE }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 14.5, color: PAPIER, overflowWrap: "anywhere" }}>{v.categorie}</div>
        {v.libelle && <div style={{ fontSize: 12.5, color: GRIS, marginTop: 2 }}>{v.libelle}</div>}
        {auteur && <div style={{ fontSize: 12, color: GRIS, marginTop: 2 }}>{auteur}</div>}
      </div>
      <div style={{ fontWeight: 700, fontSize: 15, color: ROUGE_TXT, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{fmtF(v.montant)}</div>
    </button>
  );
}

// nature = "entreprise" | "personnelle". Les anciennes charges (sans nature) sont rangées en « personnelles ».
export function Charges({ c, cote, accent, lectureSeule, nature = "personnelle" }) {
  const primaryBtn = useBoutonPrincipal();
  const CARTE = useCarteCompta();
  const [form, setForm] = useState(null); // { element?, id? }
  const categories = CATEGORIES_CHARGES[nature] || CATEGORIES_CHARGES.personnelle;
  const txt = TEXTES[nature];
  const toutes = c.charges || [];
  const natureDe = (e) => (e.valeurs.nature || "personnelle");
  const charges = [...toutes].filter((e) => natureDe(e) === nature).sort((a, b) => b.valeurs.montant - a.valeurs.montant);
  // Bilan qui réunit les deux types de charges (entreprise + personnelles), vu depuis les deux onglets.
  const totalEntreprise = toutes.filter((e) => natureDe(e) === "entreprise").reduce((s, e) => s + e.valeurs.montant, 0);
  const totalPerso = toutes.filter((e) => natureDe(e) === "personnelle").reduce((s, e) => s + e.valeurs.montant, 0);
  const totalGlobal = totalEntreprise + totalPerso;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <p style={{ fontSize: 13.5, color: GRIS, margin: 0, lineHeight: 1.55 }}>{cote === "coach" ? txt.aide.coach : txt.aide.client}</p>

      <div style={{ ...CARTE, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ fontSize: 11.5, color: GRIS, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>Toutes mes charges du mois</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <Tuile label="Charges entreprise" valeur={totalEntreprise} couleur={ORANGE} />
          <Tuile label="Charges personnelles" valeur={totalPerso} couleur={ROUGE_TXT} />
          <Tuile label="Total par mois" valeur={totalGlobal} couleur={PAPIER} />
          <Tuile label="Sur l'année (× 12)" valeur={totalGlobal * 12} couleur={GRIS} />
        </div>
      </div>

      {!lectureSeule && !form && (
        <button type="button" onClick={() => setForm({ n: Date.now() })} style={{ ...primaryBtn(accent), minHeight: 48, fontSize: 15 }}>
          + Ajouter une charge
        </button>
      )}
      {form && <FormCharge key={form.n || form.id} c={c} accent={accent} initial={form.element} id={form.element?.id} onFini={() => setForm(null)} nature={nature} categories={categories} />}

      <div>
        <div style={{ fontSize: 12, color: GRIS, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>Mes charges · {charges.length}</div>
        {charges.length === 0 ? (
          <div style={{ fontSize: 13.5, color: GRIS }}>Aucune charge notée. Ajoutez votre première charge du mois ci-dessus.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {charges.map((e) => (
              <LigneCharge key={e.id} e={e} cote={cote} lectureSeule={lectureSeule} onOuvrir={() => setForm({ element: e, n: Date.now() })} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
