import { useEffect, useState } from "react";
import { TOKENS, secondaryBtn } from "../../styles/tokens";
import { SectionHeader, EmptyState } from "../../components/Shared";
import { fetchApercu, fetchPointsSemaine, fetchMessagesCoach } from "../../lib/dossiersApi";
import { waLink } from "../../lib/reminders";
import { libelleSemaine } from "../../../shared/points.js";
import { libelleEcheance, aujourdhuiIso } from "../../../shared/planning.js";
import { Carte, Libelle, Erreur, MUTED, fmtSeance, fmtJour } from "../../components/suivi/ui";

// Tableau de bord du cabinet : ce qui demande une action aujourd'hui.
export function CoachApercu({ roster, onAller, onVoirAgenda }) {
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState("");
  const [points, setPoints] = useState(null);
  const [messages, setMessages] = useState(null);

  useEffect(() => {
    fetchApercu()
      .then(setData)
      .catch((e) => setErreur(e.message));
    fetchPointsSemaine()
      .then(setPoints)
      .catch(() => setPoints(null));
    fetchMessagesCoach()
      .then(setMessages)
      .catch(() => setMessages(null));
  }, []);

  const actifs = roster.filter((c) => c.validation !== "en_attente");
  const enAttente = roster.filter((c) => c.validation === "en_attente").length;
  const entreprises = actifs.filter((c) => c.profil === "entreprise").length;
  const solos = actifs.filter((c) => c.profil === "solo").length;
  const aRelancer = actifs.filter((c) => c.statut === "attention").length;
  const nomDe = (row) => {
    const c = roster.find((x) => x.id === row.client_id);
    return c?.profil === "entreprise" && c.entreprise ? `${c.entreprise} · ${c.nom}` : row.client_nom;
  };

  const Chiffre = ({ valeur, label, onClick, alerte }) => (
    <button
      onClick={onClick}
      style={{ textAlign: "left", padding: "16px 18px", borderRadius: 14, background: TOKENS.cardDark, border: alerte ? "1px solid rgba(226,113,29,0.45)" : "1px solid rgba(255,255,255,0.06)", cursor: "pointer", fontFamily: "'Inter', sans-serif" }}
    >
      <div style={{ fontFamily: "'Fraunces', serif", fontSize: 30, fontWeight: 600, color: alerte ? TOKENS.ember : TOKENS.paper, lineHeight: 1 }}>{valeur}</div>
      <div style={{ fontSize: 12.5, color: MUTED, marginTop: 8 }}>{label}</div>
    </button>
  );

  return (
    <div>
      <SectionHeader eyebrow="Cabinet" title="Tableau de bord" subtitle="Ce qui demande votre attention aujourd'hui." />
      <Erreur texte={erreur} />
      {enAttente > 0 && (
        <button
          onClick={() => onAller("clients")}
          style={{ width: "100%", textAlign: "left", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "14px 18px", borderRadius: 14, background: "rgba(226,113,29,0.12)", border: "1px solid rgba(226,113,29,0.45)", cursor: "pointer", marginBottom: 20, fontFamily: "'Inter', sans-serif" }}
        >
          <span style={{ fontSize: 14, fontWeight: 700, color: TOKENS.ember }}>
            {enAttente} {enAttente > 1 ? "nouveaux clients se sont inscrits" : "nouveau client s'est inscrit"} — à accepter
          </span>
          <span style={{ fontSize: 13, color: TOKENS.ember }}>Voir →</span>
        </button>
      )}
      <div className="synchro-grid-4" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 12, marginBottom: 26 }}>
        <Chiffre valeur={data?.demandes_nouvelles ?? "…"} label="nouvelle(s) demande(s) du site" alerte={data?.demandes_nouvelles > 0} onClick={() => onAller("demandes")} />
        <Chiffre valeur={entreprises} label={`entreprise${entreprises > 1 ? "s" : ""} accompagnée${entreprises > 1 ? "s" : ""}`} onClick={() => onAller("clients")} />
        <Chiffre valeur={solos} label={`entrepreneur${solos > 1 ? "s" : ""} solo`} onClick={() => onAller("clients")} />
        <Chiffre valeur={aRelancer} label="client(s) à relancer" alerte={aRelancer > 0} onClick={() => onAller("reminders")} />
      </div>

      {messages && messages.length > 0 && <Messages conversations={messages} onAller={onAller} />}
      {points && <PointsSemaine points={points} onAller={onAller} />}
      {data?.agenda && data.agenda.length > 0 && <AgendaClients agenda={data.agenda} nomDe={nomDe} onVoirAgenda={onVoirAgenda} />}

      {!data ? (
        !erreur && <div style={{ color: MUTED, fontSize: 13.5 }}>Chargement…</div>
      ) : (
        <div className="synchro-grid-2" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "start" }}>
          <div>
            {data.seances_a_cloturer.length > 0 && (
              <div style={{ marginBottom: 22 }}>
                <Libelle color={TOKENS.ember}>Séances passées à clôturer · {data.seances_a_cloturer.length}</Libelle>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {data.seances_a_cloturer.map((s) => (
                    <Carte key={s.id} style={{ padding: 13 }} accent="rgba(226,113,29,0.35)">
                      <div style={{ fontWeight: 700, fontSize: 13.5, color: TOKENS.paper }}>{nomDe(s)}</div>
                      <div style={{ fontSize: 12.5, color: MUTED, marginTop: 3 }}>{fmtSeance(s.debut)}</div>
                      <button onClick={() => onAller("clients", s.client_id, "seances")} style={{ ...secondaryBtn, fontSize: 12, padding: "6px 12px", marginTop: 8 }}>
                        Rédiger le compte rendu
                      </button>
                    </Carte>
                  ))}
                </div>
              </div>
            )}
            <Libelle>Séances à venir · {data.seances_a_venir.length}</Libelle>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {data.seances_a_venir.length === 0 && <EmptyState text="Aucune séance programmée." />}
              {data.seances_a_venir.map((s) => (
                <Carte key={s.id} style={{ padding: 13, cursor: "pointer" }}>
                  <button onClick={() => onAller("clients", s.client_id, "seances")} style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }}>
                    <div style={{ fontSize: 12.5, color: TOKENS.ember, fontWeight: 700 }}>{fmtSeance(s.debut)}</div>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: TOKENS.paper, marginTop: 3 }}>{nomDe(s)}</div>
                    {s.objet && <div style={{ fontSize: 12.5, color: MUTED, marginTop: 2 }}>{s.objet}</div>}
                  </button>
                </Carte>
              ))}
            </div>
          </div>
          <div>
            <Libelle color={data.actions_en_retard.length ? TOKENS.clayText : MUTED}>Actions en retard · {data.actions_en_retard.length}</Libelle>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {data.actions_en_retard.length === 0 && <EmptyState text="Aucune action en retard." />}
              {data.actions_en_retard.map((a) => (
                <Carte key={a.id} style={{ padding: 13 }}>
                  <button onClick={() => onAller("clients", a.client_id, "plan")} style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5, color: TOKENS.paper }}>{a.titre}</div>
                    <div style={{ fontSize: 12.5, color: MUTED, marginTop: 3 }}>
                      {nomDe(a)} · <span style={{ color: TOKENS.clayText }}>prévue le {fmtJour(a.echeance)}</span>
                    </div>
                  </button>
                </Carte>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const COULEUR_METEO = { bonne: TOKENS.sageText, moyenne: TOKENS.ember, difficile: TOKENS.clayText };
const MOT_METEO = { bonne: "semaine bonne", moyenne: "semaine moyenne", difficile: "semaine difficile" };

// Encadré « Points de la semaine » : qui a envoyé son point, relance WhatsApp prête pour les autres.
function PointsSemaine({ points, onAller }) {
  const { semaine, clients } = points;
  const recus = clients.filter((c) => c.envoye);
  const manquants = clients.filter((c) => !c.envoye);
  const nom = (c) => (c.profil === "entreprise" && c.entreprise ? `${c.entreprise} · ${c.nom}` : c.nom);
  const relance = (c) =>
    `Bonjour ${(c.nom || "").split(" ")[0]}, petit rappel : votre point de la semaine SYNCHRO est ouvert jusqu'à dimanche soir. 2 minutes dans votre espace : ${window.location.origin}/espace`;

  return (
    <div style={{ marginBottom: 26 }}>
      <Libelle color={semaine.ouvert && manquants.length ? TOKENS.ember : MUTED}>
        Points de la semaine · {libelleSemaine(semaine.lundi)} · {recus.length} sur {clients.length} reçu{recus.length > 1 ? "s" : ""}
      </Libelle>
      {clients.length === 0 ? (
        <EmptyState text="Aucun client actif pour l'instant. Chaque client fera son point du vendredi au dimanche soir." />
      ) : (
        <Carte style={{ padding: 0 }}>
          {!semaine.ouvert && <div style={{ fontSize: 12.5, color: MUTED, padding: "10px 14px 0" }}>Les clients pourront envoyer leur point à partir de vendredi.</div>}
          {clients.map((c, i) => (
            <div key={c.client_id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderTop: i ? "1px solid rgba(255,255,255,0.06)" : "none", flexWrap: "wrap" }}>
              <button onClick={() => onAller("clients", c.client_id, "points")} style={{ all: "unset", cursor: "pointer", flex: "1 1 200px", minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5, color: TOKENS.paper }}>{nom(c)}</div>
                <div style={{ fontSize: 12.5, marginTop: 2, color: c.envoye ? COULEUR_METEO[c.meteo] || TOKENS.sageText : MUTED }}>
                  {c.envoye ? `Reçu ✓ · ${MOT_METEO[c.meteo] || ""}${c.question && !c.reponse ? " · a une question" : ""}` : semaine.ouvert ? "Pas encore reçu" : "Pas encore ouvert"}
                </div>
              </button>
              {!c.envoye && semaine.ouvert && c.telephone && (
                <a href={waLink(c.telephone, relance(c))} target="_blank" rel="noopener noreferrer" style={{ ...secondaryBtn, padding: "6px 12px", fontSize: 12, textDecoration: "none" }}>
                  Relancer sur WhatsApp
                </a>
              )}
            </div>
          ))}
        </Carte>
      )}
    </div>
  );
}

// Encadré « Agenda des clients » : les activités à faire dont le rappel est ouvert (retards d'abord).
// Un clic ouvre l'espace du client directement sur Mon agenda (où le consultant peut aussi en ajouter).
function AgendaClients({ agenda, nomDe, onVoirAgenda }) {
  const today = aujourdhuiIso();
  const enRetard = agenda.filter((a) => a.date < today).length;
  return (
    <div style={{ marginBottom: 26 }}>
      <Libelle color={enRetard ? TOKENS.clayText : TOKENS.ember}>
        Agenda des clients · {enRetard ? `${enRetard} en retard` : `${agenda.length} à rappeler`}
      </Libelle>
      <Carte style={{ padding: 0 }}>
        {agenda.slice(0, 12).map((a, i) => {
          const retard = a.date < today;
          return (
            <button
              key={a.id}
              onClick={() => onVoirAgenda?.(a.client_id)}
              style={{ all: "unset", cursor: "pointer", display: "flex", gap: 10, alignItems: "center", padding: "10px 14px", borderTop: i ? "1px solid rgba(255,255,255,0.06)" : "none", width: "100%", boxSizing: "border-box" }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5, color: TOKENS.paper }}>{a.titre}</div>
                <div style={{ fontSize: 12.5, color: MUTED, marginTop: 2 }}>
                  {nomDe(a)} · <span style={{ color: retard ? TOKENS.clayText : TOKENS.ember }}>{libelleEcheance(a)}</span>
                  {a.heure ? ` · ${a.heure}` : ""}
                  {a.auteur === "coach" ? " · ajoutée par vous" : ""}
                </div>
              </div>
              <span style={{ fontSize: 12.5, color: MUTED }}>→</span>
            </button>
          );
        })}
      </Carte>
    </div>
  );
}

// Encadré « Messages » : les conversations, les non lus d'abord ; un clic ouvre l'onglet Messages du dossier.
function Messages({ conversations, onAller }) {
  const total = conversations.reduce((s, c) => s + c.non_lus, 0);
  const liste = [...conversations].sort((a, b) => (b.non_lus > 0) - (a.non_lus > 0)).slice(0, 6);
  const nom = (c) => (c.profil === "entreprise" && c.entreprise ? `${c.entreprise} · ${c.nom}` : c.nom);
  return (
    <div style={{ marginBottom: 26 }}>
      <Libelle color={total ? TOKENS.ember : MUTED}>Messages · {total ? `${total} non lu${total > 1 ? "s" : ""}` : "tout est lu"}</Libelle>
      <Carte style={{ padding: 0 }}>
        {liste.map((c, i) => (
          <button
            key={c.client_id}
            onClick={() => onAller("clients", c.client_id, "messages")}
            style={{ all: "unset", cursor: "pointer", display: "flex", gap: 10, alignItems: "center", padding: "10px 14px", borderTop: i ? "1px solid rgba(255,255,255,0.06)" : "none", width: "100%", boxSizing: "border-box" }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 13.5, color: TOKENS.paper }}>{nom(c)}</div>
              <div style={{ fontSize: 12.5, color: MUTED, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {c.dernier_auteur === "coach" ? "Vous : " : ""}« {c.dernier_texte} »{c.dernier_le ? ` · ${fmtJour(c.dernier_le)}` : ""}
              </div>
            </div>
            {c.non_lus > 0 && (
              <span style={{ minWidth: 22, height: 22, borderRadius: 11, background: TOKENS.ember, color: TOKENS.ink, fontSize: 12, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 6px" }}>{c.non_lus}</span>
            )}
          </button>
        ))}
      </Carte>
    </div>
  );
}
