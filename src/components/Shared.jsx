import { TOKENS, ghostIconBtn } from "../styles/tokens";

export function NavItem({ active, onClick, icon, label }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        width: "100%",
        padding: "10px 14px",
        borderRadius: 10,
        border: "none",
        background: active ? "rgba(226,113,29,0.15)" : "transparent",
        color: active ? TOKENS.ember : "rgba(246,244,239,0.72)",
        fontFamily: "'Inter', sans-serif",
        fontWeight: 600,
        fontSize: 14,
        cursor: "pointer",
        textAlign: "left",
      }}
    >
      <span style={{ fontSize: 16, width: 18, textAlign: "center" }}>{icon}</span>
      {label}
    </button>
  );
}

export function SectionHeader({ eyebrow, title, subtitle, accent = TOKENS.ember }) {
  return (
    <div style={{ marginBottom: 26 }}>
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase", color: accent, marginBottom: 6 }}>
        {eyebrow}
      </div>
      <h1 style={{ fontFamily: "'Fraunces', serif", fontWeight: 600, fontSize: 28, color: TOKENS.paper, margin: 0 }}>{title}</h1>
      {subtitle && <p style={{ marginTop: 8, color: "rgba(246,244,239,0.62)", fontSize: 14, maxWidth: 540, lineHeight: 1.5 }}>{subtitle}</p>}
    </div>
  );
}

export function EmptyState({ text }) {
  return (
    <div style={{ padding: "24px 18px", borderRadius: 12, border: "1px dashed rgba(255,255,255,0.15)", color: "rgba(246,244,239,0.62)", fontSize: 13.5, textAlign: "center" }}>
      {text}
    </div>
  );
}

export function ErrorNote({ text }) {
  if (!text) return null;
  return (
    <div style={{ padding: "10px 14px", borderRadius: 10, background: "rgba(180,101,74,0.15)", border: "1px solid rgba(180,101,74,0.4)", color: TOKENS.clayText, fontSize: 13, marginBottom: 14 }}>
      {text}
    </div>
  );
}

export function TaskRow({ t, onToggle, onRemove, priorityColor }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "13px 16px",
        borderRadius: 12,
        background: TOKENS.cardDark,
        border: "1px solid rgba(255,255,255,0.06)",
        opacity: t.done ? 0.55 : 1,
      }}
    >
      <button
        onClick={() => onToggle(t.id)}
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          border: `2px solid ${t.done ? TOKENS.sage : "rgba(255,255,255,0.3)"}`,
          background: t.done ? TOKENS.sage : "transparent",
          cursor: "pointer",
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: TOKENS.ink,
          fontSize: 13,
        }}
      >
        {t.done ? "✓" : ""}
      </button>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: "'Inter'", fontWeight: 600, fontSize: 14.5, color: TOKENS.paper, textDecoration: t.done ? "line-through" : "none" }}>
          {t.title}
        </div>
      </div>
      {t.priority && (
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: 0.4,
            color: priorityColor[t.priority],
            background: `${priorityColor[t.priority]}22`,
            padding: "4px 9px",
            borderRadius: 999,
          }}
        >
          {t.priority}
        </span>
      )}
      {onRemove && (
        <button onClick={() => onRemove(t.id)} style={ghostIconBtn} title="Supprimer">
          ✕
        </button>
      )}
    </div>
  );
}
