import { TOKENS } from "../../styles/tokens";

// Page publique d'installation de l'appli CLIENT (« SYNCHRO »), à l'adresse /installer.
// Elle s'ouvre normalement sur ordinateur (QR code à scanner) ET sur téléphone (bouton direct).
// L'installation se fait depuis le navigateur (PWA), sans fichier à télécharger : fiable sur tous
// les téléphones. Aucune ressource extérieure : le QR code est une image du site (/installer-qr.png).
const LIEN_ESPACE = "/espace";

const estAndroid = typeof navigator !== "undefined" && /android/i.test(navigator.userAgent || "");

const carte = {
  background: TOKENS.cardDark,
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 16,
  padding: "clamp(18px,4vw,30px)",
  margin: "0 auto",
  maxWidth: 440,
};

const titreBloc = { fontSize: 13, fontWeight: 700, letterSpacing: 0.4, color: TOKENS.ember, margin: "0 0 10px", textTransform: "uppercase" };

function Etapes({ items }) {
  return (
    <ol style={{ margin: "14px 0 0", paddingLeft: 20, color: "rgba(246,244,239,0.82)", fontSize: 14, lineHeight: 1.7 }}>
      {items.map((t, i) => (
        <li key={i} style={{ marginBottom: 4 }}>{t}</li>
      ))}
    </ol>
  );
}

function BlocTelephone() {
  return (
    <div style={carte}>
      <p style={titreBloc}>Sur votre téléphone</p>
      <a
        href={LIEN_ESPACE}
        style={{
          display: "block",
          textAlign: "center",
          padding: "15px 20px",
          borderRadius: 12,
          background: TOKENS.ember,
          color: TOKENS.ink,
          fontWeight: 800,
          fontSize: 16.5,
          textDecoration: "none",
        }}
      >
        Ouvrir SYNCHRO
      </a>
      <Etapes
        items={[
          "Appuyez sur « Ouvrir SYNCHRO » ci-dessus.",
          "Sur la page qui s'ouvre, appuyez sur « Installer l'application sur mon téléphone ».",
          "Confirmez : l'icône SYNCHRO apparaît sur votre écran d'accueil.",
          "Ouvrez-la et créez votre compte. Rien à télécharger, elle se met à jour toute seule.",
        ]}
      />
    </div>
  );
}

function BlocOrdinateur() {
  return (
    <div style={carte}>
      <p style={titreBloc}>Depuis un ordinateur</p>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        <div style={{ background: "#fff", padding: 12, borderRadius: 14 }}>
          <img src="/installer-qr.png" alt="QR code d'installation de SYNCHRO" width={220} height={220} style={{ display: "block", width: 220, height: 220 }} />
        </div>
        <p style={{ margin: 0, textAlign: "center", color: "rgba(246,244,239,0.82)", fontSize: 14, lineHeight: 1.6 }}>
          Scannez ce code avec l'appareil photo de votre téléphone : la page SYNCHRO s'ouvre, puis appuyez sur « Installer l'application ».
        </p>
      </div>
    </div>
  );
}

export function InstallerApp() {
  const blocs = estAndroid ? [<BlocTelephone key="t" />, <BlocOrdinateur key="o" />] : [<BlocOrdinateur key="o" />, <BlocTelephone key="t" />];
  return (
    <div style={{ padding: "26px clamp(14px,4vw,34px) 40px" }}>
      <div style={{ textAlign: "center", maxWidth: 560, margin: "0 auto 22px" }}>
        <h1 style={{ color: TOKENS.paper, fontSize: "clamp(24px,5vw,32px)", margin: "0 0 8px" }}>Installer SYNCHRO</h1>
        <p style={{ color: "rgba(246,244,239,0.7)", fontSize: 15, lineHeight: 1.6, margin: 0 }}>
          L'application pour votre espace, sur téléphone Android. Gratuite, installée en une minute.
        </p>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 18, justifyContent: "center" }}>
        {blocs.map((b) => (
          <div key={b.key} style={{ flex: "1 1 320px", maxWidth: 440 }}>
            {b}
          </div>
        ))}
      </div>
      <p style={{ textAlign: "center", color: "rgba(246,244,239,0.5)", fontSize: 13, marginTop: 24 }}>
        Besoin d'aide ? Écrivez-nous depuis la page d'accueil.
      </p>
    </div>
  );
}
