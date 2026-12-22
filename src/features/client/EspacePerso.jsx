// MON ESPACE PERSO : le seul espace qu'un client SYNCHRO connaît.
// Tout son accompagnement y est rangé : plan d'action, séances, diagnostic partagé, résultats,
// programme Leadership, messages et compte. Rien ici ne mentionne la console du cabinet.
import { useEffect, useState } from "react";
import { TOKENS, inputStyle, primaryBtn, secondaryBtn, priorityColor } from "../../styles/tokens";
import { EmptyState, TaskRow } from "../../components/Shared";
import { FocusRing } from "../../components/FocusRing";
import { BarreVerre } from "../../components/BarreVerre";
import { ParcoursSpace } from "../parcours/ParcoursSpace";
import { fetchTasks, addTask, toggleTask, removeTask, fetchClientNote, upsertClientNote, updateOwnClient } from "../../lib/api";
import { fetchActions, updateAction, fetchSeances, fetchDiagnostics, fetchIndicateurs } from "../../lib/dossiersApi";
import { logout, changePassword } from "../../lib/auth";
import { Carte, Libelle, Puce, Niveau, Erreur, MUTED, LIBELLE_DOMAINE, aujourdhui, fmtJour, fmtSeance, fmtNombre, vueParDomaine } from "../../components/suivi/ui";
import { ReponsesQuestionnaire } from "../../components/suivi/Questionnaire";
import { FicheRemplir } from "../../components/suivi/FicheRemplir";
import { resumeFiche } from "../../../shared/fiches.js";
import { useFiches, relancerFichesEnAttente } from "../../lib/fichesStore";
import { relancerPointEnAttente } from "../../lib/pointStore";
import { relancerComptaEnAttente } from "../../lib/comptaStore";
import { Comptabilite } from "../../components/compta/Comptabilite";
import { PointSemaine, CartePoint } from "./PointSemaine";
import { moduleParCle } from "../../../shared/modules.js";
import { fetchModulesClient } from "../../lib/modulesApi";
import { Courbe, progressionIndicateur } from "../../components/suivi/Courbe";

const VERT = TOKENS.sage;
const RESPONSABLES = { client: "Vous", consultant: "Votre consultant", ensemble: "Ensemble" };
const STATUTS = [
  { key: "a_faire", label: "À faire" },
  { key: "en_cours", label: "En cours" },
  { key: "fait", label: "Fait" },
];
const MODES = { presentiel: "Présentiel", visio: "Visio", telephone: "Téléphone" };
const ECHELLE = { 1: "critique", 2: "fragile", 3: "moyen", 4: "solide", 5: "excellent" };

const SECTIONS = [
  { key: "accueil", icon: "◎", icone: "accueil", label: "Accueil" },
  { key: "point", icon: "◉", icone: "point", label: "Mon point de la semaine" },
  { key: "compta", icon: "₣", icone: "compta", label: "Ma comptabilité" },
  { key: "plan", icon: "✓", icone: "taches", label: "Mon plan d'action" },
  { key: "seances", icon: "◷", icone: "seances", label: "Mes séances" },
  { key: "diagnostic", icon: "◫", icone: "diagnostic", label: "Mon diagnostic" },
  { key: "resultats", icon: "↗", icone: "resultats", label: "Mes résultats" },
  { key: "outils", icon: "▤", icone: "outils", label: "Mes outils" },
  { key: "leadership", icon: "◈", icone: "programme", label: "Programme Leadership" },
  { key: "messages", icon: "✉", icone: "messages", label: "Écrire à mon consultant" },
  { key: "compte", icon: "⚙", icone: "compte", label: "Mon compte" },
];
// Groupes de la barre en verre (le client) : l'accompagnement, puis le contact et le compte.
const GROUPES = [
  { titre: "Mon accompagnement", cles: ["accueil", "point", "compta", "plan", "seances", "diagnostic", "resultats", "outils", "leadership"] },
  { titre: "Contact et compte", cles: ["messages", "compte"] },
];

function Titre({ sur, titre, texte }) {
  return (
    <div style={{ marginBottom: 22 }}>
      {sur && <div style={{ fontSize: 11.5, color: VERT, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>{sur}</div>}
      <h2 style={{ fontFamily: "'Fraunces', serif", fontSize: 28, fontWeight: 600, color: TOKENS.paper, margin: 0, lineHeight: 1.15 }}>{titre}</h2>
      {texte && <p style={{ fontSize: 14, color: MUTED, margin: "8px 0 0", lineHeight: 1.55, maxWidth: 620 }}>{texte}</p>}
    </div>
  );
}

function CarteAction({ a, lectureSeule, onStatut }) {
  const retard = a.statut !== "fait" && a.echeance && a.echeance < aujourdhui();
  return (
    <Carte style={{ padding: 14, opacity: a.statut === "fait" ? 0.75 : 1 }} accent={retard ? "rgba(180,101,74,0.5)" : undefined}>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        <span title={`Priorité ${a.priorite}`} style={{ width: 8, height: 8, borderRadius: "50%", background: priorityColor[a.priorite], marginTop: 6, flexShrink: 0 }} />
        <div style={{ flex: 1, fontSize: 14, color: TOKENS.paper, fontWeight: 600, lineHeight: 1.4, textDecoration: a.statut === "fait" ? "line-through" : "none" }}>{a.titre}</div>
      </div>
      {a.commentaire && <div style={{ fontSize: 13, color: MUTED, margin: "6px 0 0 16px", lineHeight: 1.5 }}>{a.commentaire}</div>}
      <div style={{ margin: "8px 0 0 16px" }}>
        {a.domaine && <Puce>{LIBELLE_DOMAINE[a.domaine]}</Puce>}
        <Puce color={MUTED}>{RESPONSABLES[a.responsable]}</Puce>
        {a.echeance && (
          <Puce color={retard ? TOKENS.clayText : MUTED} fond={retard ? "rgba(180,101,74,0.15)" : undefined}>
            {retard ? "En retard · " : "Pour le "}
            {fmtJour(a.echeance)}
          </Puce>
        )}
      </div>
      {!lectureSeule && (
        <div role="group" aria-label={`Avancement de ${a.titre}`} style={{ display: "flex", gap: 6, marginTop: 10 }}>
          {STATUTS.map((s) => {
            const on = a.statut === s.key;
            return (
              <button
                key={s.key}
                aria-pressed={on}
                onClick={() => !on && onStatut(a, s.key)}
                style={{ ...secondaryBtn, flex: 1, padding: "7px 0", fontSize: 12, borderColor: on ? VERT : "rgba(255,255,255,0.15)", color: on ? TOKENS.sageText : MUTED, background: on ? "rgba(107,143,113,0.12)" : "transparent" }}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      )}
    </Carte>
  );
}

function Accueil({ client, clientId, actions, seances, indicateurs, taches, setTaches, lectureSeule, onStatut, aller }) {
  const [saisie, setSaisie] = useState("");
  const maintenant = new Date().toISOString().slice(0, 16);
  const prochaine = seances.filter((s) => s.statut === "prevue" && s.debut >= maintenant).sort((a, b) => a.debut.localeCompare(b.debut))[0];
  const faites = actions.filter((a) => a.statut === "fait").length;
  const progression = actions.length ? faites / actions.length : 0;
  const aFaire = actions
    .filter((a) => a.statut !== "fait")
    .sort((a, b) => (a.echeance || "9999").localeCompare(b.echeance || "9999"))
    .slice(0, 3);
  const prenom = (client?.nom || "").split(" ")[0];

  const ajouterTache = async () => {
    if (!saisie.trim()) return;
    const t = await addTask("client", client.id, saisie.trim());
    setTaches((prev) => [t, ...prev]);
    setSaisie("");
  };
  const basculerTache = async (id) => {
    const t = taches.find((x) => x.id === id);
    const upd = await toggleTask(id, !t.fait);
    setTaches((prev) => prev.map((x) => (x.id === id ? upd : x)));
  };
  const supprimerTache = async (id) => {
    await removeTask(id);
    setTaches((prev) => prev.filter((x) => x.id !== id));
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
        <Titre sur="Mon espace perso" titre={`Bonjour ${prenom}`} texte={client?.focus ? `Votre objectif : ${client.focus}` : "Retrouvez ici tout votre accompagnement SYNCHRO."} />
        <FocusRing size={68} stroke={6} progress={progression} color={VERT} label={`${Math.round(progression * 100)}%`} />
      </div>

      <CartePoint clientId={clientId} aller={aller} lectureSeule={lectureSeule} />

      <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
        <button onClick={() => aller("seances")} style={{ all: "unset", cursor: "pointer" }}>
          <Carte accent="rgba(107,143,113,0.35)">
            <Libelle color={TOKENS.sageText}>Prochaine séance</Libelle>
            <div style={{ fontFamily: "'Fraunces', serif", fontSize: 19, color: TOKENS.paper }}>{prochaine ? fmtSeance(prochaine.debut) : "Pas encore fixée"}</div>
            {prochaine && (
              <div style={{ fontSize: 13, color: MUTED, marginTop: 6 }}>
                {MODES[prochaine.mode]}
                {prochaine.objet ? ` · ${prochaine.objet}` : ""}
              </div>
            )}
          </Carte>
        </button>
        <button onClick={() => aller("plan")} style={{ all: "unset", cursor: "pointer" }}>
          <Carte>
            <Libelle>Mon plan d'action</Libelle>
            <div style={{ fontFamily: "'Fraunces', serif", fontSize: 19, color: TOKENS.paper }}>{actions.length ? `${faites} action${faites > 1 ? "s" : ""} faite${faites > 1 ? "s" : ""} sur ${actions.length}` : "Bientôt prêt"}</div>
            <div style={{ height: 6, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden", marginTop: 10 }}>
              <div style={{ width: `${progression * 100}%`, height: "100%", background: VERT }} />
            </div>
          </Carte>
        </button>
      </div>

      <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 24, alignItems: "start" }}>
        <div>
          <Libelle>Mes prochaines actions</Libelle>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {aFaire.length === 0 && <EmptyState text={actions.length ? "Tout est fait. Bravo !" : "Votre consultant prépare votre plan d'action."} />}
            {aFaire.map((a) => (
              <CarteAction key={a.id} a={a} lectureSeule={lectureSeule} onStatut={onStatut} />
            ))}
          </div>
          {indicateurs.length > 0 && (
            <div style={{ marginTop: 22 }}>
              <Libelle>Mes repères</Libelle>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {indicateurs.map((ind) => {
                  const p = progressionIndicateur(ind);
                  return (
                    <Carte key={ind.id} style={{ padding: 12 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13.5 }}>
                        <span style={{ color: TOKENS.paper, fontWeight: 600 }}>{ind.nom}</span>
                        <span style={{ fontFamily: "'JetBrains Mono', monospace", color: p.ecart === 0 ? TOKENS.paper : p.bon ? TOKENS.sageText : TOKENS.clayText }}>{fmtNombre(p.dernier, ind.unite)}</span>
                      </div>
                      {p.progression !== null && (
                        <div style={{ height: 5, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden", marginTop: 8 }}>
                          <div style={{ width: `${p.progression}%`, height: "100%", background: VERT }} />
                        </div>
                      )}
                    </Carte>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <div>
          <Libelle>Mes tâches perso</Libelle>
          {!lectureSeule && (
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <input value={saisie} onChange={(e) => setSaisie(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ajouterTache()} placeholder="Une chose à ne pas oublier…" aria-label="Nouvelle tâche perso" style={inputStyle} />
              <button onClick={ajouterTache} style={primaryBtn(VERT)}>
                Ajouter
              </button>
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {taches.length === 0 && <EmptyState text="Vos petites tâches du quotidien, pour vous seul." />}
            {taches.map((t) => (
              <TaskRow key={t.id} t={{ ...t, title: t.titre, done: t.fait, priority: t.priorite }} onToggle={lectureSeule ? () => {} : basculerTache} onRemove={lectureSeule ? undefined : supprimerTache} priorityColor={priorityColor} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Plan({ actions, lectureSeule, onStatut }) {
  return (
    <div>
      <Titre sur="Accompagnement" titre="Mon plan d'action" texte="Les actions décidées avec votre consultant. Indiquez où vous en êtes : il le voit aussitôt." />
      {actions.length === 0 ? (
        <EmptyState text="Votre consultant prépare votre plan d'action." />
      ) : (
        <div className="synchro-grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 14, alignItems: "start" }}>
          {STATUTS.map((col) => {
            const liste = actions.filter((a) => a.statut === col.key);
            return (
              <div key={col.key}>
                <Libelle color={col.key === "fait" ? TOKENS.sageText : MUTED}>
                  {col.label} · {liste.length}
                </Libelle>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {liste.map((a) => (
                    <CarteAction key={a.id} a={a} lectureSeule={lectureSeule} onStatut={onStatut} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Seances({ seances }) {
  const maintenant = new Date().toISOString().slice(0, 16);
  const aVenir = seances.filter((s) => s.statut === "prevue" && s.debut >= maintenant).sort((a, b) => a.debut.localeCompare(b.debut));
  const faites = seances.filter((s) => s.statut === "faite");
  return (
    <div>
      <Titre sur="Accompagnement" titre="Mes séances" texte="Vos rendez-vous à venir et le compte rendu de chaque séance passée." />
      <Libelle color={TOKENS.sageText}>À venir · {aVenir.length}</Libelle>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
        {aVenir.length === 0 && <EmptyState text="Aucune séance programmée pour le moment." />}
        {aVenir.map((s) => (
          <Carte key={s.id} accent="rgba(107,143,113,0.35)">
            <div style={{ fontWeight: 700, fontSize: 15, color: TOKENS.paper }}>{fmtSeance(s.debut)}</div>
            <div style={{ marginTop: 6 }}>
              <Puce color={MUTED}>{MODES[s.mode]}</Puce>
              <Puce color={MUTED}>{s.duree_min} min</Puce>
            </div>
            {s.objet && <div style={{ fontSize: 13.5, color: TOKENS.paper, marginTop: 6 }}>{s.objet}</div>}
          </Carte>
        ))}
      </div>
      <Libelle>Comptes rendus · {faites.length}</Libelle>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {faites.length === 0 && <EmptyState text="Les comptes rendus apparaîtront ici après chaque séance." />}
        {faites.map((s) => (
          <Carte key={s.id}>
            <div style={{ fontWeight: 700, fontSize: 14.5, color: TOKENS.paper }}>{fmtSeance(s.debut)}</div>
            {s.objet && <div style={{ fontSize: 13, color: MUTED, marginTop: 2 }}>{s.objet}</div>}
            <div style={{ fontSize: 13.5, color: TOKENS.paper, marginTop: 10, lineHeight: 1.55, whiteSpace: "pre-wrap", borderLeft: `2px solid ${VERT}`, paddingLeft: 10 }}>{s.compte_rendu || "Compte rendu à venir."}</div>
          </Carte>
        ))}
      </div>
    </div>
  );
}

function Diagnostic({ diagnostics, profil }) {
  const { tries, domaines, debut: initial, fin: dernier, comparer } = vueParDomaine(diagnostics);
  return (
    <div>
      <Titre
        sur="Accompagnement"
        titre="Mon diagnostic"
        texte={comparer ? "Le cercle en pointillés montre où vous en étiez au départ ; la bulle pleine, où vous en êtes aujourd'hui." : "Le point fait avec votre consultant, domaine par domaine (1 = critique, 5 = excellent)."}
      />
      {!dernier ? (
        <EmptyState text="Votre consultant vous partagera ici votre diagnostic." />
      ) : (
        <>
          <Carte style={{ marginBottom: 20 }}>
            <Libelle>{comparer ? `Mon évolution · ${fmtJour(initial.date)} → ${fmtJour(dernier.date)}` : `Situation au ${fmtJour(dernier.date)}`}</Libelle>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {domaines.map(({ key: k, note, avant }) => {
                const delta = note && avant ? note - avant : 0;
                return (
                  <div key={k} className="synchro-niveau-ligne" style={{ display: "grid", gridTemplateColumns: "150px 1fr 80px", alignItems: "center", gap: 12 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: TOKENS.paper }}>{LIBELLE_DOMAINE[k]}</div>
                    <Niveau note={note} avant={avant} label={LIBELLE_DOMAINE[k]} />
                    <div style={{ fontSize: 12.5, color: delta > 0 ? TOKENS.sageText : delta < 0 ? TOKENS.clayText : MUTED, textAlign: "right" }}>
                      {note ? `${note}/5` : "—"}
                      {delta ? ` (${delta > 0 ? "+" : ""}${delta})` : ""}
                    </div>
                  </div>
                );
              })}
            </div>
          </Carte>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {[...tries].reverse().map((d) => (
              <Carte key={d.id}>
                <div style={{ fontWeight: 700, fontSize: 15, color: TOKENS.paper }}>{d.titre}</div>
                <div style={{ fontSize: 12.5, color: MUTED, marginTop: 2 }}>{fmtJour(d.date)}</div>
                <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                  {Object.entries(d.evaluations)
                    .filter(([, e]) => e.note || e.constat)
                    .map(([k, e]) => (
                      <div key={k} style={{ fontSize: 13.5, color: TOKENS.paper, lineHeight: 1.5 }}>
                        <strong>{LIBELLE_DOMAINE[k]}</strong>
                        {e.note ? <span style={{ color: MUTED }}> · {e.note}/5, {ECHELLE[e.note]}</span> : null}
                        {e.constat ? <span style={{ color: MUTED }}> — {e.constat}</span> : null}
                      </div>
                    ))}
                </div>
                {d.synthese && <div style={{ fontSize: 13.5, color: TOKENS.paper, marginTop: 10, lineHeight: 1.55, whiteSpace: "pre-wrap", borderLeft: `2px solid ${VERT}`, paddingLeft: 10 }}>{d.synthese}</div>}
                <ReponsesQuestionnaire d={d} profil={profil} pourClient />
              </Carte>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Resultats({ indicateurs }) {
  return (
    <div>
      <Titre sur="Accompagnement" titre="Mes résultats" texte="Les repères chiffrés suivis avec votre consultant : d'où vous partez, où vous en êtes, où vous allez." />
      {indicateurs.length === 0 ? (
        <EmptyState text="Vos repères chiffrés apparaîtront ici." />
      ) : (
        <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 16, alignItems: "start" }}>
          {indicateurs.map((ind) => {
            const p = progressionIndicateur(ind);
            return (
              <Carte key={ind.id}>
                <div style={{ fontWeight: 700, fontSize: 15, color: TOKENS.paper }}>{ind.nom}</div>
                <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>Objectif : {ind.sens === "hausse" ? "augmenter" : "réduire"}</div>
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
              </Carte>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Outils({ modules, client, clientId, lectureSeule }) {
  const [ouverte, setOuverte] = useState(null);
  const fiches = useFiches(clientId);
  const liste = modules.map((x) => ({ lance: x, mod: moduleParCle(x.module) })).filter((x) => x.mod);
  const nom = client?.profil === "entreprise" && client?.entreprise ? client.entreprise : client?.nom;
  return (
    <div>
      <Titre
        sur="Accompagnement"
        titre="Mes outils"
        texte="Les fiches remises par votre consultant. Remplissez-les ici, sur votre téléphone ou votre ordinateur : tout s'enregistre tout seul, même sans réseau. Votre consultant les voit avant chaque séance."
      />
      {liste.length === 0 ? (
        <EmptyState text="Votre consultant vous remettra ici vos fiches outils." />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {liste.map(({ lance, mod }) => (
            <Carte key={lance.id}>
              <div style={{ fontWeight: 700, fontSize: 17, color: TOKENS.paper, fontFamily: "'Fraunces', serif" }}>{mod.titre}</div>
              <div style={{ fontSize: 12.5, color: MUTED, marginTop: 2 }}>
                Depuis le {fmtJour(lance.lance_le)}
                {lance.statut === "termine" ? " · terminé" : ""}
              </div>
              <Libelle style={{ marginTop: 14 }}>Ce que nous visons</Libelle>
              <ul style={{ margin: "0 0 10px", paddingLeft: 18, color: TOKENS.paper, fontSize: 13.5, lineHeight: 1.6 }}>
                {mod.buts.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              {mod.notes_profil[client?.profil] && <div style={{ fontSize: 13, color: MUTED, lineHeight: 1.5, marginBottom: 14 }}>{mod.notes_profil[client.profil]}</div>}
              <Libelle style={{ marginTop: 6 }}>Mes fiches à remplir</Libelle>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {mod.fiches.map((f) => {
                  const cle = `${mod.key}:${f.key}`;
                  const on = ouverte === cle;
                  const lignes = Object.values(fiches.lignes).filter((l) => l.module === mod.key && l.fiche === f.key);
                  return (
                    <div key={f.key} style={{ border: on ? `1px solid ${VERT}` : "1px solid rgba(255,255,255,0.1)", borderRadius: 12, padding: on ? "0 14px 14px" : 0 }}>
                      <button
                        type="button"
                        aria-expanded={on}
                        onClick={() => setOuverte(on ? null : cle)}
                        style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 56, padding: on ? "12px 0" : "12px 14px", background: "transparent", border: "none", color: TOKENS.paper, textAlign: "left", cursor: "pointer", fontFamily: "'Inter', sans-serif" }}
                      >
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ display: "block", fontSize: 15, fontWeight: 700 }}>{f.titre}</span>
                          <span style={{ display: "block", fontSize: 12.5, color: MUTED, marginTop: 2 }}>{resumeFiche(f, fiches.saisies[cle], lignes)}</span>
                        </span>
                        <span aria-hidden="true" style={{ color: MUTED, fontSize: 18, transform: on ? "rotate(90deg)" : "none", transition: "transform .15s" }}>
                          ›
                        </span>
                      </button>
                      {on && <FicheRemplir clientId={clientId} mod={mod} fiche={f} nom={nom} accent={VERT} cote="client" lectureSeule={lectureSeule} />}
                    </div>
                  );
                })}
              </div>
            </Carte>
          ))}
        </div>
      )}
    </div>
  );
}

function Messages({ clientId, lectureSeule }) {
  const [note, setNote] = useState(null);
  const [brouillon, setBrouillon] = useState("");
  const [envoye, setEnvoye] = useState(false);
  useEffect(() => {
    fetchClientNote(clientId).then((n) => {
      setNote(n);
      setBrouillon(n?.note_client || "");
    });
  }, [clientId]);
  const envoyer = async () => {
    setNote(await upsertClientNote(clientId, brouillon));
    setEnvoye(true);
    window.setTimeout(() => setEnvoye(false), 3000);
  };
  return (
    <div style={{ maxWidth: 640 }}>
      <Titre sur="Échanges" titre="Écrire à mon consultant" texte="Un point à préparer, une difficulté, une bonne nouvelle : votre consultant le lira avant votre prochaine séance." />
      <textarea value={brouillon} onChange={(e) => setBrouillon(e.target.value)} readOnly={lectureSeule} rows={7} aria-label="Message à mon consultant" placeholder="Votre message…" style={{ ...inputStyle, width: "100%", resize: "vertical", fontFamily: "'Inter', sans-serif", lineHeight: 1.5 }} />
      {!lectureSeule && (
        <button onClick={envoyer} style={{ ...primaryBtn(VERT), marginTop: 12 }}>
          {envoye ? "Message transmis ✓" : "Transmettre à mon consultant"}
        </button>
      )}
      {note?.updated_at && <div style={{ fontSize: 12, color: MUTED, marginTop: 10 }}>Dernier envoi : {fmtJour(note.updated_at)}</div>}
    </div>
  );
}

function Compte({ client, lectureSeule }) {
  const [tel, setTel] = useState(client?.telephone || "");
  const [consent, setConsent] = useState(!!client?.consent_auto_contact);
  const [msg, setMsg] = useState("");
  const [erreur, setErreur] = useState("");
  const [mdp, setMdp] = useState({ actuel: "", nouveau: "" });
  const [msgMdp, setMsgMdp] = useState("");
  const [erreurMdp, setErreurMdp] = useState("");

  const enregistrer = async () => {
    setErreur("");
    try {
      await updateOwnClient(client.id, { telephone: tel, consent_auto_contact: consent });
      setMsg("Enregistré ✓");
      window.setTimeout(() => setMsg(""), 2500);
    } catch (e) {
      setErreur(e.message);
    }
  };
  const changerMdp = async (e) => {
    e.preventDefault();
    setErreurMdp("");
    try {
      await changePassword(mdp.actuel, mdp.nouveau);
      setMdp({ actuel: "", nouveau: "" });
      setMsgMdp("Mot de passe changé ✓");
    } catch (err) {
      setErreurMdp(err.message);
    }
  };

  return (
    <div style={{ maxWidth: 560 }}>
      <Titre sur="Paramètres" titre="Mon compte" />
      <Carte style={{ marginBottom: 16 }}>
        <Libelle>Mes coordonnées</Libelle>
        <div style={{ fontSize: 13.5, color: MUTED, marginBottom: 10 }}>
          Email de connexion : <span style={{ color: TOKENS.paper }}>{client?.email}</span>
        </div>
        <label style={{ fontSize: 12, color: MUTED }}>
          Téléphone (WhatsApp)
          <input value={tel} onChange={(e) => setTel(e.target.value)} readOnly={lectureSeule} style={{ ...inputStyle, width: "100%", marginTop: 4, boxSizing: "border-box" }} />
        </label>
        <label style={{ display: "flex", gap: 10, alignItems: "flex-start", margin: "14px 0", fontSize: 13.5, color: TOKENS.paper, cursor: "pointer", lineHeight: 1.45 }}>
          <input type="checkbox" checked={consent} disabled={lectureSeule} onChange={(e) => setConsent(e.target.checked)} style={{ width: 18, height: 18, accentColor: VERT, marginTop: 1 }} />
          J'accepte que mon consultant me contacte par WhatsApp, SMS ou téléphone pour mon suivi.
        </label>
        <Erreur texte={erreur} />
        {!lectureSeule && (
          <button onClick={enregistrer} style={primaryBtn(VERT)}>
            {msg || "Enregistrer"}
          </button>
        )}
      </Carte>
      {!lectureSeule && (
        <Carte style={{ marginBottom: 16 }}>
          <form onSubmit={changerMdp}>
            <Libelle>Changer mon mot de passe</Libelle>
            <input type="password" autoComplete="current-password" value={mdp.actuel} onChange={(e) => setMdp({ ...mdp, actuel: e.target.value })} placeholder="Mot de passe actuel" aria-label="Mot de passe actuel" style={{ ...inputStyle, width: "100%", marginBottom: 8, boxSizing: "border-box" }} />
            <input type="password" autoComplete="new-password" value={mdp.nouveau} onChange={(e) => setMdp({ ...mdp, nouveau: e.target.value })} placeholder="Nouveau mot de passe (10 caractères minimum)" aria-label="Nouveau mot de passe" style={{ ...inputStyle, width: "100%", marginBottom: 10, boxSizing: "border-box" }} />
            <Erreur texte={erreurMdp} />
            {msgMdp && <div style={{ color: TOKENS.sageText, fontSize: 13, marginBottom: 8 }}>{msgMdp}</div>}
            <button type="submit" style={secondaryBtn}>
              Changer le mot de passe
            </button>
          </form>
        </Carte>
      )}
      <a href="/confidentialite" style={{ fontSize: 13, color: MUTED }}>
        Confidentialité et données personnelles
      </a>
    </div>
  );
}

// apercu : le consultant regarde l'espace tel que le client le voit (lecture seule).
export function EspacePerso({ clientId, client, apercu = false }) {
  const [section, setSection] = useState("accueil");
  const [actions, setActions] = useState([]);
  const [seances, setSeances] = useState([]);
  const [diagnostics, setDiagnostics] = useState([]);
  const [indicateurs, setIndicateurs] = useState([]);
  const [taches, setTaches] = useState([]);
  const [modules, setModules] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  // Les fiches remplies sans réseau partent dès l'ouverture de l'espace.
  useEffect(() => {
    relancerFichesEnAttente();
    relancerPointEnAttente();
    relancerComptaEnAttente();
  }, []);

  useEffect(() => {
    let vivant = true;
    (async () => {
      try {
        const [a, s, d, i, t, mo] = await Promise.all([fetchActions(clientId), fetchSeances(clientId), fetchDiagnostics(clientId), fetchIndicateurs(clientId), fetchTasks("client", clientId), fetchModulesClient(clientId)]);
        if (!vivant) return;
        setActions(a);
        setSeances(s);
        // L'aperçu du consultant montre seulement ce que le client voit : les diagnostics partagés.
        setDiagnostics(d.filter((x) => x.partage));
        setIndicateurs(i);
        setTaches(t);
        setModules(mo);
      } catch (e) {
        if (vivant) setErreur(e.message || "Impossible de charger votre espace.");
      } finally {
        if (vivant) setChargement(false);
      }
    })();
    return () => {
      vivant = false;
    };
  }, [clientId]);

  const changerStatut = async (a, statut) => {
    try {
      const upd = await updateAction(a.id, { statut });
      setActions((prev) => prev.map((x) => (x.id === a.id ? upd : x)));
    } catch (e) {
      setErreur(e.message);
    }
  };

  const retards = actions.filter((a) => a.statut !== "fait" && a.echeance && a.echeance < aujourdhui()).length;
  const maintenant = new Date().toISOString().slice(0, 16);
  const seancesAVenir = seances.filter((x) => x.statut === "prevue" && x.debut >= maintenant).length;
  const nomAffiche = client?.profil === "entreprise" && client?.entreprise ? client.entreprise : client?.nom;

  return (
    <div
      className={apercu ? undefined : "synchro-coach-shell"}
      style={
        apercu
          ? { display: "flex", flexDirection: "column", minHeight: 640 }
          : {
              display: "flex",
              flexDirection: "row",
              minHeight: 640,
              backgroundColor: TOKENS.ink,
              backgroundImage:
                "radial-gradient(420px 380px at 6% 8%, rgba(107,143,113,0.30), transparent 70%), radial-gradient(400px 400px at 4% 96%, rgba(226,113,29,0.16), transparent 70%), linear-gradient(rgba(246,244,239,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(246,244,239,0.035) 1px, transparent 1px)",
              backgroundSize: "auto, auto, 30px 30px, 30px 30px",
            }
      }
    >
      {apercu ? (
        // Aperçu du consultant (dans la tour de contrôle) : menu simple en ligne, sans barre en verre.
        <nav aria-label="Mon espace perso" style={{ background: TOKENS.ink, padding: "16px 20px 12px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <div style={{ padding: "0 6px", marginBottom: 10 }}>
            <div style={{ fontSize: 11, color: VERT, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6 }}>Mon espace perso</div>
            <div style={{ fontSize: 13.5, color: TOKENS.paper, fontWeight: 600, marginTop: 4 }}>{nomAffiche}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
            {SECTIONS.map((s) => {
              const on = section === s.key;
              return (
                <button
                  key={s.key}
                  onClick={() => setSection(s.key)}
                  aria-current={on ? "page" : undefined}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    width: "auto",
                    padding: "7px 11px",
                    borderRadius: 10,
                    border: "none",
                    background: on ? "rgba(107,143,113,0.16)" : "transparent",
                    color: on ? TOKENS.sageText : "rgba(246,244,239,0.72)",
                    fontFamily: "'Inter', sans-serif",
                    fontWeight: 600,
                    fontSize: 12.5,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <span style={{ fontSize: 15, width: 18, textAlign: "center" }}>{s.icon}</span>
                  {s.label}
                  {s.key === "plan" && retards > 0 && <span style={{ marginLeft: "auto", fontSize: 11, color: TOKENS.clayText }}>{retards}</span>}
                </button>
              );
            })}
          </div>
        </nav>
      ) : (
        <BarreVerre
          cleMemoire="synchro-barre-espace"
          label="Mon espace perso"
          accent={VERT}
          marque={{ initiale: "S", titre: "Mon espace perso", sousTitre: nomAffiche }}
          sections={GROUPES.map((g) => ({
            titre: g.titre,
            items: SECTIONS.filter((x) => g.cles.includes(x.key)).map((x) => ({
              key: x.key,
              label: x.label,
              icone: x.icone,
              actif: section === x.key,
              onClick: () => setSection(x.key),
              badge: x.key === "plan" ? { n: retards, alerte: true } : x.key === "seances" ? { n: seancesAVenir } : undefined,
            })),
          }))}
          pied={{ nom: client?.nom || "Mon compte", detail: client?.profil === "entreprise" && client?.entreprise ? client.entreprise : "Entrepreneur solo", onSortir: () => logout() }}
        />
      )}
      <main className="synchro-content" style={{ flex: 1, background: apercu ? TOKENS.ink : "transparent", padding: apercu ? "26px 24px" : "34px 38px", minWidth: 0 }}>
        <Erreur texte={erreur} />
        {chargement ? (
          <div style={{ color: MUTED }}>Chargement de votre espace…</div>
        ) : (
          <>
            {section === "accueil" && <Accueil client={client} clientId={clientId} actions={actions} seances={seances} indicateurs={indicateurs} taches={taches} setTaches={setTaches} lectureSeule={apercu} onStatut={changerStatut} aller={setSection} />}
            {section === "point" && <PointSemaine clientId={clientId} actions={actions} setActions={setActions} lectureSeule={apercu} />}
            {section === "compta" && <Comptabilite clientId={clientId} cote="client" accent={VERT} lectureSeule={apercu} />}
            {section === "plan" && <Plan actions={actions} lectureSeule={apercu} onStatut={changerStatut} />}
            {section === "seances" && <Seances seances={seances} />}
            {section === "diagnostic" && <Diagnostic diagnostics={diagnostics} profil={client?.profil} />}
            {section === "resultats" && <Resultats indicateurs={indicateurs} />}
            {section === "outils" && <Outils modules={modules} client={client} clientId={clientId} lectureSeule={apercu} />}
            {section === "leadership" && <ParcoursSpace clientId={clientId} clientNom={client?.nom} readOnly={apercu} />}
            {section === "messages" && <Messages clientId={clientId} lectureSeule={apercu} />}
            {section === "compte" && <Compte client={client} lectureSeule={apercu} />}
          </>
        )}
      </main>
    </div>
  );
}
