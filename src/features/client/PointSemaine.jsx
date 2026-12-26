// Point de la semaine (MON ESPACE PERSO) : 2 minutes au téléphone, du vendredi au dimanche soir.
// Actions de la semaine (le plan se met à jour en même temps), semaine en un mot, réussite, blocage,
// 3 priorités, question au consultant. Enregistré pendant la saisie, même sans réseau (lib/pointStore.js).
import { useState } from "react";
import { TOKENS, secondaryBtn } from "../../styles/tokens";
import { Carte, Libelle, MUTED, fmtJour, useBoutonPrincipal } from "../../components/suivi/ui";
import { usePoint } from "../../lib/pointStore";
import { METEOS, CHOIX_ACTION, MAX_TEXTE, MAX_COURT, actionsDuPoint, libelleSemaine } from "../../../shared/points.js";

const VERT = TOKENS.sage;
const PAPIER = TOKENS.paper;
const BORD = "1px solid rgba(255,255,255,0.12)";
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
const ETIQUETTE = { display: "block", fontSize: 14, color: PAPIER, margin: "0 0 8px", fontWeight: 700 };
const COULEUR_METEO = { bonne: TOKENS.sageText, moyenne: TOKENS.ember, difficile: TOKENS.clayText };
const COULEUR_ACTION = { fait: TOKENS.sageText, en_cours: TOKENS.ember, a_faire: TOKENS.clayText };
const ORDRE_ACTION = { fait: 0, en_cours: 1, a_faire: 2 };

const fmtLe = (iso) => (iso ? new Date(iso).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Abidjan" }) : "");

/** Carte de l'accueil : où en est le point de cette semaine. */
export function CartePoint({ clientId, aller, lectureSeule }) {
  const p = usePoint(clientId);
  const btnP = useBoutonPrincipal();
  if (!p.semaine || lectureSeule) return null;
  const envoye = p.pointCourant?.statut === "envoye";
  const [titre, texte, couleur] = !p.semaine.ouvert
    ? ["Mon point de la semaine", `Il s'ouvre le vendredi ${fmtJour(p.semaine.vendredi).replace(/ \d{4}$/, "")}. 2 minutes pour faire le point avec votre consultant.`, MUTED]
    : envoye
      ? ["Point de la semaine envoyé ✓", "Merci ! Votre consultant le lira avant votre prochaine séance.", TOKENS.sageText]
      : ["Votre point de la semaine", "À faire avant dimanche soir : 2 minutes, sur votre téléphone.", TOKENS.ember];
  return (
    <button type="button" onClick={() => aller("point")} style={{ all: "unset", cursor: "pointer", display: "block", marginBottom: 16 }}>
      <Carte accent={p.semaine.ouvert && !envoye ? "rgba(226,113,29,0.5)" : envoye ? "rgba(107,143,113,0.45)" : undefined}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 220px", minWidth: 0 }}>
            <Libelle color={couleur} style={{ marginBottom: 4 }}>
              {titre}
            </Libelle>
            <div style={{ fontSize: 14, color: PAPIER, lineHeight: 1.45 }}>{texte}</div>
          </div>
          {p.semaine.ouvert && !envoye && <span style={{ ...btnP(TOKENS.ember), padding: "10px 16px", fontSize: 14, flex: "1 1 auto", textAlign: "center", maxWidth: 260 }}>Faire mon point</span>}
        </div>
      </Carte>
    </button>
  );
}

function Statut({ p }) {
  const [texte, couleur] =
    p.statut === "erreur"
      ? [p.erreur, TOKENS.clayText]
      : p.statut === "hors-ligne"
        ? [p.aEnvoyer ? "Sans réseau : votre point partira tout seul dès le retour du réseau" : "Sans réseau : gardé sur cet appareil, envoi automatique au retour du réseau", TOKENS.ember]
        : p.statut === "envoi"
          ? ["Enregistrement…", MUTED]
          : ["Enregistré ✓", TOKENS.sageText];
  return (
    <div role="status" aria-live="polite" style={{ fontSize: 12.5, color: couleur, fontWeight: 600, minHeight: 18, marginBottom: 12 }}>
      {texte}
    </div>
  );
}

function Choix({ options, valeur, onChange, couleurs, label, petit }) {
  return (
    <div role="radiogroup" aria-label={label} style={{ display: "grid", gridTemplateColumns: `repeat(${options.length}, 1fr)`, gap: 6 }}>
      {options.map((o) => {
        const on = valeur === o.key;
        const c = couleurs[o.key];
        return (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.key)}
            style={{ minHeight: petit ? 40 : 46, borderRadius: 10, border: on ? `2px solid ${c}` : BORD, background: on ? "rgba(255,255,255,0.07)" : "transparent", color: on ? c : PAPIER, fontWeight: 700, fontSize: petit ? 13.5 : 15, cursor: "pointer", fontFamily: "'Inter', sans-serif", padding: "0 4px" }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// ---------- Le formulaire du point ----------
function FormPoint({ p, actions, setActions, onEnvoi }) {
  const btnP = useBoutonPrincipal();
  const b = p.brouillon;
  const { lundi, dimanche } = p.semaine;
  const liste = actionsDuPoint(actions, lundi, dimanche, b.actions.map((a) => a.action_id));
  const entree = (id) => b.actions.find((a) => a.action_id === id);
  const [verifie, setVerifie] = useState(false);

  const choisirStatut = (a, statut) => {
    const autres = b.actions.filter((x) => x.action_id !== a.id);
    p.modifier({ actions: [...autres, { action_id: a.id, statut, pourquoi: statut === "a_faire" ? entree(a.id)?.pourquoi || "" : "" }] });
    // Le plan d'action affiché se met à jour tout de suite.
    setActions((prev) => prev.map((x) => (x.id === a.id ? { ...x, statut } : x)));
  };
  const changerPourquoi = (a, pourquoi) => {
    const e = entree(a.id) || { action_id: a.id, statut: a.statut };
    p.modifier({ actions: [...b.actions.filter((x) => x.action_id !== a.id), { ...e, pourquoi }] });
  };
  const envoyer = () => {
    setVerifie(true);
    if (!b.meteo) return;
    // Le point garde la photo de toutes les actions de la semaine, même celles non touchées.
    p.modifier({ actions: liste.map((a) => entree(a.id) || { action_id: a.id, statut: a.statut, pourquoi: "" }) });
    p.envoyer();
    onEnvoi?.();
  };

  return (
    <div>
      <Statut p={p} />

      <div style={{ marginBottom: 22 }}>
        <div style={ETIQUETTE}>1. Mes actions de la semaine</div>
        {liste.length === 0 ? (
          <div style={{ fontSize: 13.5, color: MUTED }}>Aucune action prévue cette semaine dans votre plan.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontSize: 13, color: MUTED, marginTop: -2 }}>Pour chaque action, touchez Fait, En cours ou Pas fait. Votre plan d'action se met à jour en même temps.</div>
            {liste.map((a) => {
              const e = entree(a.id);
              // « À faire » est l'état de départ du plan : rien n'est coché tant que le client n'a pas répondu.
              const statut = e?.statut || (a.statut !== "a_faire" ? a.statut : "");
              const retard = a.echeance < lundi;
              return (
                <div key={a.id} style={{ border: BORD, borderRadius: 12, padding: "10px 12px" }}>
                  <div style={{ fontSize: 14.5, color: PAPIER, fontWeight: 600, lineHeight: 1.4 }}>{a.titre}</div>
                  <div style={{ fontSize: 12, color: retard ? TOKENS.clayText : MUTED, margin: "2px 0 8px" }}>{retard ? `En retard · prévue le ${fmtJour(a.echeance)}` : `Prévue le ${fmtJour(a.echeance)}`}</div>
                  <Choix options={CHOIX_ACTION} valeur={statut} onChange={(s) => choisirStatut(a, s)} couleurs={COULEUR_ACTION} label={`Avancement : ${a.titre}`} petit />
                  {e?.statut === "a_faire" && (
                    <input
                      value={e?.pourquoi || ""}
                      onChange={(ev) => changerPourquoi(a, ev.target.value)}
                      maxLength={MAX_COURT}
                      placeholder="Pourquoi ?"
                      aria-label={`Pourquoi pas fait : ${a.titre}`}
                      style={{ ...CHAMP, marginTop: 8, minHeight: 42, padding: "9px 12px" }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div style={{ marginBottom: 22 }}>
        <div style={ETIQUETTE} id="pt-meteo">
          2. Ma semaine en un mot
        </div>
        <Choix options={METEOS} valeur={b.meteo} onChange={(meteo) => p.modifier({ meteo })} couleurs={COULEUR_METEO} label="Ma semaine en un mot" />
        {verifie && !b.meteo && (
          <div role="alert" style={{ color: TOKENS.clayText, fontSize: 13.5, marginTop: 8 }}>
            Choisissez Bonne, Moyenne ou Difficile avant d'envoyer.
          </div>
        )}
      </div>

      <div style={{ marginBottom: 18 }}>
        <label htmlFor="pt-reussite" style={ETIQUETTE}>
          3. Ma réussite de la semaine
        </label>
        <textarea id="pt-reussite" rows={2} maxLength={MAX_TEXTE} value={b.reussite} onChange={(e) => p.modifier({ reussite: e.target.value })} placeholder="Ce qui a bien marché, même petit" style={{ ...CHAMP, resize: "vertical", lineHeight: 1.45 }} />
      </div>

      <div style={{ marginBottom: 18 }}>
        <label htmlFor="pt-blocage" style={ETIQUETTE}>
          4. Ce qui m'a bloqué
        </label>
        <textarea id="pt-blocage" rows={2} maxLength={MAX_TEXTE} value={b.blocage} onChange={(e) => p.modifier({ blocage: e.target.value })} placeholder="Ce qui a freiné ou empêché d'avancer" style={{ ...CHAMP, resize: "vertical", lineHeight: 1.45 }} />
      </div>

      <div style={{ marginBottom: 18 }}>
        <div style={ETIQUETTE}>5. Mes 3 priorités pour la semaine prochaine</div>
        {b.priorites.map((v, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <span aria-hidden="true" style={{ width: 18, color: VERT, fontWeight: 800, fontSize: 15 }}>
              {i + 1}.
            </span>
            <input
              value={v}
              maxLength={MAX_COURT}
              aria-label={`Priorité ${i + 1}`}
              onChange={(e) => p.modifier({ priorites: b.priorites.map((x, j) => (j === i ? e.target.value : x)) })}
              style={{ ...CHAMP, flex: 1 }}
            />
          </div>
        ))}
      </div>

      <div style={{ marginBottom: 20 }}>
        <label htmlFor="pt-question" style={ETIQUETTE}>
          6. Une question pour mon consultant ? <span style={{ color: MUTED, fontWeight: 400 }}>(facultatif)</span>
        </label>
        <textarea id="pt-question" rows={2} maxLength={MAX_TEXTE} value={b.question} onChange={(e) => p.modifier({ question: e.target.value })} style={{ ...CHAMP, resize: "vertical", lineHeight: 1.45 }} />
      </div>

      <button type="button" onClick={envoyer} style={{ ...btnP(VERT), width: "100%", minHeight: 50, fontSize: 16 }}>
        {p.pointCourant?.statut === "envoye" ? "Envoyer les changements" : "Envoyer mon point"}
      </button>
      <div style={{ fontSize: 12.5, color: MUTED, marginTop: 8, textAlign: "center" }}>Vous pourrez encore le modifier jusqu'à dimanche soir.</div>
    </div>
  );
}

// ---------- Un point déjà envoyé ----------
export function ResumePoint({ point, cote = "client", onRepondre }) {
  const btnP = useBoutonPrincipal();
  const meteo = METEOS.find((m) => m.key === point.meteo);
  const faites = point.actions.filter((a) => a.statut === "fait").length;
  const [brouillon, setBrouillon] = useState(point.reponse || "");
  const [edition, setEdition] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const ligne = (titre, texte) =>
    texte ? (
      <div style={{ marginTop: 10 }}>
        <div style={{ fontSize: 12, color: MUTED, fontWeight: 700 }}>{titre}</div>
        <div style={{ fontSize: 14, color: PAPIER, lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{texte}</div>
      </div>
    ) : null;
  const repondre = async () => {
    setEnvoi(true);
    setErreur("");
    try {
      await onRepondre(point, brouillon.trim());
      setEdition(false);
    } catch (e) {
      setErreur(e.message);
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Carte accent={point.meteo === "difficile" ? "rgba(180,101,74,0.55)" : undefined}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <div style={{ fontWeight: 700, fontSize: 15, color: PAPIER }}>{libelleSemaine(point.semaine)}</div>
        {meteo && <span style={{ fontSize: 12.5, fontWeight: 700, color: COULEUR_METEO[point.meteo] }}>Semaine {meteo.label.toLowerCase()}</span>}
      </div>
      <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>Envoyé {fmtLe(point.envoye_le)}</div>
      {point.actions.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 12, color: MUTED, fontWeight: 700 }}>
            Actions : {faites} sur {point.actions.length} faite{faites > 1 ? "s" : ""}
          </div>
          {[...point.actions].sort((x, y) => ORDRE_ACTION[x.statut] - ORDRE_ACTION[y.statut]).map((a) => (
            <div key={a.action_id} style={{ fontSize: 13.5, color: PAPIER, lineHeight: 1.5, display: "flex", gap: 8 }}>
              <span style={{ color: COULEUR_ACTION[a.statut], fontWeight: 700, whiteSpace: "nowrap" }}>{CHOIX_ACTION.find((c) => c.key === a.statut)?.label}</span>
              <span style={{ overflowWrap: "anywhere" }}>
                {a.titre}
                {a.pourquoi ? <span style={{ color: MUTED }}> — {a.pourquoi}</span> : null}
              </span>
            </div>
          ))}
        </div>
      )}
      {ligne("Réussite", point.reussite)}
      {ligne("Ce qui a bloqué", point.blocage)}
      {point.priorites.length > 0 && ligne("Priorités de la semaine suivante", point.priorites.map((x, i) => `${i + 1}. ${x}`).join("\n"))}
      {ligne(cote === "coach" ? "Sa question" : "Ma question", point.question)}

      {cote === "coach" && onRepondre ? (
        <div style={{ marginTop: 12, borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 10 }}>
          {!edition && point.reponse ? (
            <>
              <div style={{ fontSize: 12, color: TOKENS.ember, fontWeight: 700 }}>Votre réponse</div>
              <div style={{ fontSize: 14, color: PAPIER, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{point.reponse}</div>
              <button type="button" onClick={() => setEdition(true)} style={{ ...secondaryBtn, fontSize: 12, padding: "6px 12px", marginTop: 8 }}>
                Modifier ma réponse
              </button>
            </>
          ) : !edition ? (
            <button type="button" onClick={() => setEdition(true)} style={{ ...secondaryBtn, fontSize: 12.5, padding: "8px 14px" }}>
              Répondre en quelques mots
            </button>
          ) : (
            <>
              <label htmlFor={`rep-${point.semaine}`} style={{ fontSize: 12, color: TOKENS.ember, fontWeight: 700, display: "block", marginBottom: 6 }}>
                Votre réponse (le client la verra sous son point)
              </label>
              <textarea id={`rep-${point.semaine}`} rows={3} maxLength={1000} value={brouillon} onChange={(e) => setBrouillon(e.target.value)} style={{ ...CHAMP, fontSize: 14, resize: "vertical" }} />
              {erreur && <div style={{ color: TOKENS.clayText, fontSize: 13, marginTop: 6 }}>{erreur}</div>}
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button type="button" disabled={envoi} onClick={repondre} style={{ ...btnP(TOKENS.ember), fontSize: 13, padding: "8px 14px" }}>
                  {envoi ? "Envoi…" : "Enregistrer la réponse"}
                </button>
                <button type="button" onClick={() => setEdition(false)} style={{ ...secondaryBtn, fontSize: 13, padding: "8px 14px" }}>
                  Annuler
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        point.reponse && (
          <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 10, background: "rgba(107,143,113,0.14)", borderLeft: `3px solid ${VERT}` }}>
            <div style={{ fontSize: 12, color: TOKENS.sageText, fontWeight: 700 }}>Réponse de votre consultant</div>
            <div style={{ fontSize: 14, color: PAPIER, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{point.reponse}</div>
          </div>
        )
      )}
    </Carte>
  );
}

// ---------- La page « Mon point de la semaine » ----------
export function PointSemaine({ clientId, actions, setActions, lectureSeule }) {
  const p = usePoint(clientId);
  const [modifier, setModifier] = useState(false);
  const envoyes = p.points.filter((x) => x.statut === "envoye");
  const courant = p.pointCourant;
  const precedents = envoyes.filter((x) => !p.semaine || x.semaine !== p.semaine.lundi);
  const courantEnvoye = courant?.statut === "envoye";
  const formulaire = p.semaine?.ouvert && !lectureSeule && p.brouillon && (!courantEnvoye || modifier || p.aEnvoyer || p.statut === "erreur");

  return (
    <div>
      <div style={{ marginBottom: 22 }}>
        <div style={{ fontSize: 11.5, color: VERT, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>Accompagnement</div>
        <h2 style={{ fontFamily: "'Fraunces', serif", fontSize: 28, fontWeight: 600, color: PAPIER, margin: 0, lineHeight: 1.15 }}>Mon point de la semaine</h2>
        <p style={{ fontSize: 14, color: MUTED, margin: "8px 0 0", lineHeight: 1.55, maxWidth: 620 }}>Chaque semaine, 2 minutes pour faire le point. Il s'ouvre le vendredi et s'envoie avant dimanche soir. Votre consultant le lit avant votre séance.</p>
      </div>

      {!p.semaine ? (
        <div style={{ color: MUTED, fontSize: 13.5 }}>{p.charge ? "Le point de la semaine n'a pas pu être chargé. Vérifiez votre connexion." : "Chargement…"}</div>
      ) : (
        <Carte style={{ marginBottom: 24 }} accent={formulaire ? "rgba(107,143,113,0.35)" : undefined}>
          <div style={{ fontSize: 12.5, color: MUTED, marginBottom: 4 }}>{libelleSemaine(p.semaine.lundi)}</div>
          {!p.semaine.ouvert ? (
            <div style={{ fontSize: 15, color: PAPIER, lineHeight: 1.5 }}>
              Votre prochain point s'ouvre le <strong>vendredi {fmtJour(p.semaine.vendredi).replace(/ \d{4}$/, "")}</strong>.
            </div>
          ) : formulaire ? (
            <FormPoint p={p} actions={actions} setActions={setActions} onEnvoi={() => setModifier(false)} />
          ) : courantEnvoye ? (
            <div>
              <div style={{ fontSize: 15, color: TOKENS.sageText, fontWeight: 700, marginBottom: 10 }}>Point envoyé ✓</div>
              {!lectureSeule && (
                <button type="button" onClick={() => setModifier(true)} style={{ ...secondaryBtn, fontSize: 13, minHeight: 42, marginBottom: 12 }}>
                  Modifier mon point
                </button>
              )}
              <ResumePoint point={courant} />
            </div>
          ) : (
            <div style={{ fontSize: 14, color: MUTED }}>Le point de cette semaine n'a pas encore été envoyé.</div>
          )}
        </Carte>
      )}

      {precedents.length > 0 && (
        <>
          <Libelle>Mes points précédents</Libelle>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {precedents.map((x) => (
              <ResumePoint key={x.semaine} point={x} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
