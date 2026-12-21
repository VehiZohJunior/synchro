import { useState } from "react";
import { TOKENS, primaryBtn } from "../../styles/tokens";
import { SectionHeader, EmptyState } from "../../components/Shared";
import { BarsChart, RadarChart, GridChart, Card, FicheBody, bandFor, positionFromScore, profilGrille } from "./ui";

export function indexFiches(familles) {
  const map = {};
  for (const f of familles || []) for (const x of f.fiches) map[x.id] = x;
  return map;
}

function StyleDetails({ meta, scores, fiches }) {
  const dims = [...meta.dimensions].sort((a, b) => (scores[b.cle] || 0) - (scores[a.cle] || 0));
  return (
    <Card>
      {dims.map((d) => {
        const v = scores[d.cle] || 0;
        const band = bandFor(v, meta.seuils?.bandes);
        return (
          <div key={d.cle} style={{ padding: "14px 0", borderTop: "1px solid rgba(255,255,255,0.07)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <h3 style={{ margin: 0, fontFamily: "'Fraunces', serif", color: TOKENS.paper, fontSize: 18 }}>{d.nom}</h3>
              <span style={{ fontSize: 12.5, color: band.textColor, fontWeight: 700 }}>
                {v} sur {meta.seuils?.max || 15} · {band.libelle}
              </span>
            </div>
            <FicheBody fiche={fiches[d.fiche_id]} />
          </div>
        );
      })}
    </Card>
  );
}

function Legend({ bandes }) {
  return (
    <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 12.5, color: "rgba(246,244,239,0.7)", marginBottom: 6 }}>
      {[...bandes]
        .sort((a, b) => b.min - a.min)
        .map((b) => (
          <span key={b.cle} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <i style={{ width: 12, height: 12, borderRadius: 3, background: bandFor(b.min, bandes).color, display: "inline-block" }} />
            {b.libelle} (dès {b.min})
          </span>
        ))}
    </div>
  );
}

function OneResult({ meta, resultat, fiches }) {
  const { scores, dominants } = resultat;
  const dims = [...meta.dimensions].sort((a, b) => a.ordre - b.ordre);

  if (meta.type === "quiz") {
    const messages = [...(meta.seuils?.messages || [])].sort((a, b) => b.min - a.min);
    return (
      <Card>
        <h2 style={{ margin: "0 0 8px", fontFamily: "'Fraunces', serif", color: TOKENS.paper }}>
          {scores.bonnes} bonne{scores.bonnes > 1 ? "s" : ""} réponse{scores.bonnes > 1 ? "s" : ""} sur {scores.total}
        </h2>
        <p style={{ color: "rgba(246,244,239,0.8)", lineHeight: 1.6, margin: 0 }}>{messages.find((m) => scores.bonnes >= m.min)?.texte}</p>
      </Card>
    );
  }

  if (meta.rendu === "deux_axes") {
    const conv = meta.seuils?.conversion_position || [];
    const tache = positionFromScore(scores.tache, conv);
    const personnes = positionFromScore(scores.personnes, conv);
    const profil = profilGrille(tache, personnes, meta.seuils?.profils);
    return (
      <>
        <Card style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ flex: "1 1 260px" }}>
            <GridChart tache={tache} personnes={personnes} />
          </div>
          <div style={{ flex: "1 1 240px", color: "rgba(246,244,239,0.85)", lineHeight: 1.6 }}>
            <div style={{ fontSize: 13 }}>
              Position sur la grille : <b style={{ color: TOKENS.paper }}>tâche {tache}</b>, <b style={{ color: TOKENS.paper }}>personnes {personnes}</b>
            </div>
            {profil && (
              <div style={{ marginTop: 8 }}>
                Profil correspondant : <b style={{ color: TOKENS.ember }}>{fiches[profil.fiche_id]?.nom}</b>
              </div>
            )}
          </div>
        </Card>
        {profil && (
          <Card style={{ marginTop: 14 }}>
            <FicheBody fiche={fiches[profil.fiche_id]} />
          </Card>
        )}
      </>
    );
  }

  if (meta.rendu === "radar") {
    const sorted = [...dims].sort((a, b) => (scores[a.cle] || 0) - (scores[b.cle] || 0));
    const plusBasse = sorted[0];
    return (
      <>
        <Card style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ flex: "1 1 280px", display: "flex", justifyContent: "center" }}>
            <RadarChart dimensions={dims} scores={scores} max={meta.seuils?.max || 15} />
          </div>
          <div style={{ flex: "1 1 240px" }}>
            <Legend bandes={meta.seuils?.bandes || []} />
            {dims.map((d) => {
              const band = bandFor(scores[d.cle] || 0, meta.seuils?.bandes);
              return (
                <div key={d.cle} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "7px 0", borderTop: "1px solid rgba(255,255,255,0.07)", fontSize: 13.5 }}>
                  <span style={{ color: TOKENS.paper }}>{d.nom}</span>
                  <span style={{ color: band.textColor, fontWeight: 700, whiteSpace: "nowrap" }}>
                    {scores[d.cle]} · {band.libelle}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
        {plusBasse && (
          <p style={{ color: "rgba(246,244,239,0.7)", fontSize: 13.5, marginTop: 12, lineHeight: 1.55 }}>
            Votre pratique la plus basse est « <b style={{ color: TOKENS.paper }}>{plusBasse.nom}</b> ». Elle peut devenir un engagement de votre plan d'action à 90 jours.
          </p>
        )}
      </>
    );
  }

  // barres (les 9 styles)
  const domNames = dominants.map((c) => dims.find((d) => d.cle === c)?.nom).filter(Boolean);
  return (
    <>
      <p style={{ color: "rgba(246,244,239,0.7)", lineHeight: 1.6, marginTop: 0 }}>
        {domNames.length ? (
          <>
            Style{domNames.length > 1 ? "s" : ""} dominant{domNames.length > 1 ? "s" : ""} : <b style={{ color: TOKENS.paper }}>{domNames.join(", ")}</b>.
          </>
        ) : (
          "Aucun style ne dépasse le seuil : votre profil est équilibré, sans style dominant marqué."
        )}{" "}
        Aucun profil n'est meilleur qu'un autre : l'objectif est d'élargir votre répertoire.
      </p>
      <Card style={{ marginBottom: 14 }}>
        <Legend bandes={meta.seuils?.bandes || []} />
        <BarsChart dimensions={dims} scores={scores} seuils={meta.seuils} />
      </Card>
      <StyleDetails meta={meta} scores={scores} fiches={fiches} />
    </>
  );
}

export function Results({ etat, fiches, initialQid, onStart, readOnly }) {
  const meta = etat.questionnaires;
  const ids = Object.keys(etat.resultats).filter((id) => meta[id]);
  const [sel, setSel] = useState(initialQid && etat.resultats[initialQid] ? initialQid : ids[0]);

  if (!ids.length) {
    return (
      <div>
        <SectionHeader eyebrow="Mes résultats" title="Votre profil vous attend" subtitle="Répondez au questionnaire « Découvrez votre style de leadership » du niveau 1 : votre profil s'affichera ici dès la dernière réponse." accent={TOKENS.sage} />
        {!readOnly && (
          <button onClick={onStart} style={primaryBtn(TOKENS.sage)}>
            Commencer le questionnaire
          </button>
        )}
        {readOnly && <EmptyState text="Ce client n'a pas encore terminé de questionnaire." />}
      </div>
    );
  }

  const current = sel && ids.includes(sel) ? sel : ids[0];
  return (
    <div>
      <SectionHeader eyebrow="Mes résultats" title={meta[current].titre} accent={TOKENS.sage} />
      {ids.length > 1 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
          {ids.map((id) => (
            <button
              key={id}
              onClick={() => setSel(id)}
              aria-pressed={id === current}
              style={{
                padding: "8px 14px",
                borderRadius: 20,
                border: `1px solid ${id === current ? TOKENS.sage : "rgba(255,255,255,0.15)"}`,
                background: id === current ? "rgba(107,143,113,0.2)" : "transparent",
                color: TOKENS.paper,
                cursor: "pointer",
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              {meta[id].titre}
            </button>
          ))}
        </div>
      )}
      <OneResult meta={meta[current]} resultat={etat.resultats[current]} fiches={fiches} />
    </div>
  );
}
