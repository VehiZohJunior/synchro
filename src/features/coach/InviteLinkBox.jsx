import { useState } from "react";
import { TOKENS, inputStyle, primaryBtn, secondaryBtn } from "../../styles/tokens";
import { waLink } from "../../lib/reminders";

// Affiche le lien à transmettre au client (invitation ou nouveau mot de passe).
// Le lien est valable 7 jours et ne fonctionne qu'une fois.
export function InviteLinkBox({ client, link, onClose }) {
  const [copied, setCopied] = useState(false);
  const isReset = link.kind === "reset";
  const firstName = client.nom.split(" ")[0];
  const message = isReset
    ? `Bonjour ${firstName}, voici votre lien pour choisir un nouveau mot de passe SYNCHRO : ${link.url}`
    : `Bonjour ${firstName}, voici votre lien pour activer votre espace SYNCHRO : ${link.url}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      /* le champ reste sélectionnable manuellement */
    }
  };

  return (
    <div style={{ padding: 16, borderRadius: 14, background: "rgba(107,143,113,0.12)", border: "1px solid rgba(107,143,113,0.4)", marginBottom: 18 }}>
      <div style={{ fontSize: 13.5, color: TOKENS.paper, fontWeight: 600, marginBottom: 4 }}>
        {isReset ? "Lien de nouveau mot de passe" : "Lien d'activation"} pour {client.nom}
      </div>
      <div style={{ fontSize: 12.5, color: "rgba(246,244,239,0.6)", marginBottom: 10, lineHeight: 1.5 }}>
        Envoyez ce lien à votre client. Il est valable {link.expires_in_days} jours et ne fonctionne qu'une seule fois.
      </div>
      <input readOnly value={link.url} onFocus={(e) => e.target.select()} style={{ ...inputStyle, width: "100%", fontSize: 12 }} />
      <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
        <button onClick={copy} style={primaryBtn(TOKENS.sage)}>
          {copied ? "Lien copié ✓" : "Copier le lien"}
        </button>
        {client.telephone && (
          <a href={waLink(client.telephone, message)} target="_blank" rel="noreferrer" style={{ ...secondaryBtn, textDecoration: "none", display: "inline-flex", alignItems: "center" }}>
            Envoyer par WhatsApp
          </a>
        )}
        <button onClick={onClose} style={secondaryBtn}>
          Fermer
        </button>
      </div>
    </div>
  );
}
