// Onglet « Points de la semaine » du dossier client (TOUR DE CONTRÔLE) :
// les points envoyés par le client, du plus récent au plus ancien, avec une courte réponse possible.
import { EmptyState } from "../../../components/Shared";
import { Carte, MUTED } from "../../../components/suivi/ui";
import { TOKENS } from "../../../styles/tokens";
import { ResumePoint } from "../../client/PointSemaine";
import { repondrePoint } from "../../../lib/dossiersApi";
import { libelleSemaine } from "../../../../shared/points.js";

export function DossierPoints({ client, points, setPoints, semaine }) {
  const recu = semaine && points.some((p) => p.semaine === semaine.lundi);
  const repondre = async (point, texte) => {
    const r = await repondrePoint(client.id, point.semaine, texte);
    setPoints((prev) => prev.map((p) => (p.semaine === r.semaine ? r : p)));
  };

  return (
    <div>
      {semaine && (
        <Carte style={{ marginBottom: 16 }} accent={recu ? "rgba(107,143,113,0.4)" : undefined}>
          <div style={{ fontSize: 13.5, color: recu ? TOKENS.sageText : MUTED, fontWeight: 600 }}>
            {libelleSemaine(semaine.lundi)} :{" "}
            {recu ? "point reçu ✓" : semaine.ouvert ? "pas encore reçu (le client a jusqu'à dimanche soir)" : "le point s'ouvre vendredi pour le client"}
          </div>
        </Carte>
      )}
      {points.length === 0 ? (
        <EmptyState text="Aucun point de la semaine reçu pour l'instant. Le client le fait chaque semaine, du vendredi au dimanche soir, depuis son espace." />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {points.map((p) => (
            <ResumePoint key={p.semaine} point={p} cote="coach" onRepondre={repondre} />
          ))}
        </div>
      )}
    </div>
  );
}
