// ESPACE ADMIN — Résultats clients : chaque client, ses chiffres d'évolution, en un coup d'œil.
import { useEffect, useState } from "react";
import { TOKENS, inputStyle } from "../../styles/tokens";
import { SectionHeader, EmptyState } from "../../components/Shared";
import { fetchResultatsClients } from "../../lib/tourApi";
import { Carte, Libelle, Erreur, MUTED, ProfilPuce, Puce, fmtNombre } from "../../components/suivi/ui";

const virgule = (n) => String(n).replace(".", ",");

function Jauge({ valeur, couleur = TOKENS.sage }) {
  return (
    <div style={{ height: 6, borderRadius: 999, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
      <div style={{ width: `${Math.max(0, Math.min(100, valeur))}%`, height: "100%", background: couleur }} />
    </div>
  );
}

function Chiffre({ titre, valeur, detail, couleur = TOKENS.paper }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: MUTED, textTransform: "uppercase", letterSpacing: 0.5 }}>{titre}</div>
      <div style={{ fontFamily: "'Fraunces', serif", fontSize: 20, color: couleur, marginTop: 2 }}>{valeur}</div>
      {detail && <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>{detail}</div>}
    </div>
  );
}

export function CoachResultats({ onOuvrir }) {
  const [lignes, setLignes] = useState(null);
  const [erreur, setErreur] = useState("");
  const [filtre, setFiltre] = useState("tous");

  useEffect(() => {
    fetchResultatsClients()
      .then(setLignes)
      .catch((e) => setErreur(e.message));
  }, []);

  if (erreur) return <Erreur texte={erreur} />;
  if (!lignes) return <div style={{ color: MUTED }}>Chargement des résultats…</div>;

  const visibles = lignes.filter((l) => (filtre === "tous" ? true : filtre === "veille" ? l.en_veille : l.profil === filtre));

  // Totaux du cabinet
  const actifs = lignes.filter((l) => !l.en_veille);
  const totalActions = actifs.reduce((s, l) => s + l.actions.total, 0);
  const faites = actifs.reduce((s, l) => s + l.actions.faites, 0);
  const retards = actifs.reduce((s, l) => s + l.actions.en_retard, 0);
  const seances = actifs.reduce((s, l) => s + l.seances_faites, 0);
  const progres = actifs.filter((l) => l.diagnostic && l.diagnostic.points > 1 && l.diagnostic.moyenne_actuelle > l.diagnostic.moyenne_depart).length;
  const avecDiag = actifs.filter((l) => l.diagnostic && l.diagnostic.points > 1).length;

  return (
    <div>
      <SectionHeader eyebrow="Espace admin" title="Résultats clients" subtitle="Les chiffres d'évolution de chaque client : plan d'action, séances, diagnostic et repères chiffrés." accent={TOKENS.ember} />

      <div className="synchro-grid-4" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 14, marginBottom: 24 }}>
        <Carte>
          <Chiffre titre="Clients suivis" valeur={actifs.length} detail={lignes.length > actifs.length ? `+ ${lignes.length - actifs.length} en veille` : null} />
        </Carte>
        <Carte>
          <Chiffre titre="Actions réalisées" valeur={totalActions ? `${Math.round((faites / totalActions) * 100)} %` : "—"} detail={totalActions ? `${faites} sur ${totalActions}` : "Aucune action"} />
        </Carte>
        <Carte accent={retards ? "rgba(180,101,74,0.45)" : undefined}>
          <Chiffre titre="Actions en retard" valeur={retards} couleur={retards ? TOKENS.clayText : TOKENS.paper} />
        </Carte>
        <Carte>
          <Chiffre titre="Séances tenues" valeur={seances} detail={avecDiag ? `${progres} client${progres > 1 ? "s" : ""} en progrès sur ${avecDiag}` : null} />
        </Carte>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {[
          ["tous", "Tous"],
          ["entreprise", "Entreprises"],
          ["solo", "Entrepreneurs solo"],
          ["veille", "En veille"],
        ].map(([k, l]) => (
          <button
            key={k}
            onClick={() => setFiltre(k)}
            aria-pressed={filtre === k}
            style={{ ...inputStyle, flex: "none", cursor: "pointer", fontSize: 12.5, padding: "7px 14px", borderColor: filtre === k ? TOKENS.ember : "rgba(255,255,255,0.12)", color: filtre === k ? TOKENS.paper : MUTED }}
          >
            {l}
          </button>
        ))}
      </div>

      {visibles.length === 0 && <EmptyState text={lignes.length ? "Aucun client dans ce filtre." : "Aucun client pour le moment."} />}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {visibles.map((l) => {
          const pctActions = l.actions.total ? Math.round((l.actions.faites / l.actions.total) * 100) : null;
          const delta = l.diagnostic && l.diagnostic.points > 1 && l.diagnostic.moyenne_depart !== null && l.diagnostic.moyenne_actuelle !== null ? Math.round((l.diagnostic.moyenne_actuelle - l.diagnostic.moyenne_depart) * 10) / 10 : null;
          return (
            <Carte key={l.client_id} style={{ opacity: l.en_veille ? 0.6 : 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16, color: TOKENS.paper }}>{l.profil === "entreprise" && l.entreprise ? l.entreprise : l.nom}</div>
                  <div style={{ marginTop: 6 }}>
                    <ProfilPuce profil={l.profil} />
                    {l.profil === "entreprise" && <Puce color={MUTED}>{l.nom}</Puce>}
                    {l.en_veille && <Puce color={TOKENS.clayText} fond="rgba(180,101,74,0.15)">En veille</Puce>}
                  </div>
                </div>
                <button onClick={() => onOuvrir(l.client_id)} style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 999, color: TOKENS.paper, padding: "7px 14px", fontSize: 12.5, cursor: "pointer" }}>
                  Ouvrir le dossier →
                </button>
              </div>
              <div className="synchro-grid-3" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 18 }}>
                <div>
                  <Libelle>Plan d'action</Libelle>
                  {pctActions === null ? (
                    <div style={{ fontSize: 13, color: MUTED }}>Pas encore d'actions</div>
                  ) : (
                    <>
                      <div style={{ fontSize: 13.5, color: TOKENS.paper, marginBottom: 6 }}>
                        {l.actions.faites}/{l.actions.total} faites · {pctActions} %
                      </div>
                      <Jauge valeur={pctActions} />
                      {l.actions.en_retard > 0 && <div style={{ fontSize: 12, color: TOKENS.clayText, marginTop: 6 }}>{l.actions.en_retard} en retard</div>}
                    </>
                  )}
                  <div style={{ fontSize: 12, color: MUTED, marginTop: 8 }}>
                    {l.seances_faites} séance{l.seances_faites > 1 ? "s" : ""} tenue{l.seances_faites > 1 ? "s" : ""}
                  </div>
                </div>
                <div>
                  <Libelle>Diagnostic (moyenne /5)</Libelle>
                  {!l.diagnostic ? (
                    <div style={{ fontSize: 13, color: MUTED }}>Pas encore de diagnostic</div>
                  ) : (
                    <div style={{ fontSize: 13.5, color: TOKENS.paper }}>
                      {l.diagnostic.points > 1 ? (
                        <>
                          {virgule(l.diagnostic.moyenne_depart ?? "—")} → <strong>{virgule(l.diagnostic.moyenne_actuelle ?? "—")}</strong>
                          {delta !== null && <span style={{ color: delta > 0 ? TOKENS.sageText : delta < 0 ? TOKENS.clayText : MUTED }}> ({delta > 0 ? "+" : ""}{virgule(delta)})</span>}
                        </>
                      ) : (
                        <>Point de départ : {virgule(l.diagnostic.moyenne_depart ?? "—")}</>
                      )}
                      <div style={{ fontSize: 12, color: MUTED, marginTop: 4 }}>
                        {l.diagnostic.points} point{l.diagnostic.points > 1 ? "s" : ""} réalisé{l.diagnostic.points > 1 ? "s" : ""}
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <Libelle>Repères chiffrés</Libelle>
                  {l.indicateurs.length === 0 && <div style={{ fontSize: 13, color: MUTED }}>Aucun repère suivi</div>}
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {l.indicateurs.map((i) => (
                      <div key={i.id}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5 }}>
                          <span style={{ color: TOKENS.paper }}>{i.nom}</span>
                          <span style={{ fontFamily: "'JetBrains Mono', monospace", color: MUTED }}>{fmtNombre(i.valeur_actuelle, i.unite)}</span>
                        </div>
                        {i.progression !== null && (
                          <div style={{ marginTop: 4 }}>
                            <Jauge valeur={i.progression} couleur={TOKENS.ember} />
                            <div style={{ fontSize: 11, color: MUTED, marginTop: 2 }}>{i.progression} % vers la cible</div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Carte>
          );
        })}
      </div>
    </div>
  );
}
