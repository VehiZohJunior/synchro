// Onglet « Modules » du dossier client : lancer un module de transformation et en suivre l'avancée.
// Un module = questionnaire noté + actions datées dans le plan + repères chiffrés + fiches outils.
import { useState } from "react";
import { TOKENS, primaryBtn, secondaryBtn, ghostIconBtn } from "../../../styles/tokens";
import { MODULES, moduleParCle, actionsPour } from "../../../../shared/modules.js";
import { fetchActions } from "../../../lib/dossiersApi";
import { lancerModule, changerStatutModule, retirerModule, enregistrerQuestionnaire, commencerRepere } from "../../../lib/modulesApi";
import { Carte, Libelle, Puce, Erreur, champ, MUTED, LIBELLE_DOMAINE, aujourdhui, fmtJour, fmtNombre } from "../../../components/suivi/ui";
import { progressionIndicateur } from "../../../components/suivi/Courbe";
import { FormQuestionnaire, ReponsesQuestionnaire } from "../../../components/suivi/Questionnaire";
import { FicheRemplir } from "../../../components/suivi/FicheRemplir";
import { resumeFiche } from "../../../../shared/fiches.js";
import { useFiches } from "../../../lib/fichesStore";

const STATUT_ACTION = { a_faire: ["À faire", MUTED], en_cours: ["En cours", TOKENS.ember], fait: ["Fait", TOKENS.sageText] };

function Barre({ valeur, couleur = TOKENS.ember }) {
  return (
    <div style={{ height: 6, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
      <div style={{ width: `${Math.round(valeur * 100)}%`, height: "100%", background: couleur }} />
    </div>
  );
}

// Fiche d'un module du catalogue, pas encore lancé pour ce client.
function ModuleALancer({ mod, client, onLance }) {
  const [date, setDate] = useState(aujourdhui());
  const [confirmer, setConfirmer] = useState(false);
  const [erreur, setErreur] = useState("");
  const [busy, setBusy] = useState(false);
  const nbActions = actionsPour(mod, client.profil).length;
  const nomClient = client.profil === "entreprise" ? client.entreprise : client.nom;

  const lancer = async () => {
    setBusy(true);
    setErreur("");
    try {
      await onLance(mod, date);
    } catch (e) {
      setErreur(e.message);
      setBusy(false);
    }
  };

  return (
    <Carte>
      <div style={{ marginBottom: 6 }}>
        <Puce color={TOKENS.ember} fond="rgba(226,113,29,0.12)">Module {mod.numero}</Puce>
        <Puce color={MUTED}>Famille : {mod.famille}</Puce>
      </div>
      <h3 style={{ fontFamily: "'Fraunces', serif", fontSize: 22, fontWeight: 600, color: TOKENS.paper, margin: "4px 0 8px" }}>{mod.titre}</h3>
      <p style={{ fontSize: 13.5, color: MUTED, lineHeight: 1.55, margin: "0 0 12px" }}>{mod.probleme}</p>
      {mod.conseil && <div style={{ fontSize: 12.5, color: TOKENS.ember, lineHeight: 1.5, margin: "0 0 12px" }}>Conseil : {mod.conseil}</div>}
      <Libelle>À la fin du module, le client…</Libelle>
      <ul style={{ margin: "0 0 12px", paddingLeft: 18, color: TOKENS.paper, fontSize: 13.5, lineHeight: 1.6 }}>
        {mod.buts.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
      <div style={{ fontSize: 12.5, color: MUTED, marginBottom: 14 }}>
        {mod.duree_semaines} semaines · {nbActions} actions · {mod.reperes.length} repères chiffrés · {mod.fiches.length} fiches outils
      </div>
      {!confirmer ? (
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
          <label style={{ fontSize: 12, color: MUTED }}>
            Lancement le
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...champ, width: 170, marginTop: 4, colorScheme: "dark" }} />
          </label>
          <button onClick={() => setConfirmer(true)} disabled={!date} style={primaryBtn()}>
            Lancer le module
          </button>
        </div>
      ) : (
        <div style={{ padding: 14, borderRadius: 12, background: "rgba(226,113,29,0.08)", border: "1px solid rgba(226,113,29,0.3)" }}>
          <div style={{ fontSize: 13.5, color: TOKENS.paper, lineHeight: 1.5, marginBottom: 12 }}>
            {nbActions} actions datées à partir du {fmtJour(date)} vont entrer dans le plan d'action de <strong>{nomClient}</strong>. Il les verra dans son espace, avec ses fiches outils.
          </div>
          <Erreur texte={erreur} />
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={lancer} disabled={busy} style={{ ...primaryBtn(), opacity: busy ? 0.6 : 1 }}>
              {busy ? "…" : "Confirmer le lancement"}
            </button>
            <button onClick={() => setConfirmer(false)} style={{ ...ghostIconBtn, fontSize: 13 }}>
              Annuler
            </button>
          </div>
        </div>
      )}
    </Carte>
  );
}

function Repere({ rep, ind, onCommencer, onOuvrirResultats }) {
  const [valeur, setValeur] = useState("");
  const [cible, setCible] = useState("");
  const [erreur, setErreur] = useState("");
  const cibleAFixer = rep.cible === null;
  const commencer = async () => {
    if (valeur.trim() === "") return setErreur("Indiquez la valeur mesurée en semaine 1.");
    if (cibleAFixer && cible.trim() === "") return setErreur("Indiquez le but visé, fixé avec le client.");
    setErreur("");
    try {
      await onCommencer(rep, valeur, cibleAFixer ? cible : undefined);
    } catch (e) {
      setErreur(e.message);
    }
  };
  if (ind) {
    const p = progressionIndicateur(ind);
    return (
      <div style={{ padding: "12px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13.5 }}>
          <span style={{ color: TOKENS.paper, fontWeight: 600 }}>{rep.nom}</span>
          <span style={{ fontFamily: "'JetBrains Mono', monospace", color: p.ecart === 0 ? TOKENS.paper : p.bon ? TOKENS.sageText : TOKENS.clayText, whiteSpace: "nowrap" }}>{fmtNombre(p.dernier, ind.unite)}</span>
        </div>
        <div style={{ fontSize: 12, color: MUTED, margin: "4px 0 8px" }}>
          Départ {fmtNombre(ind.valeur_depart, ind.unite)} · cible {fmtNombre(ind.valeur_cible, ind.unite)} · {ind.mesures.length} mesure{ind.mesures.length > 1 ? "s" : ""}
        </div>
        {p.progression !== null && <Barre valeur={p.progression / 100} couleur={TOKENS.sage} />}
        <button onClick={onOuvrirResultats} style={{ ...ghostIconBtn, fontSize: 12.5, padding: 0, marginTop: 8, color: TOKENS.ember }}>
          Ajouter une mesure →
        </button>
      </div>
    );
  }
  return (
    <div style={{ padding: "12px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ fontSize: 13.5, color: TOKENS.paper, fontWeight: 600 }}>{rep.nom}</div>
      <div style={{ fontSize: 12, color: MUTED, margin: "4px 0 8px" }}>
        {cibleAFixer ? "But à fixer avec le client" : `Cible : ${fmtNombre(rep.cible, rep.unite)}`} · {rep.sens === "baisse" ? "doit baisser" : "doit monter"}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input value={valeur} onChange={(e) => setValeur(e.target.value)} inputMode="decimal" placeholder={`Valeur de départ${rep.unite ? ` (${rep.unite})` : ""}`} aria-label={`Valeur de départ : ${rep.nom}`} style={{ ...champ, width: 220 }} />
        {cibleAFixer && <input value={cible} onChange={(e) => setCible(e.target.value)} inputMode="decimal" placeholder={`But visé${rep.unite ? ` (${rep.unite})` : ""}`} aria-label={`But visé : ${rep.nom}`} style={{ ...champ, width: 200 }} />}
        <button onClick={commencer} style={{ ...secondaryBtn, fontSize: 12.5 }}>
          Commencer le suivi
        </button>
      </div>
      <Erreur texte={erreur} />
    </div>
  );
}

// Suivi d'un module lancé.
function ModuleLance({ lance, client, actions, diagnostics, indicateurs, onQuestionnaire, onRepere, onStatut, onRetirer, onOuvrir }) {
  const mod = moduleParCle(lance.module);
  const [questionnaire, setQuestionnaire] = useState(false);
  const [fiche, setFiche] = useState(null);
  const [retrait, setRetrait] = useState(false);
  const [erreur, setErreur] = useState("");
  const fiches = useFiches(client.id);
  if (!mod) return null;

  const mesActions = actions.filter((a) => a.module === mod.key);
  const faites = mesActions.filter((a) => a.statut === "fait").length;
  const today = aujourdhui();
  const retard = mesActions.filter((a) => a.statut !== "fait" && a.echeance && a.echeance < today).length;
  const jours = Math.floor((Date.parse(today) - Date.parse(lance.lance_le)) / 86400000);
  const semaine = jours < 0 ? 0 : Math.min(mod.duree_semaines, Math.floor(jours / 7) + 1);
  const mesDiags = diagnostics.filter((d) => d.module === mod.key).sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at));
  const note = (d) => d.evaluations?.[mod.domaine]?.note;
  const etapes = [...new Map(mod.actions.map((a) => [a.etape, a.semaine])).entries()];
  const etapeDe = (a) => mod.actions.find((x) => x.titre === a.titre)?.etape || "Autres";

  const enregistrer = async (data) => {
    await onQuestionnaire(lance, data);
    setQuestionnaire(false);
  };
  const action = (fn) => async () => {
    setErreur("");
    try {
      await fn();
    } catch (e) {
      setErreur(e.message);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Carte accent="rgba(226,113,29,0.3)">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
          <div>
            <div style={{ marginBottom: 6 }}>
              <Puce color={TOKENS.ember} fond="rgba(226,113,29,0.12)">Module {mod.numero}</Puce>
              {lance.statut === "termine" ? <Puce color={TOKENS.sageText} fond="rgba(107,143,113,0.14)">Terminé</Puce> : <Puce color={MUTED}>En cours</Puce>}
            </div>
            <h3 style={{ fontFamily: "'Fraunces', serif", fontSize: 22, fontWeight: 600, color: TOKENS.paper, margin: 0 }}>{mod.titre}</h3>
            <div style={{ fontSize: 12.5, color: MUTED, marginTop: 4 }}>
              Lancé le {fmtJour(lance.lance_le)} · {semaine === 0 ? "démarre bientôt" : `semaine ${semaine} sur ${mod.duree_semaines}`}
            </div>
          </div>
          <div style={{ minWidth: 200 }}>
            <div style={{ fontSize: 13, color: TOKENS.paper, marginBottom: 6 }}>
              {faites} action{faites > 1 ? "s" : ""} faite{faites > 1 ? "s" : ""} sur {mesActions.length}
              {retard ? <span style={{ color: TOKENS.clayText }}> · {retard} en retard</span> : null}
            </div>
            <Barre valeur={mesActions.length ? faites / mesActions.length : 0} />
          </div>
        </div>
        <div style={{ fontSize: 12.5, color: MUTED, marginTop: 12, lineHeight: 1.5 }}>{mod.notes_profil[client.profil]}</div>
      </Carte>

      <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, alignItems: "start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {questionnaire ? (
            <FormQuestionnaire mod={mod} profil={client.profil} onEnregistrer={enregistrer} onAnnuler={() => setQuestionnaire(false)} />
          ) : (
            <Carte>
              <Libelle>Questionnaire</Libelle>
              {mesDiags.length === 0 ? (
                <div style={{ fontSize: 13.5, color: MUTED, lineHeight: 1.5, marginBottom: 12 }}>À remplir avec le client lors de la première séance : il donne la note de départ en {LIBELLE_DOMAINE[mod.domaine]}.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 12 }}>
                  {mesDiags.length > 1 && (
                    <div style={{ fontSize: 14, color: TOKENS.paper }}>
                      Note : {note(mesDiags[0])}/5 → <strong style={{ color: note(mesDiags.at(-1)) > note(mesDiags[0]) ? TOKENS.sageText : TOKENS.paper }}>{note(mesDiags.at(-1))}/5</strong>
                    </div>
                  )}
                  {[...mesDiags].reverse().map((d) => (
                    <div key={d.id} style={{ paddingBottom: 10, borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13.5, color: TOKENS.paper }}>
                        <span>{fmtJour(d.date)}</span>
                        <strong>{note(d)}/5</strong>
                      </div>
                      <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>
                        {d.evaluations?.[mod.domaine]?.constat?.replace(`${mod.titre} : `, "").replace(/\.$/, "")} · {d.partage ? "partagé avec le client" : "privé"}
                      </div>
                      <ReponsesQuestionnaire d={d} profil={client.profil} />
                    </div>
                  ))}
                </div>
              )}
              <button onClick={() => setQuestionnaire(true)} style={mesDiags.length ? { ...secondaryBtn, fontSize: 12.5 } : primaryBtn()}>
                {mesDiags.length ? "Refaire le questionnaire" : "Remplir le questionnaire"}
              </button>
            </Carte>
          )}

          <Carte>
            <Libelle>Repères chiffrés</Libelle>
            {mod.reperes.map((rep) => (
              <Repere key={rep.key} rep={rep} ind={indicateurs.find((i) => i.module === mod.key && i.repere === rep.key)} onCommencer={(r, v, c) => onRepere(lance, r, v, c)} onOuvrirResultats={() => onOuvrir("resultats")} />
            ))}
          </Carte>
        </div>

        <Carte>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <Libelle>Plan du module</Libelle>
            <button onClick={() => onOuvrir("plan")} style={{ ...ghostIconBtn, fontSize: 12, padding: 0, color: TOKENS.ember }}>
              Ouvrir le plan d'action →
            </button>
          </div>
          {mesActions.length === 0 && <div style={{ fontSize: 13, color: MUTED }}>Les actions du module ont été retirées du plan.</div>}
          {[...etapes, ["Autres", 99]].map(([etape, sem]) => {
            const liste = mesActions.filter((a) => etapeDe(a) === etape);
            if (!liste.length) return null;
            return (
              <div key={etape} style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 12, color: TOKENS.ember, fontWeight: 700, margin: "4px 0 6px" }}>{sem === 99 ? etape : `Semaine ${sem} · ${etape}`}</div>
                {liste.map((a) => {
                  const [lib, coul] = STATUT_ACTION[a.statut];
                  const enRetard = a.statut !== "fait" && a.echeance && a.echeance < today;
                  return (
                    <div key={a.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13, lineHeight: 1.45, padding: "5px 0" }}>
                      <span style={{ flex: 1, color: TOKENS.paper, textDecoration: a.statut === "fait" ? "line-through" : "none", opacity: a.statut === "fait" ? 0.7 : 1 }}>{a.titre}</span>
                      <span style={{ fontSize: 11.5, color: enRetard ? TOKENS.clayText : coul, whiteSpace: "nowrap", fontWeight: 600 }}>{enRetard ? `En retard · ${fmtJour(a.echeance)}` : lib}</span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </Carte>
      </div>

      <Carte>
        <Libelle>Fiches outils du client</Libelle>
        <div style={{ fontSize: 13, color: MUTED, lineHeight: 1.5, marginBottom: 12 }}>Le client les remplit dans son espace. Vous voyez ici ce qu'il a saisi, et vous pouvez compléter avec lui pendant une séance.</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {mod.fiches.map((f) => {
            const on = fiche === f.key;
            const cle = `${mod.key}:${f.key}`;
            const lignes = Object.values(fiches.lignes).filter((l) => l.module === mod.key && l.fiche === f.key);
            return (
              <div key={f.key} style={{ border: on ? `1px solid ${TOKENS.ember}` : "1px solid rgba(255,255,255,0.1)", borderRadius: 12, padding: on ? "0 14px 14px" : 0 }}>
                <button
                  type="button"
                  aria-expanded={on}
                  onClick={() => setFiche(on ? null : f.key)}
                  style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 52, padding: on ? "12px 0" : "12px 14px", background: "transparent", border: "none", color: TOKENS.paper, textAlign: "left", cursor: "pointer", fontFamily: "'Inter', sans-serif" }}
                >
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 14.5, fontWeight: 700 }}>{f.titre}</span>
                    <span style={{ display: "block", fontSize: 12.5, color: MUTED, marginTop: 2 }}>{resumeFiche(f, fiches.saisies[cle], lignes)}</span>
                  </span>
                  <span aria-hidden="true" style={{ color: MUTED, fontSize: 18, transform: on ? "rotate(90deg)" : "none", transition: "transform .15s" }}>
                    ›
                  </span>
                </button>
                {on && <FicheRemplir clientId={client.id} mod={mod} fiche={f} nom={client.profil === "entreprise" ? client.entreprise : client.nom} accent={TOKENS.ember} cote="coach" />}
              </div>
            );
          })}
        </div>
      </Carte>

      <Erreur texte={erreur} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <button onClick={action(() => onStatut(lance, lance.statut === "termine" ? "en_cours" : "termine"))} style={{ ...secondaryBtn, fontSize: 12.5 }}>
          {lance.statut === "termine" ? "Reprendre le module" : "Marquer le module terminé"}
        </button>
        {!retrait ? (
          <button onClick={() => setRetrait(true)} style={{ ...ghostIconBtn, fontSize: 12.5, color: TOKENS.clayText }}>
            Retirer ce module…
          </button>
        ) : (
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "8px 12px", borderRadius: 10, border: "1px solid rgba(180,101,74,0.4)" }}>
            <span style={{ fontSize: 12.5, color: TOKENS.clayText }}>Ses actions, questionnaires et repères seront supprimés.</span>
            <button onClick={action(() => onRetirer(lance))} style={{ ...secondaryBtn, fontSize: 12, color: TOKENS.clayText, borderColor: "rgba(180,101,74,0.5)" }}>
              Confirmer le retrait
            </button>
            <button onClick={() => setRetrait(false)} style={{ ...ghostIconBtn, fontSize: 12 }}>
              Annuler
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function DossierModules({ client, modules, setModules, actions, setActions, diagnostics, setDiagnostics, indicateurs, setIndicateurs, onOuvrir }) {
  const disponibles = MODULES.filter((mod) => !modules.some((x) => x.module === mod.key));

  const lancer = async (mod, date) => {
    const cree = await lancerModule(client.id, mod.key, date);
    setActions(await fetchActions(client.id));
    setModules((prev) => [...prev, cree]);
  };
  const questionnaire = async (lance, data) => {
    const d = await enregistrerQuestionnaire(lance.id, data);
    setDiagnostics((prev) => [...prev, d]);
  };
  const repere = async (lance, rep, valeur, cible) => {
    const ind = await commencerRepere(lance.id, rep.key, valeur, cible);
    setIndicateurs((prev) => [...prev, ind]);
  };
  const statut = async (lance, s) => {
    const upd = await changerStatutModule(lance.id, s);
    setModules((prev) => prev.map((x) => (x.id === lance.id ? upd : x)));
  };
  const retirer = async (lance) => {
    await retirerModule(lance.id);
    setModules((prev) => prev.filter((x) => x.id !== lance.id));
    setActions((prev) => prev.filter((a) => a.module !== lance.module));
    setDiagnostics((prev) => prev.filter((d) => d.module !== lance.module));
    setIndicateurs((prev) => prev.filter((i) => i.module !== lance.module));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {modules.map((lance) => (
        <ModuleLance
          key={lance.id}
          lance={lance}
          client={client}
          actions={actions}
          diagnostics={diagnostics}
          indicateurs={indicateurs}
          onQuestionnaire={questionnaire}
          onRepere={repere}
          onStatut={statut}
          onRetirer={retirer}
          onOuvrir={onOuvrir}
        />
      ))}
      {disponibles.length > 0 && (
        <div>
          <Libelle>{modules.length ? "Autres modules disponibles" : "Modules de transformation disponibles"}</Libelle>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {disponibles.map((mod) => (
              <ModuleALancer key={mod.key} mod={mod} client={client} onLance={lancer} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
