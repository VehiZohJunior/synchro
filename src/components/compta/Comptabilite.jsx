// « Ma comptabilité » : même écran pour le client (MON ESPACE PERSO) et pour son consultant (dossier client).
// Journal du jour → bilans jour / semaine / mois / trimestre / année, créances, dettes, opportunités.
// Tout s'enregistre pendant la saisie, même sans réseau (lib/comptaStore.js).
import { useState } from "react";
import { TOKENS } from "../../styles/tokens";
import { useCompta } from "../../lib/comptaStore";
import { StatutCompta } from "./ComptaUi";
import { Noter } from "./Noter";
import { Bilans } from "./Bilans";
import { Engagements, Opportunites } from "./Engagements";
import { Charges } from "./Charges";
import { Epargne } from "./Epargne";
import { PAPIER, GRIS } from "./styles";

const ONGLETS = [
  { key: "noter", label: "Noter" },
  { key: "bilans", label: "Bilans" },
  { key: "charges_entreprise", label: "Charges entreprise" },
  { key: "charges_perso", label: "Charges personnelles" },
  { key: "epargne", label: "Épargne" },
  { key: "creance", label: "Mes créances" },
  { key: "dette", label: "Mes dettes" },
  { key: "opportunites", label: "Opportunités" },
];

export function Comptabilite({ clientId, cote = "client", accent = TOKENS.sage, lectureSeule = false, titre = true }) {
  const c = useCompta(clientId, cote === "coach" ? "coach" : "client");
  const [onglet, setOnglet] = useState("noter");
  const [nouveau, setNouveau] = useState(null); // onglet ouvert directement sur « ajouter »
  const aller = (cle, ajouter) => {
    setOnglet(cle);
    setNouveau(ajouter ? { cle, n: Date.now() } : null);
  };
  const props = { c, cote, accent, lectureSeule };
  const vu = () => setNouveau(null);

  return (
    <div style={{ maxWidth: 680 }}>
      {titre && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11.5, color: accent, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>{cote === "coach" ? "Comptabilité du client" : "Gestion"}</div>
          <h2 style={{ fontFamily: "'Fraunces', serif", fontSize: 28, fontWeight: 600, color: PAPIER, margin: 0, lineHeight: 1.15 }}>{cote === "coach" ? "Sa comptabilité" : "Ma comptabilité"}</h2>
          <p style={{ fontSize: 14, color: GRIS, margin: "8px 0 0", lineHeight: 1.55 }}>
            {cote === "coach"
              ? "Ce que le client note chaque jour, et ses bilans calculés tout seuls. Vous pouvez compléter avec lui pendant une séance."
              : "Notez chaque jour l'argent qui entre et qui sort. Vos bilans de la semaine, du mois, du trimestre et de l'année se calculent tout seuls."}
          </p>
        </div>
      )}

      <div role="tablist" aria-label="Ma comptabilité" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
        {ONGLETS.map((o) => (
          <button
            key={o.key}
            type="button"
            role="tab"
            aria-selected={onglet === o.key}
            onClick={() => aller(o.key, false)}
            style={{ flex: "0 0 auto", minHeight: 40, padding: "0 15px", borderRadius: 99, border: "1px solid rgba(255,255,255,0.08)", background: onglet === o.key ? accent : "rgba(255,255,255,0.05)", color: onglet === o.key ? "#16130f" : PAPIER, fontWeight: 700, fontSize: 13.5, cursor: "pointer", fontFamily: "'Inter', sans-serif", boxShadow: onglet === o.key ? "0 6px 16px rgba(0,0,0,0.22)" : "none", transition: "background 0.15s ease" }}
          >
            {o.label}
          </button>
        ))}
      </div>
      <div style={{ marginBottom: 10 }}>
        <StatutCompta c={c} />
      </div>

      {!c.charge ? (
        <div style={{ color: GRIS, fontSize: 13.5 }}>Chargement…</div>
      ) : onglet === "noter" ? (
        <Noter {...props} aller={aller} />
      ) : onglet === "bilans" ? (
        <Bilans {...props} />
      ) : onglet === "charges_entreprise" ? (
        <Charges {...props} nature="entreprise" />
      ) : onglet === "charges_perso" ? (
        <Charges {...props} nature="personnelle" />
      ) : onglet === "epargne" ? (
        <Epargne {...props} />
      ) : onglet === "opportunites" ? (
        <Opportunites key={nouveau?.n || "o"} {...props} nouveau={nouveau?.cle === "opportunites"} onNouveauVu={vu} />
      ) : (
        <Engagements key={`${onglet}-${nouveau?.n || ""}`} {...props} type={onglet} nouveau={nouveau?.cle === onglet} onNouveauVu={vu} />
      )}
    </div>
  );
}
