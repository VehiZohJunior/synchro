import { useEffect, useState } from "react";
import { TOKENS, secondaryBtn } from "../../styles/tokens";
import { SectionHeader, EmptyState } from "../../components/Shared";
import { fetchApercu } from "../../lib/dossiersApi";
import { Carte, Libelle, Erreur, MUTED, fmtSeance, fmtJour } from "../../components/suivi/ui";

// Tableau de bord du cabinet : ce qui demande une action aujourd'hui.
export function CoachApercu({ roster, onAller }) {
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    fetchApercu()
      .then(setData)
      .catch((e) => setErreur(e.message));
  }, []);

  const entreprises = roster.filter((c) => c.profil === "entreprise").length;
  const solos = roster.filter((c) => c.profil === "solo").length;
  const aRelancer = roster.filter((c) => c.statut === "attention").length;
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
      <div className="synchro-grid-4" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 12, marginBottom: 26 }}>
        <Chiffre valeur={data?.demandes_nouvelles ?? "…"} label="nouvelle(s) demande(s) du site" alerte={data?.demandes_nouvelles > 0} onClick={() => onAller("demandes")} />
        <Chiffre valeur={entreprises} label={`entreprise${entreprises > 1 ? "s" : ""} accompagnée${entreprises > 1 ? "s" : ""}`} onClick={() => onAller("clients")} />
        <Chiffre valeur={solos} label={`entrepreneur${solos > 1 ? "s" : ""} solo`} onClick={() => onAller("clients")} />
        <Chiffre valeur={aRelancer} label="client(s) à relancer" alerte={aRelancer > 0} onClick={() => onAller("reminders")} />
      </div>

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
