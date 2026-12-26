export const TOKENS = {
  ink: "#1C2321",
  paper: "#F6F4EF",
  slate: "#3A4750",
  ember: "#E2711D",
  sage: "#6B8F71",
  clay: "#B4654A",
  sand: "#E4DCCB",
  cardDark: "#242B29",
  // Variantes plus claires pour les PETITS TEXTES sur fond sombre (contraste ≥ 4,5:1).
  sageText: "#86AD8C",
  clayText: "#D9856A",
};

export const inputStyle = {
  flex: 1,
  padding: "11px 14px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.1)",
  background: "rgba(255,255,255,0.04)",
  color: TOKENS.paper,
  fontFamily: "'Inter', sans-serif",
  fontSize: 13.5,
  outline: "none",
};

export const primaryBtn = (color = TOKENS.ember) => ({
  padding: "11px 20px",
  borderRadius: 10,
  border: "none",
  background: color,
  color: TOKENS.ink,
  fontFamily: "'Inter'",
  fontWeight: 700,
  fontSize: 13.5,
  cursor: "pointer",
  whiteSpace: "nowrap",
});

// Variante « verre » du bouton principal (espace client) : même couleur de fond, avec un reflet
// brillant en haut, un liseré clair et une ombre douce — aspect pastille de verre, sans flou.
export const primaryBtnVerre = (color = TOKENS.ember) => ({
  padding: "11px 20px",
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.38)",
  background: `linear-gradient(180deg, rgba(255,255,255,0.32), rgba(255,255,255,0.03) 55%), ${color}`,
  color: TOKENS.ink,
  fontFamily: "'Inter'",
  fontWeight: 700,
  fontSize: 13.5,
  cursor: "pointer",
  whiteSpace: "nowrap",
  boxShadow: "0 8px 18px rgba(30,20,10,0.26), inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -2px 6px rgba(0,0,0,0.12)",
});

export const secondaryBtn = {
  padding: "11px 20px",
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.15)",
  background: "transparent",
  color: TOKENS.paper,
  fontFamily: "'Inter'",
  fontWeight: 600,
  fontSize: 13.5,
  cursor: "pointer",
};

export const ghostIconBtn = {
  background: "transparent",
  border: "none",
  color: "rgba(246,244,239,0.62)",
  cursor: "pointer",
  fontSize: 13,
  flexShrink: 0,
};

export const priorityColor = { haute: TOKENS.clay, moyenne: TOKENS.ember, basse: TOKENS.sage };
