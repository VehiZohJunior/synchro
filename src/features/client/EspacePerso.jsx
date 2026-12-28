// MON ESPACE PERSO : le seul espace qu'un client SYNCHRO connaît.
// Tout son accompagnement y est rangé : plan d'action, séances, diagnostic partagé, résultats,
// programme Leadership, messages et compte. Rien ici ne mentionne la console du cabinet.
import { useEffect, useState } from "react";
import { TOKENS, inputStyle, secondaryBtn, priorityColor } from "../../styles/tokens";
import { LOGO_SRC } from "../../assets/logo";
import { EmptyState, TaskRow } from "../../components/Shared";
import { FocusRing } from "../../components/FocusRing";
import { BarreVerre } from "../../components/BarreVerre";
import { ParcoursSpace } from "../parcours/ParcoursSpace";
import { fetchTasks, addTask, toggleTask, removeTask, updateOwnClient } from "../../lib/api";
import { fetchActions, updateAction, fetchSeances, fetchDiagnostics } from "../../lib/dossiersApi";
import { logout, changePassword } from "../../lib/auth";
import { Carte, Libelle, Puce, Niveau, Erreur, MUTED, LIBELLE_DOMAINE, aujourdhui, fmtJour, fmtSeance, fmtNombre, vueParDomaine, VerreContext, useBoutonPrincipal } from "../../components/suivi/ui";
import { ReponsesQuestionnaire } from "../../components/suivi/Questionnaire";
import { FicheRemplir } from "../../components/suivi/FicheRemplir";
import { resumeFiche } from "../../../shared/fiches.js";
import { useFiches, relancerFichesEnAttente } from "../../lib/fichesStore";
import { relancerPointEnAttente } from "../../lib/pointStore";
import { relancerComptaEnAttente } from "../../lib/comptaStore";
import { useReperes, relancerReperesEnAttente } from "../../lib/reperesStore";
import { useMessages, relancerMessagesEnAttente } from "../../lib/messagesStore";
import { Conversation } from "../../components/messages/Conversation";
import { garderEspace, espaceGarde } from "../../lib/horsLigne";
import { MesResultats, RappelReperes } from "../../components/suivi/ReperesClient";
import { Comptabilite } from "../../components/compta/Comptabilite";
import { PointSemaine, CartePoint } from "./PointSemaine";
import { Planning, CarteAgenda } from "./Planning";
import { usePlanning, relancerPlanningEnAttente } from "../../lib/planningStore";
import { relancerDiagnosticsEnAttente } from "../../lib/diagnosticStore";
import { MonDiagnostic, RappelDiagnostic } from "./AutoDiagnostic";
import { classer } from "../../../shared/planning.js";
import { moduleParCle } from "../../../shared/modules.js";
import { fetchModulesClient } from "../../lib/modulesApi";
import { progressionIndicateur } from "../../components/suivi/Courbe";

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
  { key: "planning", icon: "🗓", icone: "agenda", label: "Mon agenda" },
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
  { titre: "Mon accompagnement", cles: ["accueil", "point", "planning", "compta", "plan", "seances", "diagnostic", "resultats", "outils", "leadership"] },
  { titre: "Contact et compte", cles: ["messages", "compte"] },
];

// --- Habillage premium de l'espace client (couleurs SYNCHRO : vert-sombre, ember, crème) ---
const CSS_PREMIUM = `
.sy-topbar { display:flex; align-items:center; justify-content:space-between; gap:12px;
  padding:10px 16px; margin-bottom:24px; border-radius:14px;
  background:linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02));
  border:1px solid rgba(255,255,255,0.08); backdrop-filter:blur(8px); }
.sy-topbar-fil { display:flex; align-items:center; gap:8px; min-width:0; font-size:13px; }
.sy-topbar-crumb { color:rgba(246,244,239,0.55); font-weight:600; white-space:nowrap; }
.sy-topbar-sep { color:rgba(246,244,239,0.3); }
.sy-topbar-cur { color:#F6F4EF; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.sy-topbar-droite { display:flex; align-items:center; gap:14px; flex-shrink:0; }
.sy-topbar-live { display:inline-flex; align-items:center; gap:6px; font-size:12px; font-weight:600; color:#86AD8C; }
.sy-dot { width:7px; height:7px; border-radius:50%; background:#86AD8C; animation:sy-pulse 2.4s infinite; }
@keyframes sy-pulse { 0%{box-shadow:0 0 0 0 rgba(134,173,140,0.5);} 70%{box-shadow:0 0 0 6px rgba(134,173,140,0);} 100%{box-shadow:0 0 0 0 rgba(134,173,140,0);} }
.sy-topbar-date { font-size:12.5px; color:rgba(246,244,239,0.6); white-space:nowrap; }
.sy-topbar-ava { width:32px; height:32px; border-radius:50%; display:flex; align-items:center; justify-content:center;
  font-family:'Fraunces',serif; font-weight:600; font-size:15px; color:#1C2321;
  background:linear-gradient(135deg,#E2711D,#86AD8C); flex-shrink:0; }
.sy-stats { display:grid; grid-template-columns:repeat(3,1fr); gap:16px; margin-bottom:26px; }
.sy-stat-btn { all:unset; cursor:pointer; display:block; }
.sy-stat { position:relative; overflow:hidden; padding:18px; border-radius:18px; min-height:118px;
  background:linear-gradient(152deg, rgba(255,255,255,0.12), rgba(255,255,255,0.04)); border:1px solid rgba(255,255,255,0.18);
  box-shadow:0 12px 30px rgba(0,0,0,0.26), inset 0 1px 0 rgba(255,255,255,0.28); transition:transform .18s ease, border-color .18s ease, box-shadow .18s ease; }
.sy-stat::before { content:""; position:absolute; inset:0; pointer-events:none;
  background:radial-gradient(160px 120px at 88% -12%, rgba(var(--acc),0.24), transparent 70%); }
.sy-stat::after { content:""; position:absolute; left:0; right:0; top:0; height:1px;
  background:linear-gradient(90deg, transparent, rgba(255,255,255,0.16), transparent); }
.sy-stat-btn:hover .sy-stat { transform:translateY(-3px); border-color:rgba(var(--acc),0.5); box-shadow:0 18px 42px rgba(0,0,0,0.36); }
.sy-stat-haut { display:flex; align-items:flex-start; justify-content:space-between; gap:10px; }
.sy-stat-label { font-size:11.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.6px; color:rgba(246,244,239,0.6); }
.sy-stat-val { font-family:'Fraunces',serif; font-weight:600; font-size:23px; color:#F6F4EF; margin-top:12px; line-height:1.15; }
.sy-stat-sous { font-size:12.5px; color:rgba(246,244,239,0.58); margin-top:6px; line-height:1.45; }
.sy-stat-barre { height:6px; border-radius:999px; background:rgba(255,255,255,0.08); overflow:hidden; margin-top:12px; }
.sy-stat-barre > span { display:block; height:100%; border-radius:999px; transition:width .6s cubic-bezier(.4,0,.2,1); }
@media (max-width:760px){ .sy-stats { grid-template-columns:1fr !important; } .sy-topbar-date, .sy-topbar-crumb, .sy-topbar-sep { display:none; } }
@media (min-width:761px) and (max-width:1100px){ .sy-stats { grid-template-columns:1fr 1fr !important; } }

/* Mouvement « verre liquide » : chaque écran apparaît en douceur (fondu + léger glissé vers le haut)
   quand on change de rubrique, et les boutons d'action ont un petit retour au clic. Sobre et fluide. */
@keyframes sy-entree { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:none; } }
.sy-section { animation:sy-entree .3s cubic-bezier(.4,0,.2,1) both; }
.synchro-content button { transition:transform .12s ease; }
.synchro-content button:active { transform:scale(0.97); }
@media (prefers-reduced-motion: reduce) {
  .sy-section { animation:none; }
  .synchro-content button { transition:none; }
  .synchro-content button:active { transform:none; }
}
`;

function BarreHaut({ sectionLabel, initiale = "S" }) {
  const brut = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const date = brut.charAt(0).toUpperCase() + brut.slice(1);
  return (
    <div className="sy-topbar">
      <div className="sy-topbar-fil">
        <span className="sy-topbar-crumb">Espace client</span>
        <span className="sy-topbar-sep" aria-hidden="true">›</span>
        <span className="sy-topbar-cur">{sectionLabel}</span>
      </div>
      <div className="sy-topbar-droite">
        <span className="sy-topbar-live"><i className="sy-dot" aria-hidden="true" />En ligne</span>
        <span className="sy-topbar-date">{date}</span>
        <span className="sy-topbar-ava" aria-hidden="true">{initiale}</span>
      </div>
    </div>
  );
}

function CarteStat({ label, valeur, sous, accent = "134,173,140", gauge, progress, onClick }) {
  const corps = (
    <div className="sy-stat" style={{ "--acc": accent }}>
      <div className="sy-stat-haut">
        <span className="sy-stat-label">{label}</span>
        {gauge !== undefined && <FocusRing size={46} stroke={5} progress={gauge} color={`rgb(${accent})`} label={`${Math.round(gauge * 100)}%`} />}
      </div>
      <div className="sy-stat-val">{valeur}</div>
      {sous && <div className="sy-stat-sous">{sous}</div>}
      {progress !== undefined && (
        <div className="sy-stat-barre">
          <span style={{ width: `${Math.round(progress * 100)}%`, background: `rgb(${accent})` }} />
        </div>
      )}
    </div>
  );
  return onClick ? (
    <button type="button" className="sy-stat-btn" onClick={onClick}>
      {corps}
    </button>
  ) : (
    corps
  );
}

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

// « Installer l'application » : visible tant que SYNCHRO n'est pas déjà posée sur l'écran d'accueil.
// Sur un téléphone qui le permet, le bouton lance l'installation directe ; sinon il ouvre le guide
// pas-à-pas (valable pour tout téléphone et tout navigateur), sans fichier à télécharger.
function CarteInstaller() {
  const btnP = useBoutonPrincipal();
  const [prompt, setPrompt] = useState(() => (typeof window !== "undefined" ? window.__pwaPrompt : null));
  const [installee, setInstallee] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const standalone = window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator?.standalone;
    if (standalone) {
      setInstallee(true);
      return undefined;
    }
    const onReady = () => setPrompt(window.__pwaPrompt);
    const onInstalled = () => setInstallee(true);
    window.addEventListener("pwa-prompt-ready", onReady);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("pwa-prompt-ready", onReady);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  if (installee) return null;
  const installer = async () => {
    if (prompt) {
      prompt.prompt();
      try {
        await prompt.userChoice;
      } catch {
        /* l'utilisateur a fermé l'invite : on garde le bouton */
      }
      window.__pwaPrompt = null;
      setPrompt(null);
    } else {
      window.location.href = "/installer";
    }
  };
  return (
    <Carte accent="rgba(226,113,29,0.5)" style={{ marginBottom: 22, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14, justifyContent: "space-between" }}>
      <div style={{ minWidth: 0 }}>
        <Libelle color={TOKENS.ember}>Installer l'application</Libelle>
        <div style={{ fontSize: 13.5, color: TOKENS.paper, lineHeight: 1.5 }}>
          Posez SYNCHRO sur l'écran d'accueil de votre téléphone : elle s'ouvre en plein écran et se met à jour toute seule, sans rien réinstaller.
        </div>
      </div>
      <button onClick={installer} style={{ ...btnP(TOKENS.ember), flexShrink: 0 }}>
        Installer l'application
      </button>
    </Carte>
  );
}

function Accueil({ client, clientId, actions, seances, indicateurs, messagesNonLus, taches, setTaches, lectureSeule, onStatut, aller }) {
  const btnP = useBoutonPrincipal();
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
  const seanceCourt = (debut) => {
    const t = new Date(debut + ":00Z");
    const j = t.toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }).replace(".", "");
    const h = t.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
    return `${j} · ${h}`;
  };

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
      <Titre sur="Espace client" titre={`Bonjour ${prenom}`} texte={client?.focus ? `Votre objectif : ${client.focus}` : "Retrouvez ici tout votre accompagnement SYNCHRO."} />

      {!lectureSeule && <CarteInstaller />}

      <div className="sy-stats">
        <CarteStat
          label="Ma progression"
          valeur={actions.length ? `${faites} / ${actions.length}` : "—"}
          sous={actions.length ? `action${faites > 1 ? "s" : ""} réalisée${faites > 1 ? "s" : ""}` : "Plan en préparation"}
          accent="134,173,140"
          gauge={progression}
          onClick={() => aller("plan")}
        />
        <CarteStat
          label="Prochaine séance"
          valeur={prochaine ? seanceCourt(prochaine.debut) : "À fixer"}
          sous={prochaine ? `${MODES[prochaine.mode]}${prochaine.objet ? ` · ${prochaine.objet}` : ""}` : "Votre consultant la programmera"}
          accent="226,113,29"
          onClick={() => aller("seances")}
        />
        <CarteStat
          label="Mes repères"
          valeur={indicateurs.length ? `${indicateurs.length}` : "—"}
          sous={indicateurs.length ? `indicateur${indicateurs.length > 1 ? "s" : ""} suivi${indicateurs.length > 1 ? "s" : ""}` : "À définir ensemble"}
          accent="228,220,203"
          onClick={() => aller("resultats")}
        />
      </div>

      {!lectureSeule && <CarteMessages nonLus={messagesNonLus} aller={aller} />}
      <CartePoint clientId={clientId} aller={aller} lectureSeule={lectureSeule} />
      <CarteAgenda clientId={clientId} aller={aller} lectureSeule={lectureSeule} />
      <RappelDiagnostic clientId={clientId} aller={aller} lectureSeule={lectureSeule} />
      <RappelReperes indicateurs={indicateurs} aller={aller} lectureSeule={lectureSeule} />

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
              <button onClick={ajouterTache} style={btnP(VERT)}>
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

function Diagnostic({ diagnostics, profil, clientId, lectureSeule }) {
  const { tries, domaines, debut: initial, fin: dernier, comparer } = vueParDomaine(diagnostics);
  return (
    <div>
      <Titre sur="Accompagnement" titre="Mon diagnostic" texte="Faites le point sur votre entreprise, voyez où ça coince et ce qu'il faut travailler. Retrouvez aussi ici ce que votre consultant partage avec vous." />

      <MonDiagnostic clientId={clientId} profil={profil} lectureSeule={lectureSeule} />

      <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 22 }}>
        <Libelle color={TOKENS.ember}>Le point avec votre consultant</Libelle>
        <p style={{ fontSize: 13.5, color: MUTED, margin: "0 0 16px", lineHeight: 1.55, maxWidth: 620 }}>
          {comparer ? "Le cercle en pointillés montre où vous en étiez au départ ; la bulle pleine, où vous en êtes aujourd'hui." : "Le point fait avec votre consultant, domaine par domaine (1 = critique, 5 = excellent)."}
        </p>
      </div>
      {!dernier ? (
        <EmptyState text="Votre consultant vous partagera ici son point, domaine par domaine." />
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
  const m = useMessages(clientId, "client", { actif: true });
  return (
    <div>
      <Titre sur="Échanges" titre="Écrire à mon consultant" texte="Une question, une difficulté, une bonne nouvelle : écrivez à votre consultant, il vous répond ici." />
      <Conversation m={m} moi="client" accent={VERT} lectureSeule={lectureSeule} />
    </div>
  );
}

// Accueil : les messages du consultant pas encore lus.
function CarteMessages({ nonLus, aller }) {
  if (!nonLus.length) return null;
  const dernier = nonLus[nonLus.length - 1];
  return (
    <button type="button" onClick={() => aller("messages")} style={{ all: "unset", cursor: "pointer", display: "block", marginBottom: 20 }}>
      <Carte accent="rgba(107,143,113,0.55)">
        <Libelle color={TOKENS.sageText}>{nonLus.length === 1 ? "1 nouveau message de votre consultant" : `${nonLus.length} nouveaux messages de votre consultant`}</Libelle>
        <div style={{ fontSize: 14, color: TOKENS.paper, lineHeight: 1.5, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>« {dernier.texte} »</div>
        <div style={{ fontSize: 13, color: TOKENS.sageText, fontWeight: 700, marginTop: 8 }}>Lire et répondre →</div>
      </Carte>
    </button>
  );
}

function Compte({ client, lectureSeule }) {
  const btnP = useBoutonPrincipal();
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
          <button onClick={enregistrer} style={btnP(VERT)}>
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
export function EspacePerso({ clientId, client, apercu = false, sectionInitiale }) {
  const [section, setSection] = useState(sectionInitiale || "accueil");
  const [actions, setActions] = useState([]);
  const [seances, setSeances] = useState([]);
  const [diagnostics, setDiagnostics] = useState([]);
  const reperes = useReperes(clientId);
  const indicateurs = reperes.indicateurs;
  const messages = useMessages(clientId, "client");
  const messagesNonLus = apercu ? [] : messages.nonLus;
  const planning = usePlanning(clientId);
  const rappelsAgenda = apercu ? 0 : classer(planning.activites).rappels.length;
  const [taches, setTaches] = useState([]);
  const [modules, setModules] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [gardeLe, setGardeLe] = useState("");
  const [rechargement, setRechargement] = useState(0); // sans réseau : date des informations gardées sur l'appareil

  // Les fiches remplies sans réseau partent dès l'ouverture de l'espace.
  useEffect(() => {
    relancerFichesEnAttente();
    relancerPointEnAttente();
    relancerComptaEnAttente();
    relancerReperesEnAttente();
    relancerMessagesEnAttente();
    relancerPlanningEnAttente();
    relancerDiagnosticsEnAttente();
  }, []);

  useEffect(() => {
    let vivant = true;
    (async () => {
      try {
        const [a, s, d, t, mo] = await Promise.all([fetchActions(clientId), fetchSeances(clientId), fetchDiagnostics(clientId), fetchTasks("client", clientId), fetchModulesClient(clientId)]);
        if (!vivant) return;
        setActions(a);
        setSeances(s);
        // L'aperçu du consultant montre seulement ce que le client voit : les diagnostics partagés.
        setDiagnostics(d.filter((x) => x.partage));
        setTaches(t);
        setModules(mo);
        setGardeLe("");
        if (!apercu) garderEspace(clientId, { actions: a, seances: s, diagnostics: d.filter((x) => x.partage), taches: t, modules: mo });
      } catch (e) {
        if (!vivant) return;
        const g = !e.status && !apercu ? espaceGarde(clientId) : null;
        if (g) {
          setActions(g.actions || []);
          setSeances(g.seances || []);
          setDiagnostics(g.diagnostics || []);
          setTaches(g.taches || []);
          setModules(g.modules || []);
          setGardeLe(g.garde_le || "");
        } else setErreur(e.message || "Impossible de charger votre espace.");
      } finally {
        if (vivant) setChargement(false);
      }
    })();
    return () => {
      vivant = false;
    };
  }, [clientId, apercu, rechargement]);

  // Retour du réseau après une ouverture hors ligne : on recharge les informations.
  useEffect(() => {
    if (!gardeLe) return;
    const surOnline = () => setRechargement((n) => n + 1);
    window.addEventListener("online", surOnline);
    const essai = setInterval(surOnline, 30000); // le réseau peut revenir sans signal du téléphone
    return () => {
      window.removeEventListener("online", surOnline);
      clearInterval(essai);
    };
  }, [gardeLe]);

  // En changeant de rubrique, on revient en haut : sur téléphone le contenu s'affiche aussitôt,
  // sans avoir à faire défiler sous le menu.
  useEffect(() => {
    if (apercu) return;
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }, [section, apercu]);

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
    <VerreContext.Provider value={!apercu}>
    <div
      className={apercu ? undefined : "synchro-coach-shell"}
      style={
        apercu
          ? { display: "flex", flexDirection: "column", minHeight: 640 }
          : {
              display: "flex",
              flexDirection: "row",
              minHeight: 640,
              backgroundColor: "#d8cfc1",
              // Photo d'une pièce chaleureuse et ensoleillée : elle transparaît derrière le menu
              // en verre clair (comme la référence). Le contenu, lui, a son propre panneau sombre.
              backgroundImage:
                "linear-gradient(120deg, rgba(255,250,244,0.06), rgba(60,44,28,0.12)), url('/fond-espace.jpg')",
              backgroundSize: "cover, cover",
              backgroundPosition: "center, center",
              backgroundRepeat: "no-repeat, no-repeat",
            }
      }
    >
      {apercu ? (
        // Aperçu du consultant (dans la tour de contrôle) : menu simple en ligne, sans barre en verre.
        <nav aria-label="Espace client" style={{ background: TOKENS.ink, padding: "16px 20px 12px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <div style={{ padding: "0 6px", marginBottom: 10 }}>
            <div style={{ fontSize: 11, color: VERT, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6 }}>Espace client</div>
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
          label="Espace client"
          accent={VERT}
          clair
          liquide
          marque={{ initiale: "S", logo: LOGO_SRC, titre: "Espace client", sousTitre: nomAffiche }}
          sections={GROUPES.map((g) => ({
            titre: g.titre,
            items: SECTIONS.filter((x) => g.cles.includes(x.key)).map((x) => ({
              key: x.key,
              label: x.label,
              icone: x.icone,
              actif: section === x.key,
              onClick: () => setSection(x.key),
              badge: x.key === "plan" ? { n: retards, alerte: true } : x.key === "planning" ? { n: rappelsAgenda, alerte: true } : x.key === "seances" ? { n: seancesAVenir } : x.key === "messages" ? { n: messagesNonLus.length, alerte: true } : undefined,
            })),
          }))}
          pied={{ nom: client?.nom || "Mon compte", detail: client?.profil === "entreprise" && client?.entreprise ? client.entreprise : "Entrepreneur solo", onSortir: () => logout() }}
        />
      )}
      <main className="synchro-content" style={{ flex: 1, background: apercu ? TOKENS.ink : "linear-gradient(180deg, rgba(20,24,22,0.80), rgba(16,19,17,0.86))", backdropFilter: apercu ? undefined : "blur(3px)", WebkitBackdropFilter: apercu ? undefined : "blur(3px)", padding: apercu ? "26px 24px" : "34px 38px", minWidth: 0, borderRadius: apercu ? 0 : "26px 0 0 26px", boxShadow: apercu ? "none" : "-22px 0 50px rgba(30,20,10,0.22)" }}>
        {!apercu && <style>{CSS_PREMIUM}</style>}
        {!apercu && <BarreHaut sectionLabel={SECTIONS.find((s) => s.key === section)?.label || "Accueil"} initiale={(nomAffiche || "S").trim().charAt(0).toUpperCase() || "S"} />}
        <Erreur texte={erreur} />
        {gardeLe && (
          <div role="status" style={{ fontSize: 13, color: TOKENS.ember, background: "rgba(226,113,29,0.1)", border: "1px solid rgba(226,113,29,0.3)", borderRadius: 10, padding: "8px 12px", marginBottom: 16, lineHeight: 1.45 }}>
            Sans réseau : vous voyez les informations gardées sur cet appareil le {fmtJour(gardeLe)}. Ce que vous notez partira dès le retour du réseau.
          </div>
        )}
        {chargement ? (
          <div style={{ color: MUTED }}>Chargement de votre espace…</div>
        ) : (
          <div className={apercu ? undefined : "sy-section"} key={section}>
            {section === "accueil" && <Accueil client={client} clientId={clientId} actions={actions} seances={seances} indicateurs={indicateurs} messagesNonLus={messagesNonLus} taches={taches} setTaches={setTaches} lectureSeule={apercu} onStatut={changerStatut} aller={setSection} />}
            {section === "point" && <PointSemaine clientId={clientId} actions={actions} setActions={setActions} lectureSeule={apercu} />}
            {section === "planning" && <Planning clientId={clientId} lectureSeule={apercu} coach={apercu} />}
            {section === "compta" && <Comptabilite clientId={clientId} cote="client" accent={VERT} lectureSeule={apercu} />}
            {section === "plan" && <Plan actions={actions} lectureSeule={apercu} onStatut={changerStatut} />}
            {section === "seances" && <Seances seances={seances} />}
            {section === "diagnostic" && <Diagnostic diagnostics={diagnostics} profil={client?.profil} clientId={clientId} lectureSeule={apercu} />}
            {section === "resultats" && <MesResultats r={reperes} lectureSeule={apercu} Titre={Titre} clientId={clientId} />}
            {section === "outils" && <Outils modules={modules} client={client} clientId={clientId} lectureSeule={apercu} />}
            {section === "leadership" && <ParcoursSpace clientId={clientId} clientNom={client?.nom} readOnly={apercu} />}
            {section === "messages" && <Messages clientId={clientId} lectureSeule={apercu} />}
            {section === "compte" && <Compte client={client} lectureSeule={apercu} />}
          </div>
        )}
      </main>
    </div>
    </VerreContext.Provider>
  );
}
