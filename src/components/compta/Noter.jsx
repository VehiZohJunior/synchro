// « Noter » : la journée du client (entrées, sorties, transferts) et les boutons de saisie rapide.
import { useState } from "react";
import { secondaryBtn } from "../../styles/tokens";
import { useBoutonPrincipal, useCarteCompta } from "../suivi/ui";
import { CATEGORIES, MOYENS, nettoyerMouvement, calculerBilan, resteEngagement, plusJours, aujourdhuiIso, periode } from "../../../shared/compta.js";
import { Puces, ChampMontant, Champ, Tuile, BoutonSupprimer, Erreur } from "./ComptaUi";
import { PAPIER, GRIS, BORD, CHAMP, ETIQ, VERT_TXT, ROUGE_TXT, ORANGE, fmtF, lireMontant, libelleMoyen, auteurTexte } from "./styles";

const TITRES = { entree: "+ Entrée d'argent", sortie: "− Sortie d'argent", transfert: "Transfert entre mes moyens" };
const COULEURS = { entree: VERT_TXT, sortie: ROUGE_TXT, transfert: ORANGE };

/** Formulaire d'un mouvement d'argent (nouveau ou modification). `lien` = paiement d'une créance/dette déjà choisie. */
export function FormMouvement({ c, sens, jour, initial, id, onFini, lien, accent }) {
  const primaryBtn = useBoutonPrincipal();
  const CARTE = useCarteCompta();
  const v0 = initial?.valeurs;
  const [date, setDate] = useState(v0?.date || jour || aujourdhuiIso());
  const [montant, setMontant] = useState(v0 ? String(v0.montant) : lien ? String(lien.reste) : "");
  const [libelle, setLibelle] = useState(v0?.libelle ?? (lien ? lien.eng.valeurs.tiers : ""));
  const [categorie, setCategorie] = useState(v0?.categorie || (lien ? (sens === "entree" ? "Paiement d'un client" : "Remboursement d'une dette") : ""));
  const [moyen, setMoyen] = useState(v0?.moyen || "especes");
  const [moyenVers, setMoyenVers] = useState(v0?.moyen_vers || "banque");
  const [lienId, setLienId] = useState(v0?.lien_id || lien?.eng.id || "");
  const [erreur, setErreur] = useState("");

  // Paiement d'une créance (entrée) ou d'une dette (sortie) encore ouverte.
  const typeLien = sens === "entree" ? "creance" : sens === "sortie" ? "dette" : null;
  const ouverts = typeLien
    ? c.engagements
        .filter((e) => e.valeurs.type === typeLien)
        .map((e) => ({ eng: e, reste: resteEngagement(e, c.mouvements.filter((m) => m.id !== id)).reste }))
        .filter((x) => x.reste > 0 || x.eng.id === lienId)
    : [];

  const choisirLien = (eid) => {
    setLienId(eid);
    const x = ouverts.find((o) => o.eng.id === eid);
    if (x) {
      if (!montant) setMontant(String(x.reste));
      if (!libelle) setLibelle(x.eng.valeurs.tiers);
      setCategorie(sens === "entree" ? "Paiement d'un client" : "Remboursement d'une dette");
    }
  };

  const enregistrer = () => {
    const n = lireMontant(montant);
    if (!n) return setErreur("Indiquez un montant (par exemple 15 000).");
    try {
      const valeurs = nettoyerMouvement({ date, sens, montant: n, libelle: sens === "transfert" ? libelle || `${libelleMoyen(moyen)} → ${libelleMoyen(moyenVers)}` : libelle.trim() || categorie, categorie, moyen, moyen_vers: moyenVers, lien_id: lienId });
      c.enregistrer("mouvement", valeurs, id);
      onFini();
    } catch (e) {
      setErreur(e.message);
    }
  };

  return (
    <div style={{ ...CARTE, border: `2px solid ${COULEURS[sens]}`, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontWeight: 700, color: COULEURS[sens], fontSize: 15 }}>{id && initial ? "Modifier · " : ""}{TITRES[sens]}</div>
      <ChampMontant id="cm-montant" label="Montant (FCFA)" valeur={montant} onChange={setMontant} autoFocus={!initial} />

      {typeLien && ouverts.length > 0 && !lien && (
        <div>
          <div style={ETIQ}>{sens === "entree" ? "Est-ce quelqu'un qui vous paie ce qu'il vous devait ?" : "Remboursez-vous ce que vous devez ?"}</div>
          <select value={lienId} onChange={(e) => choisirLien(e.target.value)} style={{ ...CHAMP, colorScheme: "dark" }} aria-label="Créance ou dette liée">
            <option value="">Non</option>
            {ouverts.map((o) => (
              <option key={o.eng.id} value={o.eng.id}>
                {o.eng.valeurs.tiers} · reste {fmtF(o.reste)} F
              </option>
            ))}
          </select>
        </div>
      )}
      {lien && (
        <div style={{ fontSize: 13.5, color: GRIS }}>
          {sens === "entree" ? "Paiement reçu de" : "Paiement à"} <strong style={{ color: PAPIER }}>{lien.eng.valeurs.tiers}</strong> · reste dû {fmtF(lien.reste)} F
        </div>
      )}

      <Champ id="cm-libelle" label={sens === "transfert" ? "Note (facultatif)" : "C'est pour quoi ?"} valeur={libelle} onChange={setLibelle} placeholder={sens === "transfert" ? "Dépôt à la banque" : sens === "entree" ? "Vente du jour" : "Carburant livraison"} />

      {sens !== "transfert" && (
        <div>
          <div style={ETIQ}>Catégorie</div>
          <Puces options={CATEGORIES[sens]} valeur={categorie} onChange={setCategorie} label="Catégorie" couleur={COULEURS[sens]} />
        </div>
      )}
      <div>
        <div style={ETIQ}>{sens === "transfert" ? "De" : sens === "entree" ? "Reçu en" : "Payé en"}</div>
        <Puces options={MOYENS} valeur={moyen} onChange={setMoyen} label="Moyen de paiement" couleur={COULEURS[sens]} />
      </div>
      {sens === "transfert" && (
        <div>
          <div style={ETIQ}>Vers</div>
          <Puces options={MOYENS} valeur={moyenVers} onChange={setMoyenVers} label="Vers" couleur={COULEURS[sens]} />
        </div>
      )}
      <Champ id="cm-date" type="date" label="Date" valeur={date} onChange={setDate} />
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
              c.supprimer("mouvement", id);
              onFini();
            }}
          />
        )}
      </div>
    </div>
  );
}

/** Une ligne de mouvement dans une liste (touchée → modification). */
export function LigneMouvement({ m, cote, onOuvrir, lectureSeule, avecDate }) {
  const CARTE = useCarteCompta();
  const v = m.valeurs;
  const couleur = COULEURS[v.sens];
  const detail = v.sens === "transfert" ? `${libelleMoyen(v.moyen)} → ${libelleMoyen(v.moyen_vers)}` : [v.categorie, libelleMoyen(v.moyen)].filter(Boolean).join(" · ");
  const auteur = auteurTexte(m.auteur, cote);
  return (
    <button type="button" disabled={lectureSeule} onClick={onOuvrir} style={{ all: "unset", cursor: lectureSeule ? "default" : "pointer", display: "flex", gap: 10, alignItems: "center", ...CARTE }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 14.5, color: PAPIER, overflowWrap: "anywhere" }}>{v.libelle || (v.sens === "transfert" ? "Transfert" : "—")}</div>
        <div style={{ fontSize: 12.5, color: GRIS, marginTop: 2 }}>
          {avecDate ? `${new Date(v.date + "T00:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" })} · ` : ""}
          {detail}
          {v.lien_id ? " · paiement lié" : ""}
        </div>
        {auteur && <div style={{ fontSize: 12, color: GRIS, marginTop: 2 }}>{auteur}</div>}
      </div>
      <div style={{ fontWeight: 700, fontSize: 15, color: couleur, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
        {v.sens === "entree" ? "+ " : v.sens === "sortie" ? "− " : "⇄ "}
        {fmtF(v.montant)}
      </div>
    </button>
  );
}

export function Noter({ c, cote, accent, lectureSeule, aller }) {
  const [jour, setJour] = useState(aujourdhuiIso());
  const [form, setForm] = useState(null); // { sens, element? }
  const b = calculerBilan(c, jour, jour);
  const duJour = c.mouvements.filter((m) => m.valeurs.date === jour).sort((x, y) => (y.created_at || "").localeCompare(x.created_at || ""));
  const ouvrir = (sens, element) => setForm({ sens, element, n: Date.now() });

  const Bouton = ({ children, onClick, couleur, plein, large }) => (
    <button type="button" onClick={onClick} style={{ minHeight: 50, borderRadius: 12, border: plein ? "none" : BORD, background: plein ? couleur : "transparent", color: plein ? "#16130f" : PAPIER, fontWeight: 700, fontSize: 15, cursor: "pointer", gridColumn: large ? "span 2" : undefined, fontFamily: "'Inter', sans-serif" }}>
      {children}
    </button>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button type="button" aria-label="Jour précédent" onClick={() => setJour(plusJours(jour, -1))} style={{ ...secondaryBtn, padding: "8px 12px" }}>
          ‹
        </button>
        <div style={{ flex: 1, textAlign: "center", fontWeight: 700, color: PAPIER, fontSize: 15 }}>
          {periode("jour", jour).libelle}
          {jour === aujourdhuiIso() ? <div style={{ fontSize: 12, color: GRIS, fontWeight: 500 }}>Aujourd'hui</div> : null}
        </div>
        <button type="button" aria-label="Jour suivant" onClick={() => setJour(plusJours(jour, 1))} style={{ ...secondaryBtn, padding: "8px 12px" }}>
          ›
        </button>
      </div>
      {jour !== aujourdhuiIso() && (
        <button type="button" onClick={() => setJour(aujourdhuiIso())} style={{ ...secondaryBtn, alignSelf: "center", padding: "6px 12px", fontSize: 12.5 }}>
          Revenir à aujourd'hui
        </button>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 6 }}>
        <Tuile label="Entrées" valeur={b.entrees} couleur={VERT_TXT} petit />
        <Tuile label="Sorties" valeur={b.sorties} couleur={ROUGE_TXT} petit />
        <Tuile label="Solde du jour" valeur={b.resultat} couleur={b.resultat < 0 ? ROUGE_TXT : VERT_TXT} signe petit />
      </div>

      {!lectureSeule && !form && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <Bouton plein couleur="#8fbf98" onClick={() => ouvrir("entree")}>
              + Entrée
            </Bouton>
            <Bouton plein couleur="#e3a08a" onClick={() => ouvrir("sortie")}>
              − Sortie
            </Bouton>
            <Bouton onClick={() => aller("creance", true)}>Mes créances</Bouton>
            <Bouton onClick={() => aller("dette", true)}>Mes dettes</Bouton>
            <Bouton large onClick={() => aller("opportunites", true)}>
              Une opportunité
            </Bouton>
          </div>
          <button type="button" onClick={() => ouvrir("transfert")} style={{ all: "unset", cursor: "pointer", color: GRIS, fontSize: 13, textDecoration: "underline", alignSelf: "center" }}>
            Déposer ou retirer : transfert entre espèces, Mobile Money et banque
          </button>
        </>
      )}
      {form && <FormMouvement key={form.n} c={c} sens={form.sens} jour={jour} initial={form.element} id={form.element?.id} accent={accent} onFini={() => setForm(null)} />}

      <div>
        <div style={{ fontSize: 12, color: GRIS, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>Les mouvements du jour · {duJour.length}</div>
        {duJour.length === 0 ? (
          <div style={{ fontSize: 13.5, color: GRIS }}>Rien de noté pour ce jour.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {duJour.map((m) => (
              <LigneMouvement key={m.id} m={m} cote={cote} lectureSeule={lectureSeule} onOuvrir={() => ouvrir(m.valeurs.sens, m)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
