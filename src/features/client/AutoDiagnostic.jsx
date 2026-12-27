// MON DIAGNOSTIC — Le client s'auto-évalue, entreprise par entreprise, en trois profondeurs :
// express (15 questions), approfondi (30) ou complet (toutes les questions des modules, selon le profil).
// Il nomme l'entreprise, répond (Oui / Parfois / Non), enregistre.
// Le résultat nomme franchement les points faibles (coût repris des modules), puis assemble un plan
// d'activités automatique (un chantier par cause faible, avec les étapes des modules), le plus douloureux d'abord.
// Enregistrement immédiat sur l'appareil, envoi automatique au retour du réseau (voir lib/diagnosticStore).
import { useState } from "react";
import { TOKENS, inputStyle, secondaryBtn } from "../../styles/tokens";
import { Carte, Libelle, MUTED, fmtJour, useBoutonPrincipal } from "../../components/suivi/ui";
import { EmptyState } from "../../components/Shared";
import { FAMILLES, REPONSES, LIBELLE_REPONSE, PROFONDEURS, questionsPour, noterDiagnostic, reponsesCompletes, verdict } from "../../../shared/diagnostic.js";
import { moduleParCle, actionsPour } from "../../../shared/modules.js";
import { useDiagnostics } from "../../lib/diagnosticStore";

const VERT = TOKENS.sage;

function Statut({ p }) {
  const [texte, couleur] =
    p.statut === "erreur"
      ? [p.erreur, TOKENS.clayText]
      : p.statut === "hors-ligne"
        ? ["Sans réseau : gardé sur cet appareil, envoi automatique au retour du réseau", TOKENS.ember]
        : p.statut === "envoi"
          ? ["Enregistrement…", MUTED]
          : ["Enregistré ✓", TOKENS.sageText];
  return (
    <div role="status" aria-live="polite" style={{ fontSize: 12.5, color: couleur, fontWeight: 600, minHeight: 18, marginBottom: 12 }}>
      {texte}
    </div>
  );
}

const FORM_VIDE = () => ({ entreprise: "", reponses: {} });

// Le formulaire : nom de l'entreprise, puis les questions de la profondeur choisie, groupées par famille.
function FormDiagnostic({ profondeur, profil, onEnregistrer, onAnnuler }) {
  const btnP = useBoutonPrincipal();
  const [f, setF] = useState(FORM_VIDE);
  const questions = questionsPour(profondeur, profil);
  const prof = PROFONDEURS.find((p) => p.key === profondeur) || PROFONDEURS[0];
  const repondre = (id, r) => setF((prev) => ({ ...prev, reponses: { ...prev.reponses, [id]: r } }));
  const nb = questions.filter((q) => f.reponses[q.id]).length;
  const complet = f.entreprise.trim() && reponsesCompletes(f.reponses, profondeur, profil);
  const apercu = complet ? noterDiagnostic(f.reponses) : null;

  return (
    <Carte accent="rgba(107,143,113,0.35)">
      <div style={{ fontSize: 12, color: VERT, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 12 }}>
        Diagnostic {prof.label} · {prof.sousTitre}
      </div>
      <Libelle>L'entreprise concernée</Libelle>
      <input
        value={f.entreprise}
        onChange={(e) => setF((prev) => ({ ...prev, entreprise: e.target.value }))}
        placeholder="Ex. : Boutique Adjamé, Atelier couture, Transport…"
        aria-label="Nom de l'entreprise concernée"
        style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: 6 }}
      />
      <div style={{ fontSize: 12.5, color: MUTED, marginBottom: 18, lineHeight: 1.5 }}>
        Si vous gérez plusieurs entreprises, faites un diagnostic pour chacune : c'est souvent là que la gestion se complique.
      </div>

      {FAMILLES.map((famille) => {
        const qs = questions.filter((q) => q.famille === famille);
        if (!qs.length) return null;
        const causes = [...new Set(qs.map((q) => q.causeKey))];
        return (
          <div key={famille} style={{ marginBottom: 18 }}>
            <Libelle color={VERT}>{famille}</Libelle>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {causes.map((ck) => {
                const qc = qs.filter((q) => q.causeKey === ck);
                return (
                  <div key={ck}>
                    {profondeur === "complet" && (
                      <div style={{ fontSize: 12.5, color: TOKENS.paper, fontWeight: 700, margin: "6px 0 2px" }}>{qc[0].titre}</div>
                    )}
                    {qc.map((q) => (
                      <div key={q.id} style={{ paddingBottom: 12, borderBottom: "1px solid rgba(255,255,255,0.06)", marginTop: 8 }}>
                        <div id={`dq-${q.id}`} style={{ fontSize: 14, color: TOKENS.paper, lineHeight: 1.45, marginBottom: 8 }}>
                          {q.texte}
                        </div>
                        <div role="radiogroup" aria-labelledby={`dq-${q.id}`} style={{ display: "flex", gap: 6 }}>
                          {REPONSES.map((r) => {
                            const on = f.reponses[q.id] === r;
                            return (
                              <button
                                key={r}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                onClick={() => repondre(q.id, r)}
                                style={{ ...secondaryBtn, flex: 1, maxWidth: 140, padding: "8px 0", fontSize: 12.5, borderColor: on ? VERT : "rgba(255,255,255,0.15)", color: on ? TOKENS.sageText : TOKENS.paper, background: on ? "rgba(107,143,113,0.14)" : "transparent" }}
                              >
                                {LIBELLE_REPONSE[r]}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      <div aria-live="polite" style={{ fontSize: 13.5, color: apercu ? TOKENS.paper : MUTED, marginBottom: 12 }}>
        {apercu ? `${apercu.points} points sur ${apercu.max}` : `${nb} réponse(s) sur ${questions.length}`}
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button onClick={() => onEnregistrer({ entreprise: f.entreprise.trim(), reponses: f.reponses, profondeur })} disabled={!complet} style={{ ...btnP(VERT), opacity: complet ? 1 : 0.5 }}>
          Enregistrer mon diagnostic
        </button>
        <button type="button" onClick={onAnnuler} style={{ ...secondaryBtn, fontSize: 13 }}>
          Annuler
        </button>
      </div>
    </Carte>
  );
}

const COULEUR_VERDICT = (niveau) => (niveau === "critique" || niveau === "fragile" ? TOKENS.clayText : niveau === "moyen" ? TOKENS.ember : TOKENS.sageText);

const RESPONSABLE = { client: "Vous", ensemble: "Avec votre consultant", consultant: "Votre consultant" };

// Un chantier du plan = une cause faible et les étapes de son module, dans l'ordre des semaines.
// Le premier chantier est ouvert ; les étapes des autres se déplient à la demande.
function Chantier({ numero, cause, profil, ouvertParDefaut }) {
  const [ouvert, setOuvert] = useState(ouvertParDefaut);
  const mod = moduleParCle(cause.module);
  if (!mod) return null;
  const actions = actionsPour(mod, profil || "solo");
  const col = cause.score === 0 ? TOKENS.clayText : TOKENS.ember;
  return (
    <Carte accent={cause.score === 0 ? "rgba(180,101,74,0.45)" : "rgba(226,113,29,0.35)"}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <div style={{ fontSize: 14.5, fontWeight: 700, color: TOKENS.paper }}>
          <span style={{ color: col }}>Chantier {numero} · </span>
          {cause.titre}
        </div>
        {mod.duree_semaines ? <div style={{ fontSize: 12, color: MUTED }}>~{mod.duree_semaines} semaines</div> : null}
      </div>

      {Array.isArray(mod.buts) && mod.buts.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div style={{ fontSize: 12, color: VERT, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 6 }}>Ce que vous allez obtenir</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {mod.buts.map((b, i) => (
              <div key={i} style={{ fontSize: 13.5, color: TOKENS.paper, lineHeight: 1.45 }}>
                <span style={{ color: TOKENS.sageText, fontWeight: 700 }}>✓ </span>
                {b}
              </div>
            ))}
          </div>
        </div>
      )}

      {actions.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <button type="button" onClick={() => setOuvert((v) => !v)} aria-expanded={ouvert} style={{ ...secondaryBtn, fontSize: 12.5 }}>
            {ouvert ? "Masquer les étapes" : `Voir les ${actions.length} étapes`}
          </button>
          {ouvert && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
              {actions.map((a) => (
                <div key={a.key} style={{ borderLeft: `2px solid ${col}`, paddingLeft: 10 }}>
                  <div style={{ fontSize: 11.5, color: MUTED, fontWeight: 600 }}>
                    Semaine {a.semaine} · {a.etape}
                    {a.priorite === "haute" ? " · priorité" : ""}
                  </div>
                  <div style={{ fontSize: 13.5, color: TOKENS.paper, lineHeight: 1.45, marginTop: 2 }}>{a.titre}</div>
                  <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>{RESPONSABLE[a.responsable] || "Vous"}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Carte>
  );
}

// Le plan : un chantier par cause faible, du plus douloureux au moins douloureux.
function PlanDiagnostic({ faibles, profil }) {
  if (!faibles.length) {
    return (
      <Carte accent="rgba(107,143,113,0.35)">
        <Libelle color={TOKENS.sageText}>Votre plan</Libelle>
        <div style={{ fontSize: 13.5, color: TOKENS.paper, lineHeight: 1.55 }}>
          Rien d'urgent à corriger : continuez comme vous faites et gardez le cap. Refaites ce diagnostic dans quelques mois pour suivre votre progression.
        </div>
      </Carte>
    );
  }
  return (
    <div>
      <Libelle color={VERT}>Votre plan pour avancer · {faibles.length} chantier{faibles.length > 1 ? "s" : ""}</Libelle>
      <p style={{ fontSize: 13.5, color: MUTED, margin: "0 0 12px", lineHeight: 1.5, maxWidth: 620 }}>
        On attaque le plus douloureux d'abord, un chantier à la fois. Chaque chantier vous dit ce que vous allez obtenir et les étapes pour y arriver.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {faibles.map((c, i) => (
          <Chantier key={c.key} numero={i + 1} cause={c} profil={profil} ouvertParDefaut={i === 0} />
        ))}
      </div>
    </div>
  );
}

// Le résultat détaillé d'un diagnostic : le constat franc, là où ça coince (avec le coût réel
// repris des modules), les points d'appui, puis le plan d'activités assemblé automatiquement.
function ResultatDiagnostic({ d, profil }) {
  const r = noterDiagnostic(d.reponses);
  const v = verdict(r.note);
  const forts = r.parCause.filter((x) => x.score === 2);
  const prof = PROFONDEURS.find((p) => p.key === (d.profondeur || "express")) || PROFONDEURS[0];
  return (
    <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 16 }}>
      <Carte accent={`${COULEUR_VERDICT(v.niveau)}66`}>
        <Libelle color={COULEUR_VERDICT(v.niveau)}>Le constat</Libelle>
        <div style={{ fontSize: 15.5, color: TOKENS.paper, lineHeight: 1.55, fontWeight: 600 }}>{v.phrase}</div>
        <div style={{ fontSize: 12.5, color: MUTED, marginTop: 10 }}>
          {r.points} points sur {r.max} · note {r.note}/5 · diagnostic {prof.label.toLowerCase()}
        </div>
      </Carte>

      {r.faibles.length > 0 && (
        <div>
          <Libelle color={TOKENS.clayText}>Là où ça coince · {r.faibles.length}</Libelle>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {r.faibles.map((c) => {
              const mod = moduleParCle(c.module);
              const col = c.score < 1 ? TOKENS.clayText : TOKENS.ember;
              return (
                <Carte key={c.key} accent={c.score < 1 ? "rgba(180,101,74,0.5)" : "rgba(226,113,29,0.4)"}>
                  <div style={{ fontSize: 14.5, fontWeight: 700, color: TOKENS.paper }}>{c.titre}</div>
                  <div style={{ marginTop: 5, display: "flex", flexDirection: "column", gap: 3 }}>
                    {c.reponses.map((rep) => (
                      <div key={rep.id} style={{ fontSize: 12.5, color: rep.score === 2 ? MUTED : col, lineHeight: 1.4 }}>
                        {c.reponses.length > 1 && <span style={{ color: MUTED }}>• {rep.texte} — </span>}
                        <span style={{ fontWeight: 600 }}>{LIBELLE_REPONSE[rep.reponse]}</span>
                      </div>
                    ))}
                  </div>
                  {mod?.probleme && <div style={{ fontSize: 13.5, color: MUTED, marginTop: 8, lineHeight: 1.55 }}>{mod.probleme}</div>}
                </Carte>
              );
            })}
          </div>
        </div>
      )}

      {forts.length > 0 && (
        <div>
          <Libelle color={TOKENS.sageText}>Vos points d'appui · {forts.length}</Libelle>
          <Carte>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              {forts.map((c) => (
                <div key={c.key} style={{ fontSize: 13.5, color: TOKENS.paper, lineHeight: 1.4 }}>
                  <span style={{ color: TOKENS.sageText, fontWeight: 700 }}>✓ </span>
                  {c.titre}
                </div>
              ))}
            </div>
          </Carte>
        </div>
      )}

      <PlanDiagnostic faibles={r.faibles} profil={profil} />
    </div>
  );
}

// Carte résumé d'un diagnostic enregistré, dépliable sur le résultat détaillé.
function CarteDiagnostic({ d, lectureSeule, profil, ouvert, onToggle, onSupprimer }) {
  const r = noterDiagnostic(d.reponses);
  return (
    <Carte>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <div style={{ fontSize: 15.5, fontWeight: 700, color: TOKENS.paper }}>{d.entreprise}</div>
        <div style={{ fontSize: 12.5, color: MUTED }}>
          {d.profondeur && d.profondeur !== "express" ? `${(PROFONDEURS.find((p) => p.key === d.profondeur) || {}).label || ""} · ` : ""}{fmtJour((d.created_at || "").slice(0, 10))}
        </div>
      </div>
      <div style={{ fontSize: 13.5, color: TOKENS.paper, marginTop: 8 }}>
        {r.points} points sur {r.max}
        {r.faibles.length > 0 && <span style={{ color: TOKENS.clayText }}> · {r.faibles.length} point(s) à travailler</span>}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        <button type="button" onClick={onToggle} aria-expanded={ouvert} style={{ ...secondaryBtn, fontSize: 12.5, borderColor: ouvert ? VERT : "rgba(255,255,255,0.15)", color: ouvert ? TOKENS.sageText : TOKENS.paper }}>
          {ouvert ? "Masquer le résultat" : "Voir le résultat"}
        </button>
        {!lectureSeule && (
          <button type="button" onClick={() => onSupprimer(d)} style={{ ...secondaryBtn, fontSize: 12.5, color: MUTED }}>
            Supprimer
          </button>
        )}
      </div>
      {ouvert && <ResultatDiagnostic d={d} profil={profil} />}
    </Carte>
  );
}

/** Bloc « diagnostic express » en haut de la section « Mon diagnostic ». */
export function MonDiagnostic({ clientId, profil, lectureSeule }) {
  const btnP = useBoutonPrincipal();
  const p = useDiagnostics(clientId);
  const [formProfondeur, setFormProfondeur] = useState(null); // null | "express" | "approfondi"
  const [ouvertId, setOuvertId] = useState(null);

  const enregistrer = ({ entreprise, reponses, profondeur }) => {
    const id = p.noter({ entreprise, reponses, profondeur });
    setOuvertId(id); // on montre tout de suite le résultat du diagnostic qu'on vient de faire
    setFormProfondeur(null);
  };
  const supprimer = (d) => {
    if (typeof window !== "undefined" && !window.confirm(`Supprimer le diagnostic de « ${d.entreprise} » ?`)) return;
    p.supprimer(d.id);
  };

  const liste = p.diagnostics;
  const formOuvert = formProfondeur !== null;

  return (
    <div style={{ marginBottom: 28 }}>
      <Libelle color={VERT}>Mon diagnostic</Libelle>
      <p style={{ fontSize: 14, color: MUTED, margin: "0 0 16px", lineHeight: 1.55, maxWidth: 620 }}>
        Répondez franchement sur votre entreprise : SYNCHRO voit tout de suite où ça coince — et vous propose quoi faire pour avancer.
        L'express va à l'essentiel ; l'approfondi creuse davantage ; le bilan complet passe tout en revue, à faire quand vous avez un moment.
      </p>

      {!lectureSeule && !formOuvert && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: liste.length ? 18 : 0 }}>
          <button onClick={() => setFormProfondeur("express")} style={{ ...btnP(VERT) }}>
            {liste.length ? "Diagnostic express" : "Faire mon diagnostic express"}
          </button>
          <button type="button" onClick={() => setFormProfondeur("approfondi")} style={{ ...secondaryBtn, fontSize: 13, borderColor: VERT, color: TOKENS.sageText }}>
            Approfondi (30 questions)
          </button>
          <button type="button" onClick={() => setFormProfondeur("complet")} style={{ ...secondaryBtn, fontSize: 13, color: MUTED }}>
            Bilan complet
          </button>
        </div>
      )}

      {!lectureSeule && formOuvert && (
        <>
          <Statut p={p} />
          <FormDiagnostic profondeur={formProfondeur} profil={profil} onEnregistrer={enregistrer} onAnnuler={() => setFormProfondeur(null)} />
        </>
      )}

      {!formOuvert && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: liste.length ? 4 : 0 }}>
          {p.charge && liste.length === 0 && lectureSeule && <EmptyState text="Ce client n'a pas encore fait de diagnostic." />}
          {liste.map((d) => (
            <CarteDiagnostic key={d.id} d={d} lectureSeule={lectureSeule} profil={profil} ouvert={ouvertId === d.id} onToggle={() => setOuvertId(ouvertId === d.id ? null : d.id)} onSupprimer={supprimer} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Carte de rappel sur l'accueil : invite à faire le diagnostic, ou à le refaire pour mesurer les progrès. */
export function RappelDiagnostic({ clientId, aller, lectureSeule }) {
  const btnP = useBoutonPrincipal();
  const p = useDiagnostics(clientId);
  if (lectureSeule || !p.charge) return null;
  const aDejaFait = p.diagnostics.length > 0;
  const [titre, texte, couleur] = aDejaFait
    ? ["Refaites votre diagnostic", "Refaites-le de temps en temps pour voir vos progrès, noir sur blanc.", TOKENS.sageText]
    : ["Faites votre diagnostic", "Quelques minutes pour voir où ça coince dans votre entreprise — et ce qu'il faut travailler pour avancer.", TOKENS.ember];
  return (
    <button type="button" onClick={() => aller("diagnostic")} style={{ all: "unset", cursor: "pointer", display: "block", marginBottom: 16 }}>
      <Carte accent={aDejaFait ? "rgba(107,143,113,0.45)" : "rgba(226,113,29,0.5)"}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 220px", minWidth: 0 }}>
            <Libelle color={couleur} style={{ marginBottom: 4 }}>{titre}</Libelle>
            <div style={{ fontSize: 14, color: TOKENS.paper, lineHeight: 1.45 }}>{texte}</div>
          </div>
          {!aDejaFait && <span style={{ ...btnP(TOKENS.ember), padding: "10px 16px", fontSize: 14, flex: "1 1 auto", textAlign: "center", maxWidth: 260 }}>Faire mon diagnostic</span>}
        </div>
      </Carte>
    </button>
  );
}
