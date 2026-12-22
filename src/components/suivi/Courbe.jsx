import { TOKENS } from "../../styles/tokens";

// Calculs communs d'un indicateur : valeur actuelle, sens de l'écart, % du chemin vers la cible.
export function progressionIndicateur(ind) {
  const dernier = ind.mesures.length ? ind.mesures[ind.mesures.length - 1].valeur : ind.valeur_depart;
  const ecart = dernier - ind.valeur_depart;
  const bon = ind.sens === "hausse" ? ecart > 0 : ecart < 0;
  let progression = null;
  if (ind.valeur_cible !== null && ind.valeur_cible !== undefined && ind.valeur_cible !== ind.valeur_depart) {
    progression = Math.max(0, Math.min(100, Math.round(((dernier - ind.valeur_depart) / (ind.valeur_cible - ind.valeur_depart)) * 100)));
  }
  return { dernier, ecart, bon, progression };
}

// Courbe simple : départ, mesures, et la cible en pointillés.
export function Courbe({ ind }) {
  const points = [{ date: ind.created_at.slice(0, 10), valeur: ind.valeur_depart }, ...ind.mesures.map((m) => ({ date: m.date, valeur: m.valeur }))];
  const valeurs = points.map((p) => p.valeur).concat(ind.valeur_cible ?? []);
  const min = Math.min(...valeurs);
  const max = Math.max(...valeurs);
  const W = 320;
  const H = 90;
  const pad = 10;
  const y = (v) => (max === min ? H / 2 : H - pad - ((v - min) / (max - min)) * (H - pad * 2));
  const x = (i) => (points.length === 1 ? W / 2 : pad + (i / (points.length - 1)) * (W - pad * 2));
  const trace = points.map((p, i) => `${x(i)},${y(p.valeur)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={`Évolution de ${ind.nom}`} style={{ display: "block" }}>
      {ind.valeur_cible !== null && ind.valeur_cible !== undefined && (
        <>
          <line x1={0} x2={W} y1={y(ind.valeur_cible)} y2={y(ind.valeur_cible)} stroke={TOKENS.sage} strokeDasharray="4 4" />
          <text x={W - 4} y={y(ind.valeur_cible) - 4} fontSize="10" textAnchor="end" fill={TOKENS.sageText}>
            cible
          </text>
        </>
      )}
      <polyline points={trace} fill="none" stroke={TOKENS.ember} strokeWidth="2" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.valeur)} r={i === points.length - 1 ? 4.5 : 3} fill={i === 0 ? TOKENS.paper : TOKENS.ember} />
      ))}
    </svg>
  );
}

