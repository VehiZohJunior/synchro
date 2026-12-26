// Fiche outil à remplir, pensée d'abord pour le téléphone (marche aussi sur ordinateur et dans l'appli).
// - Tableau → carnet : « + Ajouter », une petite fiche par ligne, totaux et solde calculés seuls.
// - Formulaire → un ou plusieurs exemplaires remplis.
// - Grille → une colonne à la fois (Semaine 1, Produit 1…), totaux calculés seuls.
// - Messages → blancs à compléter, puis « Envoyer par WhatsApp ».
// - Cases → liste à cocher.  - Phrases à compléter → un petit champ dans la phrase.
// Tout s'enregistre pendant la saisie (lib/fichesStore.js), même sans réseau.
// Le client et son consultant remplissent la même fiche (cote = "client" ou "coach").
import { useEffect, useMemo, useRef, useState } from "react";
import { TOKENS, primaryBtn, secondaryBtn } from "../../styles/tokens";
import { MUTED, aujourdhui, fmtNombre, useBoutonPrincipal } from "./ui";
import { FeuilleFiche } from "./FicheOutil";
import { useFiches, nouvelId } from "../../lib/fichesStore";
import {
  calculerTableau,
  calculerGrille,
  cleCellule,
  colonnesCalculees,
  decouperBlancs,
  lireNombre,
  remplirBlancs,
  trierLignes,
  typeChamp,
  typeColonne,
  MAX_VALEUR,
} from "../../../shared/fiches.js";

const PAPIER = TOKENS.paper;
const BORD = "1px solid rgba(255,255,255,0.12)";
// 16 px : le téléphone ne zoome pas quand on touche le champ.
const CHAMP = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 14px",
  minHeight: 46,
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.16)",
  background: "rgba(255,255,255,0.05)",
  color: PAPIER,
  fontFamily: "'Inter', sans-serif",
  fontSize: 16,
  outline: "none",
};
const AUCUNE = {};
const ETIQUETTE = { display: "block", fontSize: 13, color: MUTED, margin: "0 0 6px", fontWeight: 600 };

const fmtCourt = (iso) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + "T00:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : iso || "");
const fmtMaj = (iso) =>
  iso ? new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Abidjan" }) : "";

const auteurTexte = (auteur, cote) => (!auteur ? "" : auteur === cote ? "par vous" : auteur === "coach" ? "par votre consultant" : "par le client");

// ---------- Indicateur d'enregistrement ----------
function Statut({ f, accent }) {
  const [texte, couleur] =
    f.statut === "erreur"
      ? [f.erreur, TOKENS.clayText]
      : f.statut === "hors-ligne"
        ? ["Sans réseau : gardé sur cet appareil, envoi automatique au retour du réseau", TOKENS.ember]
        : f.statut === "envoi"
          ? ["Enregistrement…", MUTED]
          : ["Enregistré ✓", accent];
  return (
    <div role="status" aria-live="polite" style={{ fontSize: 12.5, color: couleur, fontWeight: 600, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", minHeight: 18 }}>
      <span>{texte}</span>
      {f.statut === "erreur" && (
        <button type="button" onClick={f.reessayer} style={{ ...secondaryBtn, padding: "4px 10px", fontSize: 12 }}>
          Réessayer
        </button>
      )}
    </div>
  );
}

// ---------- Champ dans une phrase (« ……… ») ----------
function Blanc({ valeur, onChange, label, lectureSeule, accent }) {
  if (lectureSeule) {
    return <span style={{ fontWeight: 700, color: valeur ? PAPIER : MUTED, borderBottom: `1px dotted ${MUTED}`, padding: "0 4px" }}>{valeur || "………"}</span>;
  }
  return (
    <input
      value={valeur || ""}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      maxLength={MAX_VALEUR}
      placeholder="………"
      style={{
        display: "inline-block",
        width: `${Math.min(28, Math.max(7, (valeur || "").length + 2))}ch`,
        maxWidth: "100%",
        margin: "2px 4px",
        padding: "4px 8px",
        borderRadius: 8,
        border: "none",
        borderBottom: `2px solid ${accent}`,
        background: "rgba(255,255,255,0.07)",
        color: PAPIER,
        fontFamily: "'Inter', sans-serif",
        fontSize: 16,
        fontWeight: 600,
        outline: "none",
        verticalAlign: "baseline",
      }}
    />
  );
}

function PhraseATrous({ texte, prefixe, blancs, onBlanc, lectureSeule, accent, labelBase }) {
  return decouperBlancs(texte).map((m, i) =>
    "texte" in m ? (
      <span key={i}>{m.texte}</span>
    ) : (
      <Blanc key={i} valeur={blancs[`${prefixe}_${m.blanc}`]} onChange={(v) => onBlanc(`${prefixe}_${m.blanc}`, v)} label={`${labelBase}, case ${m.blanc + 1}`} lectureSeule={lectureSeule} accent={accent} />
    )
  );
}

// ---------- Interrupteur oui / non ----------
function Interrupteur({ actif, onChange, label, accent, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={actif}
      disabled={disabled}
      onClick={() => onChange(!actif)}
      style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, width: "100%", minHeight: 46, padding: "8px 2px", background: "transparent", border: "none", color: PAPIER, fontSize: 15, fontFamily: "'Inter', sans-serif", cursor: disabled ? "default" : "pointer", textAlign: "left" }}
    >
      <span>{label}</span>
      <span aria-hidden="true" style={{ flexShrink: 0, width: 46, height: 26, borderRadius: 13, background: actif ? accent : "rgba(255,255,255,0.12)", position: "relative", transition: "background .15s" }}>
        <span style={{ position: "absolute", top: 3, left: actif ? 23 : 3, width: 20, height: 20, borderRadius: "50%", background: PAPIER, transition: "left .15s" }} />
      </span>
    </button>
  );
}

// ---------- Saisie d'une ligne de tableau ou d'un formulaire ----------
const DATES_DU_JOUR = /^(date|date de la vente)$/i;

function FormLigne({ titre, cles, typeDe, depart, onEnregistrer, onSupprimer, onAnnuler, accent, nouveau }) {
  const btnP = useBoutonPrincipal();
  const entreeSortie = cles.includes("Entrée") && cles.includes("Sortie");
  const [valeurs, setValeurs] = useState(() => {
    if (depart) return { ...depart };
    const v = {};
    for (const c of cles) if (typeDe(c) === "date" && DATES_DU_JOUR.test(c)) v[c] = aujourdhui();
    return v;
  });
  const [sens, setSens] = useState(depart?.Sortie && !depart?.Entrée ? "Sortie" : "Entrée");
  const [erreur, setErreur] = useState("");
  const [confirmer, setConfirmer] = useState(false);
  const premier = useRef(null);

  useEffect(() => {
    premier.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, []);

  const changer = (c, v) => {
    setErreur("");
    setValeurs((x) => ({ ...x, [c]: v }));
  };

  const envoyer = (e) => {
    e.preventDefault();
    const out = {};
    for (const c of cles) {
      const v = valeurs[c];
      if (v === undefined || v === null || v === "" || v === false) continue;
      out[c] = v === true ? "oui" : typeof v === "string" ? v.trim() : v;
    }
    if (entreeSortie) {
      const montant = out[sens] ?? out[sens === "Entrée" ? "Sortie" : "Entrée"];
      delete out.Entrée;
      delete out.Sortie;
      if (montant !== undefined && montant !== "") out[sens] = montant;
    }
    const remplies = Object.entries(out).filter(([c, v]) => v !== "" && !(typeDe(c) === "date" && DATES_DU_JOUR.test(c)));
    if (!remplies.length) {
      setErreur("Remplissez au moins une case.");
      return;
    }
    for (const [c, v] of Object.entries(out)) {
      if (typeDe(c) === "nombre" && lireNombre(v) === null) {
        setErreur(`« ${c} » : écrivez seulement un nombre, par exemple 12 500.`);
        return;
      }
    }
    onEnregistrer(out);
  };

  const champs = cles.filter((c) => typeDe(c) !== "calcul" && !(entreeSortie && (c === "Entrée" || c === "Sortie")));
  // Avec Entrée / Sortie, le choix du sens et le montant viennent juste après la date.
  const posMontant = entreeSortie ? cles.slice(0, cles.indexOf("Entrée")).filter((c) => champs.includes(c)).length : -1;

  const rendreChamp = (c, i) => {
    const t = typeDe(c);
    const id = `fl-${titre}-${c}`.replace(/[^\w-]/g, "_");
    if (t === "case") return <Interrupteur key={c} actif={valeurs[c] === "oui" || valeurs[c] === true} onChange={(v) => changer(c, v ? "oui" : "")} label={c} accent={accent} />;
    return (
      <div key={c} style={{ marginBottom: 12 }}>
        <label htmlFor={id} style={ETIQUETTE}>
          {c}
        </label>
        {t === "long" ? (
          <textarea id={id} ref={i === 0 ? premier : undefined} value={valeurs[c] || ""} onChange={(e) => changer(c, e.target.value)} maxLength={MAX_VALEUR} rows={3} style={{ ...CHAMP, resize: "vertical", lineHeight: 1.45 }} />
        ) : (
          <input
            id={id}
            ref={i === 0 ? premier : undefined}
            type={t === "date" ? "date" : "text"}
            inputMode={t === "nombre" ? "decimal" : undefined}
            value={valeurs[c] || ""}
            onChange={(e) => changer(c, e.target.value)}
            maxLength={MAX_VALEUR}
            style={{ ...CHAMP, fontWeight: t === "nombre" ? 700 : 400, colorScheme: "dark" }}
          />
        )}
      </div>
    );
  };

  const blocMontant = entreeSortie && (
    <div key="montant" style={{ marginBottom: 12 }}>
      <div role="radiogroup" aria-label="Sens du mouvement" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
        {["Entrée", "Sortie"].map((s) => {
          const on = sens === s;
          const c = s === "Entrée" ? TOKENS.sageText : TOKENS.clayText;
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                const m = valeurs[sens] ?? valeurs[s];
                setSens(s);
                setValeurs((x) => ({ ...x, Entrée: s === "Entrée" ? m : "", Sortie: s === "Sortie" ? m : "" }));
              }}
              style={{ minHeight: 46, borderRadius: 10, border: on ? `2px solid ${c}` : BORD, background: on ? "rgba(255,255,255,0.06)" : "transparent", color: on ? c : PAPIER, fontWeight: 700, fontSize: 15, cursor: "pointer", fontFamily: "'Inter', sans-serif" }}
            >
              {s === "Entrée" ? "+ Entrée" : "− Sortie"}
            </button>
          );
        })}
      </div>
      <label htmlFor={`fl-${titre}-montant`.replace(/[^\w-]/g, "_")} style={ETIQUETTE}>
        Montant (FCFA)
      </label>
      <input
        id={`fl-${titre}-montant`.replace(/[^\w-]/g, "_")}
        type="text"
        inputMode="decimal"
        value={valeurs[sens] || ""}
        onChange={(e) => changer(sens, e.target.value)}
        maxLength={40}
        style={{ ...CHAMP, fontWeight: 700, fontSize: 18 }}
      />
    </div>
  );

  const elements = champs.map(rendreChamp);
  if (blocMontant) elements.splice(Math.min(posMontant, elements.length), 0, blocMontant);

  return (
    <form onSubmit={envoyer} style={{ border: `1px solid ${accent}`, borderRadius: 14, padding: 16, margin: "12px 0", background: "rgba(255,255,255,0.03)" }}>
      <div style={{ fontWeight: 700, fontSize: 16, color: PAPIER, marginBottom: 14 }}>{titre}</div>
      {elements}
      {erreur && (
        <div role="alert" style={{ color: TOKENS.clayText, fontSize: 13.5, margin: "4px 0 10px" }}>
          {erreur}
        </div>
      )}
      <button type="submit" style={{ ...btnP(accent), width: "100%", minHeight: 48, fontSize: 15 }}>
        {nouveau ? "Ajouter" : "Enregistrer les changements"}
      </button>
      <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
        <button type="button" onClick={onAnnuler} style={{ ...secondaryBtn, flex: 1, minHeight: 44 }}>
          Annuler
        </button>
        {onSupprimer &&
          (confirmer ? (
            <button type="button" onClick={onSupprimer} style={{ ...secondaryBtn, flex: 1, minHeight: 44, borderColor: TOKENS.clayText, color: TOKENS.clayText }}>
              Oui, supprimer
            </button>
          ) : (
            <button type="button" onClick={() => setConfirmer(true)} style={{ ...secondaryBtn, flex: 1, minHeight: 44, color: TOKENS.clayText }}>
              Supprimer
            </button>
          ))}
      </div>
    </form>
  );
}

// ---------- Carnet : lignes de tableau ou formulaires remplis ----------
function Carnet({ fiche, partie, lignes, typeDe, f, mod, lectureSeule, accent, cote }) {
  const btnP = useBoutonPrincipal();
  const cles = partie === "ligne" ? fiche.colonnes : fiche.champs;
  const [edition, setEdition] = useState(null); // null | "nouveau" | id
  const [tout, setTout] = useState(false);
  const tableau = partie === "ligne";
  const ordonnees = tableau ? trierLignes(fiche, lignes) : [...lignes].sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  const calc = tableau ? calculerTableau(fiche.colonnes, ordonnees) : null;
  const numero = new Map(ordonnees.map((l, i) => [l.id, i]));
  const affichees = [...ordonnees].reverse();
  const visibles = tout ? affichees : affichees.slice(0, 20);
  const colDate = cles.find((c) => typeDe(c) === "date");
  const colTitre = cles.find((c) => (typeDe(c) === "texte" || typeDe(c) === "court" || typeDe(c) === "long") && c !== colDate);
  const entreeSortie = cles.includes("Entrée") && cles.includes("Sortie");
  const colMontant = cles.find((c) => typeDe(c) === "nombre");
  const libelleAjout = tableau ? "Ajouter une ligne" : `Remplir un nouveau formulaire`;

  const enregistrer = (valeurs, id) => {
    f.enregistrerLigne(mod.key, fiche.key, partie, valeurs, id);
    setEdition(null);
  };

  return (
    <div>
      {tableau && Object.keys(calc.totaux).length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 8, marginBottom: 12 }}>
          {Object.entries(calc.totaux).map(([c, v]) => (
            <div key={c} style={{ background: "rgba(255,255,255,0.05)", borderRadius: 10, padding: "8px 10px" }}>
              <div style={{ fontSize: 11.5, color: MUTED }}>{c === "Entrée" ? "Entrées" : c === "Sortie" ? "Sorties" : `Total · ${c}`}</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: PAPIER }}>{fmtNombre(v)}</div>
            </div>
          ))}
          {calc.solde !== null && (
            <div style={{ background: calc.solde >= 0 ? "rgba(107,143,113,0.18)" : "rgba(180,101,74,0.2)", borderRadius: 10, padding: "8px 10px" }}>
              <div style={{ fontSize: 11.5, color: calc.solde >= 0 ? TOKENS.sageText : TOKENS.clayText }}>{calc.soldeCol}</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: calc.solde >= 0 ? TOKENS.sageText : TOKENS.clayText }}>{fmtNombre(calc.solde)}</div>
            </div>
          )}
        </div>
      )}

      {!lectureSeule && edition !== "nouveau" && (
        <button type="button" onClick={() => setEdition("nouveau")} style={{ ...btnP(accent), width: "100%", minHeight: 48, fontSize: 15 }}>
          + {libelleAjout}
        </button>
      )}
      {edition === "nouveau" && (
        <FormLigne titre={tableau ? "Nouvelle ligne" : `${fiche.titre} n° ${ordonnees.length + 1}`} cles={cles} typeDe={typeDe} onEnregistrer={(v) => enregistrer(v)} onAnnuler={() => setEdition(null)} accent={accent} nouveau />
      )}

      {ordonnees.length === 0 && edition !== "nouveau" && (
        <div style={{ fontSize: 13.5, color: MUTED, margin: "12px 0 4px", lineHeight: 1.5 }}>{lectureSeule ? "Rien n'a encore été rempli." : "Rien pour l'instant. Touchez le bouton ci-dessus pour commencer."}</div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
        {visibles.map((l) => {
          if (edition === l.id) {
            return (
              <FormLigne
                key={l.id}
                titre={tableau ? "Modifier la ligne" : `${fiche.titre} n° ${numero.get(l.id) + 1}`}
                cles={cles}
                typeDe={typeDe}
                depart={l.valeurs}
                onEnregistrer={(v) => enregistrer(v, l.id)}
                onSupprimer={() => {
                  f.supprimerLigne(mod.key, fiche.key, l.id);
                  setEdition(null);
                }}
                onAnnuler={() => setEdition(null)}
                accent={accent}
              />
            );
          }
          const v = l.valeurs || {};
          const i = numero.get(l.id);
          const colRepli = cles.find((c) => v[c] && v[c] !== "oui" && typeDe(c) !== "date" && typeDe(c) !== "nombre");
          const titre = (colTitre && v[colTitre]) || (colRepli && v[colRepli]) || (tableau ? "Ligne" : `${fiche.titre} n° ${i + 1}`);
          let montant = null;
          let couleur = PAPIER;
          if (entreeSortie && (v.Entrée || v.Sortie)) {
            montant = v.Entrée ? `+ ${fmtNombre(lireNombre(v.Entrée))}` : `− ${fmtNombre(lireNombre(v.Sortie))}`;
            couleur = v.Entrée ? TOKENS.sageText : TOKENS.clayText;
          } else if (colMontant && v[colMontant] && lireNombre(v[colMontant]) !== null) {
            montant = fmtNombre(lireNombre(v[colMontant]));
          }
          const details = cles
            .filter((c) => c !== colTitre && c !== colDate && !(entreeSortie && (c === "Entrée" || c === "Sortie")) && c !== (entreeSortie ? null : colMontant))
            .map((c) => {
              if (tableau && calc.calculees[c]) {
                const x = calc.parLigne[i]?.[c];
                return x === null || x === undefined ? null : `${c} : ${fmtNombre(x)}`;
              }
              if (!v[c]) return null;
              return v[c] === "oui" ? `${c} ✓` : `${c} : ${typeDe(c) === "date" ? fmtCourt(v[c]) : v[c]}`;
            })
            .filter(Boolean);
          const contenu = (
            <>
              <div style={{ minWidth: 0, flex: 1 }}>
                {!tableau && <div style={{ fontSize: 11.5, color: MUTED, marginBottom: 2 }}>{`${fiche.titre} n° ${i + 1}`}</div>}
                <div style={{ fontSize: 15, fontWeight: 600, color: PAPIER, overflowWrap: "anywhere" }}>{titre}</div>
                <div style={{ fontSize: 12.5, color: MUTED, marginTop: 3, lineHeight: 1.45, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {[colDate && v[colDate] ? fmtCourt(v[colDate]) : null, ...details].filter(Boolean).join(" · ")}
                </div>
                {l.auteur && l.auteur !== cote && <div style={{ fontSize: 11.5, color: MUTED, marginTop: 3, fontStyle: "italic" }}>Ajouté {auteurTexte(l.auteur, cote)}</div>}
              </div>
              {montant && <div style={{ fontSize: 15, fontWeight: 700, color: couleur, whiteSpace: "nowrap" }}>{montant}</div>}
            </>
          );
          const style = { display: "flex", gap: 12, alignItems: "flex-start", width: "100%", textAlign: "left", padding: "12px 14px", borderRadius: 12, border: BORD, background: "rgba(255,255,255,0.03)", fontFamily: "'Inter', sans-serif" };
          return lectureSeule ? (
            <div key={l.id} style={style}>
              {contenu}
            </div>
          ) : (
            <button key={l.id} type="button" onClick={() => setEdition(l.id)} aria-label={`Modifier : ${titre}`} style={{ ...style, cursor: "pointer", color: PAPIER }}>
              {contenu}
            </button>
          );
        })}
      </div>
      {affichees.length > visibles.length && (
        <button type="button" onClick={() => setTout(true)} style={{ ...secondaryBtn, width: "100%", marginTop: 10, minHeight: 44 }}>
          Voir les {affichees.length - visibles.length} plus anciennes
        </button>
      )}
    </div>
  );
}

// ---------- Formulaire unique (fiche à un seul exemplaire) : enregistré pendant la frappe ----------
function FormulaireUnique({ fiche, lignes, f, mod, lectureSeule }) {
  const existante = [...lignes].sort((a, b) => (a.created_at < b.created_at ? -1 : 1))[0];
  // Identifiant prêt d'avance : la première frappe crée le formulaire, les suivantes le complètent.
  const [idNouveau] = useState(nouvelId);
  const id = existante?.id || idNouveau;
  const valeurs = existante?.valeurs || {};
  const changer = (c, v) => {
    const suivantes = { ...valeurs, [c]: v };
    if (!v) delete suivantes[c];
    f.enregistrerLigne(mod.key, fiche.key, "exemplaire", suivantes, id);
  };
  return (
    <div>
      {fiche.champs.map((c) => {
        const t = typeChamp(c);
        const ident = `fu-${fiche.key}-${c}`.replace(/[^\w-]/g, "_");
        return (
          <div key={c} style={{ marginBottom: 14 }}>
            <label htmlFor={ident} style={ETIQUETTE}>
              {c}
            </label>
            {lectureSeule ? (
              <div style={{ fontSize: 15, color: valeurs[c] ? PAPIER : MUTED, whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{t === "date" ? fmtCourt(valeurs[c]) || "—" : valeurs[c] || "—"}</div>
            ) : t === "long" ? (
              <textarea id={ident} value={valeurs[c] || ""} onChange={(e) => changer(c, e.target.value)} maxLength={MAX_VALEUR} rows={3} style={{ ...CHAMP, resize: "vertical", lineHeight: 1.45 }} />
            ) : (
              <input id={ident} type={t === "date" ? "date" : "text"} inputMode={t === "nombre" ? "decimal" : undefined} value={valeurs[c] || ""} onChange={(e) => changer(c, e.target.value)} maxLength={MAX_VALEUR} style={{ ...CHAMP, colorScheme: "dark" }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Grille : une colonne à la fois ----------
function Grille({ fiche, doc, f, mod, lectureSeule, accent }) {
  const [col, setCol] = useState(0);
  const g = fiche.grille;
  const cellules = doc.cellules || AUCUNE;
  const res = useMemo(() => calculerGrille(g, cellules), [g, cellules]);
  const numeriques = useMemo(() => {
    const s = new Set();
    for (const fo of Object.values(res.formules)) [...(fo.plus || []), ...(fo.moins || []), ...(fo.pourcent || []), ...(fo.division || [])].forEach((x) => s.add(x));
    if (Object.keys(res.colonnesCalculees).length) g.lignes.forEach((l) => s.add(l.libelle));
    return s;
  }, [res, g]);
  const colonne = g.colonnes[col];
  const colCalculee = !!res.colonnesCalculees[colonne];

  return (
    <div>
      <div role="tablist" aria-label="Colonne à remplir" style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4, marginBottom: 12, scrollbarWidth: "thin" }}>
        {g.colonnes.map((c, i) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={i === col}
            onClick={() => setCol(i)}
            style={{ flexShrink: 0, minHeight: 40, padding: "8px 14px", borderRadius: 999, border: i === col ? `2px solid ${accent}` : BORD, background: i === col ? "rgba(255,255,255,0.07)" : "transparent", color: PAPIER, fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "'Inter', sans-serif" }}
          >
            {c}
          </button>
        ))}
      </div>
      {colCalculee && <div style={{ fontSize: 13, color: MUTED, marginBottom: 10 }}>Cette colonne se calcule toute seule à partir des autres.</div>}
      <div role="tabpanel" aria-label={colonne}>
        {g.lignes.map((l) => {
          if (l.section) {
            return (
              <div key={l.libelle} style={{ fontSize: 11.5, color: accent, textTransform: "uppercase", letterSpacing: 0.6, fontWeight: 700, margin: "16px 0 8px" }}>
                {l.libelle}
              </div>
            );
          }
          const k = cleCellule(l.libelle, colonne);
          const calcule = k in res.valeurs;
          const id = `gr-${fiche.key}-${l.libelle}-${colonne}`.replace(/[^\w-]/g, "_");
          return (
            <div key={l.libelle} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
              <label htmlFor={calcule ? undefined : id} style={{ flex: 1, minWidth: 0, fontSize: 14, color: PAPIER, fontWeight: l.fort ? 700 : 400, lineHeight: 1.35 }}>
                {l.libelle}
              </label>
              {calcule ? (
                <div style={{ width: "42%", maxWidth: 180, textAlign: "right", fontSize: 16, fontWeight: 700, color: res.valeurs[k] === null ? MUTED : PAPIER }}>
                  {res.valeurs[k] === null ? "—" : fmtNombre(res.valeurs[k])}
                  <div style={{ fontSize: 11, color: MUTED, fontWeight: 400 }}>calculé</div>
                </div>
              ) : lectureSeule ? (
                <div style={{ width: "42%", maxWidth: 180, textAlign: "right", fontSize: 15, color: cellules[k] ? PAPIER : MUTED }}>{cellules[k] || "—"}</div>
              ) : (
                <input
                  id={id}
                  value={cellules[k] || ""}
                  inputMode={numeriques.has(l.libelle) ? "decimal" : undefined}
                  onChange={(e) => f.modifierDocument(mod.key, fiche.key, { cellules: { [k]: e.target.value } })}
                  maxLength={MAX_VALEUR}
                  style={{ ...CHAMP, width: "42%", maxWidth: 180, minHeight: 42, padding: "8px 10px", textAlign: numeriques.has(l.libelle) ? "right" : "left" }}
                />
              )}
            </div>
          );
        })}
      </div>
      {col < g.colonnes.length - 1 && (
        <button type="button" onClick={() => setCol(col + 1)} style={{ ...secondaryBtn, width: "100%", marginTop: 12, minHeight: 44 }}>
          Colonne suivante : {g.colonnes[col + 1]} →
        </button>
      )}
    </div>
  );
}

// ---------- Messages à envoyer ----------
function Messages({ fiche, blancs, onBlanc, lectureSeule, accent }) {
  const [copie, setCopie] = useState(null);
  return fiche.messages.map((m, i) => {
    const texte = remplirBlancs(m.texte, blancs, `m${i}`);
    const reste = decouperBlancs(m.texte).some((x) => "blanc" in x && !(blancs[`m${i}_${x.blanc}`] || "").trim());
    const copier = async () => {
      try {
        await navigator.clipboard.writeText(texte);
        setCopie(i);
        setTimeout(() => setCopie(null), 2000);
      } catch {
        setCopie(null);
      }
    };
    return (
      <div key={m.titre} style={{ marginBottom: 18 }}>
        <div style={{ fontWeight: 700, fontSize: 15, color: PAPIER, marginBottom: 8 }}>{m.titre}</div>
        <div style={{ fontSize: 15.5, lineHeight: 1.9, color: PAPIER, padding: "10px 14px", borderLeft: `3px solid ${accent}`, background: "rgba(255,255,255,0.04)", borderRadius: "0 10px 10px 0" }}>
          <PhraseATrous texte={m.texte} prefixe={`m${i}`} blancs={blancs} onBlanc={onBlanc} lectureSeule={lectureSeule} accent={accent} labelBase={m.titre} />
        </div>
        {reste && !lectureSeule && <div style={{ fontSize: 12.5, color: MUTED, marginTop: 6 }}>Complétez les cases avant d'envoyer.</div>}
        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
          <a href={`https://wa.me/?text=${encodeURIComponent(texte)}`} target="_blank" rel="noopener noreferrer" style={{ ...primaryBtn("#25D366"), textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 44, flex: "1 1 200px" }}>
            Envoyer par WhatsApp
          </a>
          <button type="button" onClick={copier} style={{ ...secondaryBtn, minHeight: 44, flex: "1 1 120px" }}>
            {copie === i ? "Copié ✓" : "Copier"}
          </button>
        </div>
      </div>
    );
  });
}

// ---------- La fiche complète ----------
export function FicheRemplir({ clientId, mod, fiche, nom, accent = TOKENS.sage, cote = "client", lectureSeule = false }) {
  const f = useFiches(clientId);
  const k = `${mod.key}:${fiche.key}`;
  const saisie = f.saisies[k];
  const doc = saisie?.document || {};
  const blancs = doc.blancs || {};
  const lignes = useMemo(() => Object.values(f.lignes).filter((l) => l.module === mod.key && l.fiche === fiche.key), [f.lignes, mod.key, fiche.key]);
  const [feuille, setFeuille] = useState(false);
  const [impression, setImpression] = useState(false);
  const calculees = useMemo(() => (fiche.colonnes ? colonnesCalculees(fiche.colonnes) : {}), [fiche.colonnes]);
  const typeCol = (c) => typeColonne(c, calculees);
  const typeCh = (c) => typeChamp(c);

  useEffect(() => {
    if (!impression) return;
    window.print();
    setImpression(false);
  }, [impression]);

  const onBlanc = (cle, v) => f.modifierDocument(mod.key, fiche.key, { blancs: { [cle]: v } });
  const cochees = new Set(doc.cochees || []);
  const basculerCase = (i) => {
    const s = new Set(cochees);
    if (s.has(i)) s.delete(i);
    else s.add(i);
    f.modifierDocument(mod.key, fiche.key, { cochees: [...s].sort((a, b) => a - b) });
  };

  // Dernière mise à jour, et par qui.
  const maj = [saisie && { t: saisie.updated_at, a: saisie.auteur }, ...lignes.map((l) => ({ t: l.updated_at, a: l.auteur }))].filter((x) => x && x.t).sort((a, b) => (a.t < b.t ? 1 : -1))[0];
  const vide = !saisie && lignes.length === 0;
  const saisieImpression = { document: doc, lignes };

  return (
    <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 14, marginTop: 4 }}>
      <div style={{ fontSize: 14, color: MUTED, lineHeight: 1.55, marginBottom: 10 }}>{fiche.consigne}</div>
      {!lectureSeule && <Statut f={f} accent={accent === TOKENS.sage ? TOKENS.sageText : accent} />}
      {!f.charge && vide && <div style={{ fontSize: 13, color: MUTED, margin: "8px 0" }}>Chargement…</div>}

      <div style={{ marginTop: 12 }}>
        {fiche.colonnes && <Carnet fiche={fiche} partie="ligne" lignes={lignes.filter((l) => l.partie === "ligne")} typeDe={typeCol} f={f} mod={mod} lectureSeule={lectureSeule} accent={accent} cote={cote} />}

        {fiche.champs &&
          (fiche.exemplaires > 1 ? (
            <div style={{ marginTop: fiche.colonnes ? 18 : 0 }}>
              <Carnet fiche={fiche} partie="exemplaire" lignes={lignes.filter((l) => l.partie === "exemplaire")} typeDe={typeCh} f={f} mod={mod} lectureSeule={lectureSeule} accent={accent} cote={cote} />
            </div>
          ) : (
            <FormulaireUnique fiche={fiche} lignes={lignes.filter((l) => l.partie === "exemplaire")} f={f} mod={mod} lectureSeule={lectureSeule} />
          ))}

        {fiche.grille && (
          <div style={{ marginTop: fiche.colonnes || fiche.champs ? 18 : 0 }}>
            <Grille fiche={fiche} doc={doc} f={f} mod={mod} lectureSeule={lectureSeule} accent={accent} />
          </div>
        )}

        {fiche.messages && <Messages fiche={fiche} blancs={blancs} onBlanc={onBlanc} lectureSeule={lectureSeule} accent={accent} />}

        {fiche.cases && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {fiche.cases.map((c, i) => {
              const on = cochees.has(i);
              return (
                <button
                  key={c}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  disabled={lectureSeule}
                  onClick={() => basculerCase(i)}
                  style={{ display: "flex", gap: 12, alignItems: "flex-start", width: "100%", textAlign: "left", minHeight: 46, padding: "10px 12px", borderRadius: 12, border: on ? `1px solid ${accent}` : BORD, background: on ? "rgba(255,255,255,0.05)" : "transparent", color: PAPIER, fontSize: 15, lineHeight: 1.4, cursor: lectureSeule ? "default" : "pointer", fontFamily: "'Inter', sans-serif" }}
                >
                  <span aria-hidden="true" style={{ flexShrink: 0, width: 22, height: 22, borderRadius: 6, border: on ? "none" : "2px solid rgba(255,255,255,0.35)", background: on ? accent : "transparent", color: TOKENS.ink, display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 14 }}>
                    {on ? "✓" : ""}
                  </span>
                  <span style={{ textDecoration: on ? "line-through" : "none", opacity: on ? 0.75 : 1 }}>{c}</span>
                </button>
              );
            })}
          </div>
        )}

        {fiche.etapes && (
          <ol style={{ margin: fiche.grille || fiche.colonnes ? "18px 0 0" : 0, paddingLeft: 22, fontSize: 15.5, lineHeight: 2, color: PAPIER }}>
            {fiche.etapes.map((e, i) => (
              <li key={e} style={{ marginBottom: 6 }}>
                <PhraseATrous texte={e} prefixe={`e${i}`} blancs={blancs} onBlanc={onBlanc} lectureSeule={lectureSeule} accent={accent} labelBase={`Étape ${i + 1}`} />
              </li>
            ))}
          </ol>
        )}
      </div>

      {maj && (
        <div style={{ fontSize: 12, color: MUTED, marginTop: 14 }}>
          Dernière mise à jour le {fmtMaj(maj.t)} {auteurTexte(maj.a, cote)}
        </div>
      )}
      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        <button type="button" aria-pressed={feuille} onClick={() => setFeuille(!feuille)} style={{ ...secondaryBtn, fontSize: 13, minHeight: 42, flex: "1 1 160px" }}>
          {feuille ? "Masquer la feuille" : "Voir la feuille remplie"}
        </button>
        <button type="button" onClick={() => setImpression(true)} style={{ ...secondaryBtn, fontSize: 13, minHeight: 42, flex: "1 1 160px" }}>
          Imprimer la fiche remplie
        </button>
      </div>
      {feuille && (
        <div style={{ marginTop: 12, overflowX: "auto" }}>
          <FeuilleFiche mod={mod} fiche={fiche} nom={nom} saisie={saisieImpression} />
        </div>
      )}
      {impression && (
        <div className="synchro-cache-ecran">
          <FeuilleFiche mod={mod} fiche={fiche} nom={nom} saisie={saisieImpression} impression />
        </div>
      )}
    </div>
  );
}
