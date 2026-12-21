import { useState } from "react";
import { TOKENS } from "./styles/tokens";
import { useFonts, useResponsiveStyles } from "./styles/useGlobalStyles";
import { LOGO_SRC } from "./assets/logo";
import { useSession } from "./hooks/useSession";
import { RoleGate } from "./features/auth/RoleGate";
import { CoachAuth } from "./features/auth/CoachAuth";
import { ClientAuth } from "./features/auth/ClientAuth";
import { ActivateAccount } from "./features/auth/ActivateAccount";
import { CoachWorkspace } from "./features/coach/CoachWorkspace";
import { ClientDashboard } from "./features/client/ClientDashboard";
import { VerifyAttestation } from "./features/parcours/VerifyAttestation";
import { SiteVitrine } from "./features/site/SiteVitrine";

function Shell({ children }) {
  return (
    <div style={{ maxWidth: 1080, margin: "0 auto", fontFamily: "'Inter', sans-serif", boxShadow: "0 20px 60px rgba(0,0,0,0.25)", borderRadius: 20, overflow: "hidden", background: TOKENS.ink }}>
      <div
        className="synchro-header"
        style={{
          width: "100%",
          height: 70,
          background: TOKENS.ink,
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <img
          src={LOGO_SRC}
          alt="SYNCHRO"
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            height: 220,
            width: "auto",
            maxWidth: "94%",
            objectFit: "contain",
            zIndex: 2,
          }}
        />
      </div>
      {children}
      <footer style={{ padding: "14px 20px", textAlign: "center", fontSize: 12, color: "rgba(246,244,239,0.62)", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <a href="/confidentialite" style={{ color: "rgba(246,244,239,0.62)" }}>
          Confidentialité et données personnelles
        </a>
      </footer>
    </div>
  );
}

function AuthGate() {
  const [space, setSpace] = useState("gate"); // gate | coach | client
  if (space === "gate") return <RoleGate onChooseCoach={() => setSpace("coach")} onChooseClient={() => setSpace("client")} />;
  if (space === "coach") return <CoachAuth onBack={() => setSpace("gate")} />;
  return <ClientAuth onBack={() => setSpace("gate")} />;
}

export default function App() {
  useFonts();
  useResponsiveStyles();

  const path = window.location.pathname;
  const isActivationRoute = path.startsWith("/activer");
  const verifyMatch = path.match(/^\/verifier\/([\w-]{4,40})\/?$/);
  const isAppRoute = path === "/espace" || path.startsWith("/espace/");
  const { status, profile } = useSession();

  // Le site public du cabinet : toute adresse qui n'est pas l'application.
  if (!isAppRoute && !isActivationRoute && !verifyMatch) {
    return <SiteVitrine connecte={status === "coach" || status === "client"} />;
  }

  let content;
  if (verifyMatch) {
    content = <VerifyAttestation code={verifyMatch[1]} />;
  } else if (isActivationRoute) {
    content = <ActivateAccount />;
  } else if (status === "loading") {
    content = <div style={{ padding: 60, textAlign: "center", color: "rgba(246,244,239,0.62)" }}>Chargement…</div>;
  } else if (status === "coach") {
    content = <CoachWorkspace coachId={profile.id} />;
  } else if (status === "client") {
    content = <ClientDashboard clientId={profile.id} client={profile} />;
  } else {
    content = <AuthGate />;
  }

  return <Shell>{content}</Shell>;
}
