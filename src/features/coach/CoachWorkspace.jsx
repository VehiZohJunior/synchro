import { useEffect, useMemo, useState } from "react";
import { logout } from "../../lib/auth";
import { TOKENS, inputStyle, primaryBtn, secondaryBtn, ghostIconBtn } from "../../styles/tokens";
import { NavItem } from "../../components/Shared";
import { FocusRing } from "../../components/FocusRing";
import { fetchClients, fetchTasks, fetchHabits, fetchTodaySessionCount } from "../../lib/api";
import { CoachTasks } from "./CoachTasks";
import { CoachHabits } from "./CoachHabits";
import { CoachFocus } from "./CoachFocus";
import { CoachClients } from "./CoachClients";
import { CoachReminders } from "./CoachReminders";
import { ClientDashboard } from "../client/ClientDashboard";
import { CoachParcours } from "../parcours/CoachParcours";
import { CoachDemandes } from "./CoachDemandes";
import { CoachApercu } from "./CoachApercu";
import { fetchDemandes } from "../../lib/demandesApi";

const navCabinet = [
  { key: "apercu", icon: "◫", label: "Tableau de bord" },
  { key: "demandes", icon: "✉", label: "Demandes" },
  { key: "clients", icon: "◆", label: "Dossiers clients" },
  { key: "reminders", icon: "☏", label: "Relances" },
  { key: "parcours", icon: "◈", label: "Programme Leadership" },
];
const navPerso = [
  { key: "tasks", icon: "✓", label: "Mes tâches" },
  { key: "habits", icon: "◎", label: "Mes habitudes" },
  { key: "focus", icon: "◷", label: "Focus" },
];

export function CoachWorkspace({ coachId }) {
  const [tab, setTab] = useState("apercu");
  // Ouverture directe d'un dossier (depuis le tableau de bord) ou création depuis une demande du site.
  const [ouvrir, setOuvrir] = useState(null); // { n, id, onglet }
  const [brouillon, setBrouillon] = useState(null);
  const aller = (cle, clientId, onglet) => {
    setPreviewClientId(null);
    setOuvrir(clientId ? { n: Date.now(), id: clientId, onglet } : null);
    setTab(cle);
  };
  const [nouvelles, setNouvelles] = useState(0);
  const [roster, setRoster] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewClientId, setPreviewClientId] = useState(null);
  const [pickerValue, setPickerValue] = useState("");
  const [dayStats, setDayStats] = useState({ taskScore: 0, habitScore: 0, focusScore: 0 });

  const compterDemandes = () =>
    fetchDemandes()
      .then((rows) => setNouvelles(rows.filter((d) => d.statut === "nouvelle").length))
      .catch(() => {});
  useEffect(() => {
    compterDemandes();
  }, []);

  useEffect(() => {
    fetchClients(coachId).then((rows) => {
      setRoster(rows);
      setLoading(false);
    });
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

  return (
    <div className="synchro-coach-shell" style={{ display: "flex", minHeight: 640, borderRadius: 20, overflow: "hidden" }}>
      <div className="synchro-sidebar" style={{ width: 230, flexShrink: 0, background: TOKENS.ink, padding: "26px 16px", display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "0 6px", marginBottom: 6 }}>
          <div style={{ fontSize: 11, color: TOKENS.ember, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>Espace consultant</div>
        </div>
        <button onClick={() => logout()} style={{ ...ghostIconBtn, textAlign: "left", fontSize: 11.5, marginBottom: 24, color: "rgba(246,244,239,0.62)" }}>
          ← Se déconnecter
        </button>
        <div className="synchro-nav-row" style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 14 }}>
          {navCabinet.map((n) => (
            <NavItem
              key={n.key}
              active={!previewClientId && tab === n.key}
              onClick={() => aller(n.key)}
              icon={n.icon}
              label={n.key === "demandes" && nouvelles > 0 ? `${n.label} (${nouvelles})` : n.label}
            />
          ))}
        </div>
        <div className="synchro-nav-titre" style={{ padding: "0 14px", fontSize: 10.5, color: "rgba(246,244,239,0.45)", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>
          Mon organisation
        </div>
        <div className="synchro-nav-row" style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 20 }}>
          {navPerso.map((n) => (
            <NavItem key={n.key} active={!previewClientId && tab === n.key} onClick={() => aller(n.key)} icon={n.icon} label={n.label} />
          ))}
        </div>

        <div style={{ padding: "14px 12px", borderRadius: 12, background: "rgba(107,143,113,0.08)", border: "1px solid rgba(107,143,113,0.25)", marginBottom: 20 }}>
          <div style={{ fontSize: 11, color: TOKENS.sageText, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
            Prévisualiser un client
          </div>
          <select
            value={pickerValue}
            onChange={(e) => setPickerValue(e.target.value)}
            style={{ ...inputStyle, width: "100%", fontSize: 12.5, padding: "8px 10px", marginBottom: 8 }}
          >
            <option value="">Choisir un client…</option>
            {roster.map((c) => (
              <option key={c.id} value={c.id}>
                {c.profil === "entreprise" && c.entreprise ? `${c.entreprise} (${c.nom})` : c.nom}
              </option>
            ))}
          </select>
          <button
            disabled={!pickerValue}
            onClick={() => setPreviewClientId(pickerValue)}
            style={{ ...primaryBtn(TOKENS.sage), width: "100%", padding: "8px 0", fontSize: 12.5, opacity: pickerValue ? 1 : 0.4 }}
          >
            Voir son espace
          </button>
        </div>
        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", alignItems: "center", gap: 12, padding: "18px 10px", borderRadius: 14, background: "rgba(255,255,255,0.04)" }}>
          <FocusRing size={70} stroke={7} progress={dayProgress} color={TOKENS.ember} label={`${Math.round(dayProgress * 100)}%`} />
          <div style={{ fontSize: 11.5, color: "rgba(246,244,239,0.62)", textAlign: "center", lineHeight: 1.4 }}>
            Anneau du jour
            <br />
            privé — non visible des clients
          </div>
        </div>
      </div>
      <div className="synchro-content" style={{ flex: 1, background: TOKENS.ink, padding: "34px 38px", overflowY: "auto" }}>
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
                Vous consultez l'espace de <strong>{previewClient?.nom}</strong> en tant que consultant.
              </span>
              <button
                onClick={() => {
                  setPreviewClientId(null);
                  setPickerValue("");
                }}
                style={{ ...secondaryBtn, padding: "6px 14px", fontSize: 12 }}
              >
                ← Retour à la console
              </button>
            </div>
            <ClientDashboard clientId={previewClientId} client={previewClient} previewBanner />
          </div>
        ) : (
          <>
            {tab === "apercu" && <CoachApercu roster={roster} onAller={aller} />}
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
