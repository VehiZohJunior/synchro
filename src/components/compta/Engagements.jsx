// « Mes créances », « Mes dettes » et « Opportunités ».
import { useState } from "react";
import { secondaryBtn } from "../../styles/tokens";
import { useBoutonPrincipal, useCarteCompta } from "../suivi/ui";
import { CHANCES, nettoyerEngagement, nettoyerOpportunite, resteEngagement, aujourdhuiIso } from "../../../shared/compta.js";
import { nouvelId } from "../../lib/fichesStore";
import { Puces, ChampMontant, Champ, BoutonSupprimer, Erreur } from "./ComptaUi";
import { FormMouvement } from "./Noter";
import { PAPIER, GRIS, VERT_TXT, ROUGE_TXT, ORANGE, fmtF, lireMontant, fmtJourCourt, auteurTexte } from "./styles";

const TEXTES = {
  creance: { titre: "Mes créances", ajouter: "+ Ajouter une créance (quelqu'un me doit)", nom: "Qui vous doit ?", payer: "Il m'a payé", vide: "Personne ne vous doit d'argent pour l'instant.", total: "Total de mes créances", soldes: "Déjà payés", couleur: ORANGE },
  dette: { titre: "Mes dettes", ajouter: "+ Ajouter une dette (je dois)", nom: "À qui devez-vous ?", payer: "J'ai payé", vide: "Vous ne devez rien pour l'instant.", total: "Total de mes dettes", soldes: "Déjà remboursés", couleur: ROUGE_TXT },
};
const TITRE = { fontSize: 12, color: GRIS, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, margin: "4px 0 8px" };

function FormEngagement({ c, type, initial, accent, onFini, prerempli }) {
  const primaryBtn = useBoutonPrincipal();
  const CARTE = useCarteCompta();
  const v0 = initial?.valeurs || prerempli;
  const [tiers, setTiers] = useState(v0?.tiers || "");
  const [montant, setMontant] = useState(v0?.montant ? String(v0.montant) : "");
  const [libelle, setLibelle] = useState(v0?.libelle || "");
  const [date, setDate] = useState(v0?.date || aujourdhuiIso());
  const [echeance, setEcheance] = useState(v0?.echeance || "");
  const [erreur, setErreur] = useState("");
  const t = TEXTES[type];
  const enregistrer = () => {
    const n = lireMontant(montant);
    if (!n) return setErreur("Indiquez un montant (par exemple 100 000).");
    try {
      c.enregistrer("engagement", nettoyerEngagement({ type, tiers, montant: n, libelle, date, echeance }), initial?.id);
      onFini();
    } catch (e) {
      setErreur(e.message);
    }
  };
  return (
    <div style={{ ...CARTE, border: `2px solid ${t.couleur}`, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontWeight: 700, color: t.couleur, fontSize: 15 }}>{initial ? "Modifier" : t.ajouter.replace("+ ", "")}</div>
      <Champ id="en-tiers" label={t.nom} valeur={tiers} onChange={setTiers} max={120} placeholder={type === "creance" ? "M. Konan" : "Fournisseur Bamba"} />
      <ChampMontant id="en-montant" label="Montant total (FCFA)" valeur={montant} onChange={setMontant} />
      <Champ id="en-libelle" label="C'est pour quoi ? (facultatif)" valeur={libelle} onChange={setLibelle} placeholder={type === "creance" ? "Livraison du 3 janvier" : "Marchandises à crédit"} />
      <Champ id="en-date" type="date" label="Depuis le" valeur={date} onChange={setDate} />
      <Champ id="en-echeance" type="date" label="Date promise pour le paiement (facultatif)" valeur={echeance} onChange={setEcheance} />
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" onClick={enregistrer} style={{ ...primaryBtn(accent), minHeight: 46, flex: "1 1 160px" }}>
          Enregistrer
        </button>
        <button type="button" onClick={onFini} style={{ ...secondaryBtn, minHeight: 46 }}>
          Annuler
        </button>
        {initial && (
          <BoutonSupprimer
            onConfirmer={() => {
              c.supprimer("engagement", initial.id);
              onFini();
            }}
          />
        )}
      </div>
      {initial && <div style={{ fontSize: 12, color: GRIS }}>Supprimer ne retire pas les paiements déjà notés : ils restent dans votre journal.</div>}
    </div>
  );
}

export function Engagements({ c, type, cote, accent, lectureSeule, nouveau, onNouveauVu }) {
  const primaryBtn = useBoutonPrincipal();
  const CARTE = useCarteCompta();
  const t = TEXTES[type];
  const [form, setForm] = useState(nouveau ? { mode: "ajout", n: 1 } : null); // { mode: ajout | modif | paiement, eng }
  const [voirSoldes, setVoirSoldes] = useState(false);
  const today = aujourdhuiIso();
  const liste = c.engagements.filter((e) => e.valeurs.type === type).map((e) => ({ e, ...resteEngagement(e, c.mouvements) }));
  const ouverts = liste.filter((x) => x.reste > 0).sort((a, b) => (a.e.valeurs.echeance || "9999").localeCompare(b.e.valeurs.echeance || "9999"));
  const soldes = liste.filter((x) => x.reste <= 0);
  const total = ouverts.reduce((s, x) => s + x.reste, 0);
  const fermer = () => {
    setForm(null);
    onNouveauVu?.();
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ ...CARTE, display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
        <span style={{ color: GRIS, fontSize: 13.5, fontWeight: 600 }}>
          {t.total} ({ouverts.length})
        </span>
        <span style={{ color: total ? t.couleur : PAPIER, fontWeight: 800, fontSize: 20, fontVariantNumeric: "tabular-nums" }}>{fmtF(total)} F</span>
      </div>

      {!lectureSeule && !form && (
        <button type="button" onClick={() => setForm({ mode: "ajout", n: Date.now() })} style={{ ...primaryBtn(accent), minHeight: 48, fontSize: 15 }}>
          {t.ajouter}
        </button>
      )}
      {form?.mode === "ajout" && <FormEngagement key={form.n} c={c} type={type} accent={accent} onFini={fermer} prerempli={form.prerempli} />}
      {form?.mode === "modif" && <FormEngagement key={form.eng.id} c={c} type={type} initial={form.eng} accent={accent} onFini={fermer} />}
      {form?.mode === "paiement" && <FormMouvement c={c} sens={type === "creance" ? "entree" : "sortie"} lien={{ eng: form.eng, reste: form.reste }} accent={accent} onFini={fermer} />}

      {ouverts.length === 0 ? (
        <div style={{ fontSize: 13.5, color: GRIS }}>{t.vide}</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {ouverts.map(({ e, reste, paye }) => {
            const v = e.valeurs;
            const retard = v.echeance && v.echeance < today;
            const auteur = auteurTexte(e.auteur, cote);
            return (
              <div key={e.id} style={CARTE}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
                  <div style={{ fontWeight: 700, fontSize: 15, color: PAPIER, overflowWrap: "anywhere" }}>{v.tiers}</div>
                  <div style={{ fontWeight: 800, fontSize: 16, color: t.couleur, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{fmtF(reste)} F</div>
                </div>
                {v.libelle && <div style={{ fontSize: 13, color: GRIS, marginTop: 2, overflowWrap: "anywhere" }}>{v.libelle}</div>}
                <div style={{ fontSize: 12.5, color: GRIS, marginTop: 3 }}>
                  {paye > 0 ? `Déjà payé ${fmtF(paye)} sur ${fmtF(v.montant)} · ` : ""}depuis le {fmtJourCourt(v.date)}
                </div>
                {v.echeance && <div style={{ fontSize: 12.5, marginTop: 2, color: retard ? ROUGE_TXT : GRIS, fontWeight: retard ? 700 : 400 }}>{retard ? `En retard : promis pour le ${fmtJourCourt(v.echeance)}` : `Promis pour le ${fmtJourCourt(v.echeance)}`}</div>}
                {auteur && <div style={{ fontSize: 12, color: GRIS, marginTop: 2 }}>{auteur}</div>}
                {!lectureSeule && (
                  <div style={{ display: "flex", gap: 6, marginTop: 9, flexWrap: "wrap" }}>
                    <button type="button" onClick={() => setForm({ mode: "paiement", eng: e, reste })} style={{ ...primaryBtn(type === "creance" ? "#8fbf98" : "#e3a08a"), color: "#16130f", padding: "8px 14px", fontSize: 13.5, minHeight: 40 }}>
                      {t.payer}
                    </button>
                    <button type="button" onClick={() => setForm({ mode: "modif", eng: e })} style={{ ...secondaryBtn, padding: "8px 14px", fontSize: 13.5, minHeight: 40 }}>
                      Modifier
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {soldes.length > 0 && (
        <div>
          <button type="button" aria-expanded={voirSoldes} onClick={() => setVoirSoldes(!voirSoldes)} style={{ all: "unset", cursor: "pointer", ...TITRE }}>
            {t.soldes} · {soldes.length} {voirSoldes ? "▾" : "▸"}
          </button>
          {voirSoldes && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {soldes.map(({ e }) => (
                <div key={e.id} style={{ ...CARTE, display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                  <span style={{ fontSize: 14, color: PAPIER, overflowWrap: "anywhere" }}>
                    {e.valeurs.tiers} <span style={{ color: VERT_TXT, fontSize: 12.5 }}>· payé ✓</span>
                  </span>
                  <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span style={{ fontSize: 13.5, color: GRIS, fontVariantNumeric: "tabular-nums" }}>{fmtF(e.valeurs.montant)} F</span>
                    {!lectureSeule && (
                      <button type="button" onClick={() => setForm({ mode: "modif", eng: e })} style={{ ...secondaryBtn, padding: "5px 10px", fontSize: 12 }}>
                        Modifier
                      </button>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FormOpportunite({ c, initial, accent, onFini }) {
  const primaryBtn = useBoutonPrincipal();
  const CARTE = useCarteCompta();
  const v0 = initial?.valeurs;
  const [titre, setTitre] = useState(v0?.titre || "");
  const [tiers, setTiers] = useState(v0?.tiers || "");
  const [montant, setMontant] = useState(v0 ? String(v0.montant) : "");
  const [date, setDate] = useState(v0?.date_prevue || "");
  const [chance, setChance] = useState(v0?.chance || "moyenne");
  const [note, setNote] = useState(v0?.note || "");
  const [erreur, setErreur] = useState("");
  const enregistrer = () => {
    const n = montant.trim() === "" ? 0 : lireMontant(montant);
    if (n === null) return setErreur("Le montant n'est pas lisible. Écrivez par exemple 500 000.");
    try {
      c.enregistrer("opportunite", nettoyerOpportunite({ titre, tiers, montant: n, date_prevue: date, chance, statut: v0?.statut || "en_cours", note }), initial?.id);
      onFini();
    } catch (e) {
      setErreur(e.message);
    }
  };
  return (
    <div style={{ ...CARTE, border: `2px solid ${accent}`, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontWeight: 700, color: PAPIER, fontSize: 15 }}>{initial ? "Modifier l'opportunité" : "Une opportunité"}</div>
      <Champ id="op-titre" label="L'opportunité" valeur={titre} onChange={setTitre} placeholder="Commande de 200 pagnes pour un mariage" />
      <Champ id="op-tiers" label="Avec qui ? (facultatif)" valeur={tiers} onChange={setTiers} max={120} placeholder="Mme Kouassi" />
      <ChampMontant id="op-montant" label="Montant espéré (FCFA)" valeur={montant} onChange={setMontant} />
      <Champ id="op-date" type="date" label="Pour quand ? (facultatif)" valeur={date} onChange={setDate} />
      <div>
        <div style={{ fontSize: 13, color: GRIS, fontWeight: 600, marginBottom: 6 }}>Chance que ça se fasse</div>
        <Puces options={CHANCES} valeur={chance} onChange={setChance} label="Chance que ça se fasse" couleur={accent} />
      </div>
      <Champ id="op-note" label="Note (facultatif)" valeur={note} onChange={setNote} max={400} placeholder="Rappeler lundi" />
      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" onClick={enregistrer} style={{ ...primaryBtn(accent), minHeight: 46, flex: "1 1 160px" }}>
          Enregistrer
        </button>
        <button type="button" onClick={onFini} style={{ ...secondaryBtn, minHeight: 46 }}>
          Annuler
        </button>
        {initial && (
          <BoutonSupprimer
            onConfirmer={() => {
              c.supprimer("opportunite", initial.id);
              onFini();
            }}
          />
        )}
      </div>
    </div>
  );
}

const MOT_CHANCE = { faible: "chance faible", moyenne: "chance moyenne", forte: "chance forte" };

export function Opportunites({ c, cote, accent, lectureSeule, nouveau, onNouveauVu }) {
  const primaryBtn = useBoutonPrincipal();
  const CARTE = useCarteCompta();
  const [form, setForm] = useState(nouveau ? { n: 1 } : null);
  const [gagnee, setGagnee] = useState(null); // opportunité tout juste gagnée → proposer « Mes créances »
  const [ajoutee, setAjoutee] = useState("");
  const [voir, setVoir] = useState(null);
  const enCours = c.opportunites.filter((o) => o.valeurs.statut === "en_cours").sort((a, b) => (a.valeurs.date_prevue || "9999").localeCompare(b.valeurs.date_prevue || "9999"));
  const gagnees = c.opportunites.filter((o) => o.valeurs.statut === "gagnee");
  const perdues = c.opportunites.filter((o) => o.valeurs.statut === "perdue");
  const total = enCours.reduce((s, o) => s + o.valeurs.montant, 0);
  const fermer = () => {
    setForm(null);
    onNouveauVu?.();
  };
  const changerStatut = (o, statut) => {
    c.enregistrer("opportunite", { ...o.valeurs, statut }, o.id);
    setAjoutee("");
    setGagnee(statut === "gagnee" && o.valeurs.montant > 0 ? o : null);
  };
  const ajouterCreance = () => {
    const v = gagnee.valeurs;
    c.enregistrer("engagement", nettoyerEngagement({ type: "creance", tiers: v.tiers || v.titre, montant: v.montant, libelle: v.titre, date: aujourdhuiIso(), echeance: "" }), nouvelId());
    setAjoutee(`${fmtF(v.montant)} F ajoutés à « Mes créances ».`);
    setGagnee(null);
  };

  const Carte = ({ o, actions }) => {
    const v = o.valeurs;
    const auteur = auteurTexte(o.auteur, cote);
    return (
      <div style={CARTE}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
          <div style={{ fontWeight: 700, fontSize: 15, color: PAPIER, overflowWrap: "anywhere" }}>{v.titre}</div>
          <div style={{ fontWeight: 800, fontSize: 15, color: PAPIER, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{fmtF(v.montant)} F</div>
        </div>
        <div style={{ fontSize: 12.5, color: GRIS, marginTop: 3 }}>{[v.tiers, v.date_prevue && `pour le ${fmtJourCourt(v.date_prevue)}`, MOT_CHANCE[v.chance]].filter(Boolean).join(" · ")}</div>
        {v.note && <div style={{ fontSize: 13, color: GRIS, marginTop: 3, overflowWrap: "anywhere" }}>{v.note}</div>}
        {auteur && <div style={{ fontSize: 12, color: GRIS, marginTop: 2 }}>{auteur}</div>}
        {!lectureSeule && actions}
      </div>
    );
  };
  const petitBtn = { ...secondaryBtn, padding: "8px 12px", fontSize: 13, minHeight: 40 };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ ...CARTE, display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
        <span style={{ color: GRIS, fontSize: 13.5, fontWeight: 600 }}>Espéré, en cours ({enCours.length})</span>
        <span style={{ color: PAPIER, fontWeight: 800, fontSize: 20, fontVariantNumeric: "tabular-nums" }}>{fmtF(total)} F</span>
      </div>
      {!lectureSeule && !form && (
        <button type="button" onClick={() => setForm({ n: Date.now() })} style={{ ...primaryBtn(accent), minHeight: 48, fontSize: 15 }}>
          + Une opportunité
        </button>
      )}
      {form && <FormOpportunite key={form.id || form.n} c={c} initial={form.o} accent={accent} onFini={fermer} />}

      {gagnee && (
        <div style={{ ...CARTE, borderColor: "rgba(107,143,113,0.6)" }}>
          <div style={{ fontSize: 14, color: PAPIER, lineHeight: 1.45 }}>Bravo ! Le client vous doit-il maintenant ces {fmtF(gagnee.valeurs.montant)} F ?</div>
          <div style={{ display: "flex", gap: 6, marginTop: 9, flexWrap: "wrap" }}>
            <button type="button" onClick={ajouterCreance} style={{ ...primaryBtn(accent), padding: "8px 14px", fontSize: 13.5, minHeight: 40 }}>
              Oui, ajouter à « Mes créances »
            </button>
            <button type="button" onClick={() => setGagnee(null)} style={petitBtn}>
              Non, c'est déjà payé ou plus tard
            </button>
          </div>
        </div>
      )}
      {ajoutee && <div role="status" style={{ fontSize: 13.5, color: VERT_TXT, fontWeight: 600 }}>{ajoutee}</div>}

      {enCours.length === 0 ? (
        <div style={{ fontSize: 13.5, color: GRIS }}>Aucune opportunité en cours. Notez ici les affaires possibles, avec leur montant : vous verrez ce qui peut arriver.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {enCours.map((o) => (
            <Carte
              key={o.id}
              o={o}
              actions={
                <div style={{ display: "flex", gap: 6, marginTop: 9, flexWrap: "wrap" }}>
                  <button type="button" onClick={() => changerStatut(o, "gagnee")} style={{ ...petitBtn, color: VERT_TXT }}>
                    Gagnée
                  </button>
                  <button type="button" onClick={() => changerStatut(o, "perdue")} style={{ ...petitBtn, color: ROUGE_TXT }}>
                    Perdue
                  </button>
                  <button type="button" onClick={() => setForm({ o, id: o.id })} style={petitBtn}>
                    Modifier
                  </button>
                </div>
              }
            />
          ))}
        </div>
      )}

      {[
        ["gagnee", "Gagnées", gagnees],
        ["perdue", "Perdues", perdues],
      ].map(([k, titre, l]) =>
        l.length ? (
          <div key={k}>
            <button type="button" aria-expanded={voir === k} onClick={() => setVoir(voir === k ? null : k)} style={{ all: "unset", cursor: "pointer", ...TITRE }}>
              {titre} · {l.length} · {fmtF(l.reduce((s, o) => s + o.valeurs.montant, 0))} F {voir === k ? "▾" : "▸"}
            </button>
            {voir === k && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {l.map((o) => (
                  <Carte
                    key={o.id}
                    o={o}
                    actions={
                      <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                        <button type="button" onClick={() => changerStatut(o, "en_cours")} style={petitBtn}>
                          Remettre en cours
                        </button>
                        <button type="button" onClick={() => setForm({ o, id: o.id })} style={petitBtn}>
                          Modifier
                        </button>
                      </div>
                    }
                  />
                ))}
              </div>
            )}
          </div>
        ) : null
      )}
    </div>
  );
}
