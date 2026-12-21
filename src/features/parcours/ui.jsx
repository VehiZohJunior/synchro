import { TOKENS } from "../../styles/tokens";

/* ---------- Petites fonctions utilitaires ---------- */

// Ordre mélangé mais stable (même ordre si le client reprend plus tard).
export function seededOrder(n, seed) {
  const arr = [...Array(n).keys()];
  let h = 0;
  for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  for (let i = n - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0;
    const j = h % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  } catch {
    return "";
  }
}

export const BAND_COLORS = [TOKENS.sage, TOKENS.ember, "rgba(246,244,239,0.28)"];
// Mêmes bandes, en version lisible pour du texte.
const BAND_TEXT = [TOKENS.sageText, TOKENS.ember, "rgba(246,244,239,0.62)"];

// Bande (dominant / réserve / à développer…) correspondant à un score.
export function bandFor(value, bandes = []) {
  const sorted = [...bandes].sort((a, b) => b.min - a.min);
  const idx = sorted.findIndex((b) => value >= b.min);
  const i = idx === -1 ? sorted.length - 1 : idx;
  const k = Math.min(i, BAND_COLORS.length - 1);
  return { ...sorted[i], color: BAND_COLORS[k], textColor: BAND_TEXT[k] };
}

export function positionFromScore(score, conversion = []) {
  return conversion.find((c) => score >= c.min && score <= c.max)?.position ?? null;
}

export function profilGrille(tache, personnes, profils = []) {
  const inRange = (v, [a, b]) => v >= a && v <= b;
  return profils.find((p) => inRange(tache, p.tache) && inRange(personnes, p.personnes)) || null;
}

export const STATUT_LABELS = {
  en_attente: ["En attente de validation", TOKENS.ember],
  validee: ["Niveau validé", TOKENS.sageText],
  a_reprendre: ["À reprendre", TOKENS.clayText],
};

/* ---------- Éléments d'interface ---------- */

export function StatusPill({ statut }) {
  const [label, color] = STATUT_LABELS[statut] || ["En cours", "rgba(246,244,239,0.62)"];
  return (
    <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: 20, fontSize: 11.5, fontWeight: 700, color, border: `1px solid ${color}`, whiteSpace: "nowrap" }}>
      {label}
    </span>
  );
}

export function Kind({ children }) {
  return <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: TOKENS.sageText }}>{children}</div>;
}

export function Card({ children, style }) {
  return <div style={{ padding: 18, borderRadius: 14, background: TOKENS.cardDark, border: "1px solid rgba(255,255,255,0.06)", ...style }}>{children}</div>;
}

export function Bar({ value, total, color = TOKENS.sage }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div aria-hidden="true" style={{ height: 6, borderRadius: 4, background: "rgba(255,255,255,0.1)", overflow: "hidden" }}>
      <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 4, transition: "width .3s" }} />
    </div>
  );
}

export function LinkBtn({ onClick, children }) {
  return (
    <button onClick={onClick} style={{ background: "none", border: "none", color: "rgba(246,244,239,0.6)", cursor: "pointer", fontSize: 13, padding: 0, marginBottom: 14, textDecoration: "underline" }}>
      ← {children}
    </button>
  );
}

export function FicheBody({ fiche }) {
  if (!fiche) return null;
  const rows = [
    ["Description", fiche.description],
    ["Avantages", fiche.avantages],
    ["Inconvénients", fiche.inconvenients],
    ["Suggestions d'amélioration", fiche.suggestions],
  ];
  return (
    <dl style={{ margin: "10px 0 0" }}>
      {rows.map(([t, v]) => (
        <div key={t} style={{ marginBottom: 10 }}>
          <dt style={{ fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6, color: TOKENS.ember }}>{t}</dt>
          <dd style={{ margin: "3px 0 0", fontSize: 14, lineHeight: 1.55, color: "rgba(246,244,239,0.85)" }}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------- Graphiques (SVG faits main) ---------- */

export function BarsChart({ dimensions, scores, seuils }) {
  const max = seuils?.max || 15;
  const W = 640;
  const rowH = 34;
  const left = 150;
  const maxW = W - left - 50;
  const H = dimensions.length * rowH + 30;
  const x = (v) => left + (v / max) * maxW;
  const marks = (seuils?.bandes || []).map((b) => b.min).filter((v) => v > 0 && v < max);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Scores sur ${max}`}>
      {[...marks, max].map((v) => (
        <g key={v}>
          <line x1={x(v)} x2={x(v)} y1="0" y2={H - 24} stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" strokeDasharray={v < max ? "4 4" : undefined} />
          <text x={x(v)} y={H - 6} fontSize="12" textAnchor="middle" fill="rgba(246,244,239,0.62)">
            {v}
          </text>
        </g>
      ))}
      {dimensions.map((d, i) => {
        const v = scores[d.cle] || 0;
        const y = i * rowH + 6;
        const band = bandFor(v, seuils?.bandes);
        return (
          <g key={d.cle}>
            <text x={left - 10} y={y + 18} fontSize="14" textAnchor="end" fill={TOKENS.paper} fontWeight="600">
              {d.nom}
            </text>
            <rect x={left} y={y + 4} width={Math.max(2, x(v) - left)} height="20" rx="5" fill={band.color} />
            <text x={x(v) + 8} y={y + 19} fontSize="13" fill={TOKENS.paper} fontWeight="700">
              {v}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function wrapLabel(text) {
  if (text.length <= 16) return [text];
  const mid = text.length / 2;
  let best = -1;
  for (let i = 0; i < text.length; i++) if (text[i] === " " && (best === -1 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return best === -1 ? [text] : [text.slice(0, best), text.slice(best + 1)];
}

export function RadarChart({ dimensions, scores, max = 15 }) {
  const size = 360;
  const margin = 90;
  const c = size / 2;
  const R = 105;
  const n = dimensions.length;
  const pt = (i, v, k = 1) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [c + Math.cos(a) * R * k * (v / max), c + Math.sin(a) * R * k * (v / max)];
  };
  const poly = dimensions.map((d, i) => pt(i, scores[d.cle] || 0).join(",")).join(" ");
  return (
    <svg viewBox={`${-margin} 0 ${size + margin * 2} ${size}`} width="100%" style={{ maxWidth: 520 }} role="img" aria-label="Radar des pratiques">
      {[1 / 3, 2 / 3, 1].map((f) => (
        <polygon key={f} points={dimensions.map((_, i) => pt(i, max * f).join(",")).join(" ")} fill="none" stroke="rgba(255,255,255,0.15)" />
      ))}
      {dimensions.map((d, i) => {
        const [x, y] = pt(i, max);
        const [lx, ly] = pt(i, max, 1.2);
        const anchor = Math.abs(lx - c) < 8 ? "middle" : lx > c ? "start" : "end";
        const lines = wrapLabel(d.nom);
        return (
          <g key={d.cle}>
            <line x1={c} y1={c} x2={x} y2={y} stroke="rgba(255,255,255,0.15)" />
            <text x={lx} y={ly - (lines.length - 1) * 6 + 4} fontSize="12" textAnchor={anchor} fill={TOKENS.paper} fontWeight="600">
              {lines.map((l, k) => (
                <tspan key={k} x={lx} dy={k === 0 ? 0 : 14}>
                  {l}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
      <polygon points={poly} fill="rgba(107,143,113,0.35)" stroke={TOKENS.sage} strokeWidth="2.5" />
      {dimensions.map((d, i) => {
        const [x, y] = pt(i, scores[d.cle] || 0);
        return <circle key={d.cle} cx={x} cy={y} r="4" fill={TOKENS.ember} />;
      })}
    </svg>
  );
}

export function GridChart({ tache, personnes }) {
  const size = 300;
  const pad = 36;
  const cell = (size - pad) / 9;
  const cx = (v) => pad + (v - 0.5) * cell;
  const cy = (v) => size - pad - (v - 0.5) * cell + 0;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width="100%" style={{ maxWidth: 340 }} role="img" aria-label={`Position : tâche ${tache}, personnes ${personnes}`}>
      <rect x={pad} y={0} width={size - pad} height={size - pad} fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.2)" />
      {[...Array(8)].map((_, i) => (
        <g key={i}>
          <line x1={pad + (i + 1) * cell} x2={pad + (i + 1) * cell} y1="0" y2={size - pad} stroke="rgba(255,255,255,0.08)" />
          <line x1={pad} x2={size} y1={(i + 1) * cell} y2={(i + 1) * cell} stroke="rgba(255,255,255,0.08)" />
        </g>
      ))}
      {[1, 5, 9].map((v) => (
        <g key={v}>
          <text x={cx(v)} y={size - pad + 16} fontSize="11" textAnchor="middle" fill="rgba(246,244,239,0.62)">
            {v}
          </text>
          <text x={pad - 8} y={cy(v) + 4} fontSize="11" textAnchor="end" fill="rgba(246,244,239,0.62)">
            {v}
          </text>
        </g>
      ))}
      <text x={pad + (size - pad) / 2} y={size - 4} fontSize="11.5" textAnchor="middle" fill="rgba(246,244,239,0.7)">
        Intérêt pour la tâche →
      </text>
      <text transform={`translate(10 ${(size - pad) / 2}) rotate(-90)`} fontSize="11.5" textAnchor="middle" fill="rgba(246,244,239,0.7)">
        Intérêt pour les personnes →
      </text>
      <circle cx={cx(tache)} cy={cy(personnes)} r="11" fill={TOKENS.ember} stroke={TOKENS.paper} strokeWidth="2" />
    </svg>
  );
}
