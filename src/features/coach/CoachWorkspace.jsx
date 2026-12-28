import { useEffect, useMemo, useState } from "react";
import { logout } from "../../lib/auth";
import { TOKENS, inputStyle, primaryBtn, secondaryBtn } from "../../styles/tokens";
import { BarreVerre } from "../../components/BarreVerre";
import { LOGO_SRC } from "../../assets/logo";
import { FocusRing } from "../../components/FocusRing";
import { fetchClients, fetchTasks, fetchHabits, fetchTodaySessionCount } from "../../lib/api";
import { CoachTasks } from "./CoachTasks";
import { CoachHabits } from "./CoachHabits";
import { CoachFocus } from "./CoachFocus";
import { CoachClients } from "./CoachClients";
import { CoachReminders } from "./CoachReminders";
import { EspacePerso } from "../client/EspacePerso";
import { CoachResultats } from "./CoachResultats";
import { ConsoleDev } from "../dev/ConsoleDev";
import { CoachParcours } from "../parcours/CoachParcours";
import { CoachDemandes } from "./CoachDemandes";
import { CoachApercu } from "./CoachApercu";
import { fetchDemandes } from "../../lib/demandesApi";
import { fetchApercu, fetchMessagesCoach } from "../../lib/dossiersApi";
import { relancerFichesEnAttente } from "../../lib/fichesStore";
import { relancerComptaEnAttente } from "../../lib/comptaStore";
import { relancerMessagesEnAttente } from "../../lib/messagesStore";

const navCabinet = [
  { key: "apercu", icone: "tableau", label: "Tableau de bord" },
  { key: "demandes", icone: "demandes", label: "Demandes" },
  { key: "clients", icone: "dossiers", label: "Dossiers clients" },
  { key: "resultats", icone: "resultats", label: "Résultats clients" },
  { key: "reminders", icone: "relances", label: "Relances" },
  { key: "parcours", icone: "programme", label: "Programme Leadership" },
];
const navDev = [
  { key: "etat", icone: "etat", label: "État du système" },
  { key: "comptes", icone: "comptes", label: "Comptes clients" },
];
const navPerso = [
  { key: "tasks", icone: "taches", label: "Mes tâches" },
  { key: "habits", icone: "habitudes", label: "Mes habitudes" },
  { key: "focus", icone: "focus", label: "Focus" },
];

// TOUR DE CONTRÔLE : l'espace du fondateur, invisible des clients.
// Deux espaces : ESPACE ADMIN (accompagnement des clients) et CONSOLE DEV (veille technique).
export function CoachWorkspace({ coachId, profil }) {
  const [espace, setEspace] = useState("admin"); // admin | dev
  const [tab, setTab] = useState("apercu");
  const [vueDev, setVueDev] = useState("etat");
  // Ouverture directe d'un dossier (depuis le tableau de bord) ou création depuis une demande du site.
  const [ouvrir, setOuvrir] = useState(null); // { n, id, onglet }
  const [brouillon, setBrouillon] = useState(null);
  const aller = (cle, clientId, onglet) => {
    setPreviewClientId(null);
    setOuvrir(clientId ? { n: Date.now(), id: clientId, onglet } : null);
    setEspace("admin");
    setTab(cle);
  };
  const rechargerRoster = () => fetchClients(coachId).then(setRoster);
  const [nouvelles, setNouvelles] = useState(0);
  const [roster, setRoster] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewClientId, setPreviewClientId] = useState(null);
  const [previewSection, setPreviewSection] = useState(null); // section d'ouverture de l'aperçu (ex. agenda)
  const [pickerValue, setPickerValue] = useState("");
  // Ouvrir l'espace d'un client directement sur son agenda (depuis le tableau de bord).
  const voirAgendaClient = (id) => {
    setPreviewSection("planning");
    setPreviewClientId(id);
  };
  const [dayStats, setDayStats] = useState({ taskScore: 0, habitScore: 0, focusScore: 0 });

  const compterDemandes = () =>
    fetchDemandes()
      .then((rows) => setNouvelles(rows.filter((d) => d.statut === "nouvelle").length))
      .catch(() => {});
  useEffect(() => {
    compterDemandes();
    // Les fiches complétées en séance sans réseau partent dès l'ouverture de la tour.
    relancerFichesEnAttente();
    relancerComptaEnAttente();
    relancerMessagesEnAttente();
  }, []);

  useEffect(() => {
    fetchClients(coachId).then((rows) => {
      setRoster(rows);
      setLoading(false);
    });
  }, [coachId]);

  // Un nouveau client peut s'inscrire pendant que la tour est ouverte : on rafraîchit la liste au
  // retour sur l'onglet et de temps en temps, pour voir arriver les clients en attente.
  useEffect(() => {
    const recharger = () => fetchClients(coachId).then(setRoster).catch(() => {});
    const surRetour = () => document.visibilityState === "visible" && recharger();
    document.addEventListener("visibilitychange", surRetour);
    window.addEventListener("focus", surRetour);
    const t = setInterval(() => document.visibilityState === "visible" && recharger(), 60000);
    return () => {
      document.removeEventListener("visibilitychange", surRetour);
      window.removeEventListener("focus", surRetour);
      clearInterval(t);
    };
  }, [coachId]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [tasks, habits, sessions] = await Promise.all([
        fetchTasks("coach", coachId),
        fetchHabits("coach", coachId),
        fetchTodaySessionCount(coachId),
      ]);
      if (!alive) return;
      setDayStats({
        taskScore: tasks.length ? tasks.filter((t) => t.fait).length / tasks.length : 0,
        habitScore: habits.length ? habits.filter((h) => h.fait_aujourd_hui).length / habits.length : 0,
        focusScore: Math.min(sessions / 4, 1),
      });
    })();
    return () => {
      alive = false;
    };
  }, [coachId, tab]);

  const dayProgress = useMemo(
    () => (dayStats.taskScore + dayStats.habitScore + dayStats.focusScore) / 3,
    [dayStats]
  );

  const previewClient = roster.find((c) => c.id === previewClientId);
  // Compteurs de la barre : demandes nouvelles, actions en retard, dossiers, clients à relancer.
  const [enRetard, setEnRetard] = useState(0);
  const [messagesNonLus, setMessagesNonLus] = useState(0);
  useEffect(() => {
    fetchApercu()
      .then((d) => setEnRetard(d.actions_en_retard?.length || 0))
      .catch(() => {});
    const compterMessages = () =>
      fetchMessagesCoach()
        .then((l) => setMessagesNonLus(l.reduce((s, c) => s + c.non_lus, 0)))
        .catch(() => {});
    compterMessages();
    window.addEventListener("synchro-messages-lus", compterMessages);
    return () => window.removeEventListener("synchro-messages-lus", compterMessages);
  }, [tab]);
  const aRelancer = roster.filter((c) => c.statut === "attention").length;
  const enAttente = roster.filter((c) => c.validation === "en_attente").length;
  const badges = {
    apercu: { n: enRetard, alerte: true },
    demandes: { n: nouvelles, alerte: true },
    // Un nouveau client à accepter passe avant tout ; puis les messages non lus ; puis le nombre de dossiers.
    clients: enAttente ? { n: enAttente, alerte: true } : messagesNonLus ? { n: messagesNonLus, alerte: true } : { n: roster.length },
    reminders: { n: aRelancer, alerte: true },
  };

  return (
    <div
      className="synchro-coach-shell"
      style={{
        display: "flex",
        minHeight: 640,
        backgroundColor: TOKENS.ink,
        backgroundImage:
          "radial-gradient(420px 360px at 8% 6%, rgba(226,113,29,0.22), transparent 70%), radial-gradient(420px 420px at 4% 96%, rgba(107,143,113,0.26), transparent 70%), linear-gradient(rgba(246,244,239,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(246,244,239,0.035) 1px, transparent 1px)",
        backgroundSize: "auto, auto, 30px 30px, 30px 30px",
      }}
    >
      <BarreVerre
        cleMemoire="synchro-barre-tour"
        label="Menu de la tour de contrôle"
        marque={{ initiale: "S", logo: LOGO_SRC, titre: "Tour de contrôle", sousTitre: "SYNCHRO · cabinet" }}
        bascules={[
          ["admin", "Espace admin", "admin"],
          ["dev", "Console dev", "dev"],
        ].map(([k, l, ic]) => ({
          key: k,
          label: l,
          icone: ic,
          actif: espace === k,
          onClick: () => {
            setPreviewClientId(null);
            setEspace(k);
          },
        }))}
        sections={
          espace === "dev"
            ? [{ items: navDev.map((n) => ({ ...n, actif: vueDev === n.key, onClick: () => setVueDev(n.key) })) }]
            : [
                {
                  titre: "Cabinet",
                  items: navCabinet.map((n) => ({ ...n, actif: !previewClientId && tab === n.key, onClick: () => aller(n.key), badge: badges[n.key] })),
                },
                {
                  titre: "Mon organisation",
                  items: navPerso.map((n) => ({ ...n, actif: !previewClientId && tab === n.key, onClick: () => aller(n.key) })),
                },
              ]
        }
        bloc={
          espace === "admin" && (
            <div style={{ padding: "12px", borderRadius: 14, background: "rgba(107,143,113,0.1)", border: "1px solid rgba(107,143,113,0.28)" }}>
              <div style={{ fontSize: 10.5, color: TOKENS.sageText, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 }}>
                Voir l'espace d'un client
              </div>
              <select
                aria-label="Choisir un client"
                value={pickerValue}
                onChange={(e) => setPickerValue(e.target.value)}
                style={{ ...inputStyle, width: "100%", fontSize: 12.5, padding: "8px 10px", marginBottom: 8, background: "rgba(0,0,0,0.25)" }}
              >
                <option value="">Choisir un client…</option>
                {roster.filter((c) => c.validation !== "en_attente").map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.profil === "entreprise" && c.entreprise ? `${c.entreprise} (${c.nom})` : c.nom}
                  </option>
                ))}
              </select>
              <button
                disabled={!pickerValue}
                onClick={() => {
                  setPreviewSection(null);
                  setPreviewClientId(pickerValue);
                }}
                style={{ ...primaryBtn(TOKENS.sage), width: "100%", padding: "8px 0", fontSize: 12.5, opacity: pickerValue ? 1 : 0.4 }}
              >
                Voir son espace
              </button>
            </div>
          )
        }
        blocReplie={{ label: "Voir l'espace d'un client", icone: "voir" }}
        extra={
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px", borderRadius: 14, background: "rgba(0,0,0,0.18)" }}>
            <FocusRing size={50} stroke={6} progress={dayProgress} color={TOKENS.ember} label={`${Math.round(dayProgress * 100)}%`} />
            <div style={{ fontSize: 11.5, color: "rgba(246,244,239,0.62)", lineHeight: 1.4 }}>
              Anneau du jour
              <br />
              privé, non visible des clients
            </div>
          </div>
        }
        pied={{ nom: profil?.nom || "Fondateur", detail: "Fondateur", onSortir: () => logout() }}
      />
      <div className="synchro-content" style={{ flex: 1, minWidth: 0, padding: "34px 38px", overflowY: "auto" }}>
        {previewClientId ? (
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 16px",
                borderRadius: 10,
                background: "rgba(107,143,113,0.12)",
                border: "1px solid rgba(107,143,113,0.3)",
                marginBottom: 22,
                fontSize: 12.5,
                color: TOKENS.sageText,
              }}
            >
              <span>
                Vous voyez l'<strong>Espace client</strong> de {previewClient?.nom} tel qu'il le voit (lecture seule).
              </span>
              <button
                onClick={() => {
                  setPreviewClientId(null);
                  setPickerValue("");
                }}
                style={{ ...secondaryBtn, padding: "6px 14px", fontSize: 12 }}
              >
                ← Retour à l'espace admin
              </button>
            </div>
            <div style={{ borderRadius: 16, overflow: "hidden", border: "1px solid rgba(255,255,255,0.08)" }}>
              <EspacePerso clientId={previewClientId} client={previewClient} apercu sectionInitiale={previewSection} />
            </div>
          </div>
        ) : espace === "dev" ? (
          <ConsoleDev vue={vueDev} onRosterChange={rechargerRoster} />
        ) : (
          <>
            {tab === "resultats" && <CoachResultats onOuvrir={(id) => aller("clients", id, "synthese")} />}
            {tab === "apercu" && <CoachApercu roster={roster} onAller={aller} onVoirAgenda={voirAgendaClient} />}
            {tab === "demandes" && (
              <CoachDemandes
                onCount={setNouvelles}
                onCreerDossier={(d) => {
                  setBrouillon(d);
                  aller("clients");
                }}
              />
            )}
            {tab === "tasks" && <CoachTasks coachId={coachId} />}
            {tab === "habits" && <CoachHabits coachId={coachId} />}
            {tab === "focus" && <CoachFocus coachId={coachId} />}
            {tab === "clients" && (
              <CoachClients key={ouvrir?.n || "liste"} ouvrir={ouvrir} roster={roster} setRoster={setRoster} loading={loading} brouillon={brouillon} onBrouillonTraite={() => {
                  setBrouillon(null);
                  compterDemandes();
                }} />
            )}
            {tab === "parcours" && <CoachParcours />}
            {tab === "reminders" && <CoachReminders roster={roster} />}
          </>
        )}
      </div>
    </div>
  );
}
