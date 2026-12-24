import { lazy, Suspense, useEffect } from "react";
import { TOKENS } from "./styles/tokens";
import { useFonts, useResponsiveStyles } from "./styles/useGlobalStyles";
import { LOGO_SRC } from "./assets/logo";
import { useSession } from "./hooks/useSession";
import { ClientAuth } from "./features/auth/ClientAuth";
import { ActivateAccount } from "./features/auth/ActivateAccount";
import { EnAttenteValidation } from "./features/auth/EnAttenteValidation";
import { EspacePerso } from "./features/client/EspacePerso";
import { VerifyAttestation } from "./features/parcours/VerifyAttestation";
import { SiteVitrine } from "./features/site/SiteVitrine";
import { InstallerApp } from "./features/site/InstallerApp";

// La tour de contrôle (et sa porte d'entrée) est chargée à part : un client ne télécharge jamais
// ses écrans. Son adresse n'est affichée nulle part sur le site ni dans l'espace client.
export const ADRESSE_TOUR = "/tour-de-controle";
const TourDeControle = lazy(() => import("./features/coach/CoachWorkspace").then((m) => ({ default: m.CoachWorkspace })));
const PorteTour = lazy(() => import("./features/auth/CoachAuth").then((m) => ({ default: m.CoachAuth })));

const Attente = () => <div style={{ padding: 60, textAlign: "center", color: "rgba(246,244,239,0.62)" }}>Chargement…</div>;

function Redirection({ vers }) {
  useEffect(() => {
    window.location.replace(vers);
  }, [vers]);
  return <Attente />;
}

function Shell({ children, entete = true }) {
  return (
    <div style={{ maxWidth: 1080, margin: "0 auto", fontFamily: "'Inter', sans-serif", boxShadow: "0 20px 60px rgba(0,0,0,0.25)", borderRadius: 20, overflow: "hidden", background: TOKENS.ink }}>
      {entete && (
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
              height: 50,
              width: "auto",
              maxWidth: "88%",
              objectFit: "contain",
              zIndex: 2,
            }}
          />
        </div>
      )}
      {children}
      <footer style={{ padding: "14px 20px", textAlign: "center", fontSize: 12, color: "rgba(246,244,239,0.62)", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <a href="/confidentialite" style={{ color: "rgba(246,244,239,0.62)" }}>
          Confidentialité et données personnelles
        </a>
      </footer>
    </div>
  );
}

export default function App() {
  useFonts();
  useResponsiveStyles();

  const path = window.location.pathname;
  const isActivationRoute = path.startsWith("/activer");
  const verifyMatch = path.match(/^\/verifier\/([\w-]{4,40})\/?$/);
  const isEspace = path === "/espace" || path.startsWith("/espace/");
  const isTour = path === ADRESSE_TOUR || path.startsWith(ADRESSE_TOUR + "/");
  const isInstaller = path === "/installer" || path === "/installer/";
  const { status, profile, refreshProfile } = useSession();

  // Page publique d'installation de l'appli client : accessible à tous, sans connexion.
  if (isInstaller) {
    return (
      <Shell>
        <InstallerApp />
      </Shell>
    );
  }

  // Le site public du cabinet : toute adresse qui n'est pas un espace privé.
  // Un client qui tape l'adresse de la tour de contrôle voit simplement le site, comme pour une page inconnue.
  if ((!isEspace && !isTour && !isActivationRoute && !verifyMatch) || (isTour && status === "client")) {
    return <SiteVitrine connecte={status === "coach" || status === "client"} />;
  }

  let content;
  // Les vues « appli complète » (espace client, tour de contrôle) portent déjà le logo dans leur menu :
  // on masque alors l'en-tête du Shell pour ne jamais afficher deux logos superposés.
  let pleinEcran = false;
  if (verifyMatch) {
    content = <VerifyAttestation code={verifyMatch[1]} />;
  } else if (isActivationRoute) {
    content = <ActivateAccount />;
  } else if (status === "loading") {
    content = <Attente />;
  } else if (isTour) {
    pleinEcran = status === "coach";
    content = <Suspense fallback={<Attente />}>{status === "coach" ? <TourDeControle coachId={profile.id} profil={profile} /> : <PorteTour />}</Suspense>;
  } else if (status === "coach") {
    // Le fondateur connecté qui passe par /espace retourne dans sa tour de contrôle.
    content = <Redirection vers={ADRESSE_TOUR} />;
  } else if (status === "client") {
    // Un compte qui vient de s'inscrire attend l'ouverture de son espace ; sinon, son espace complet.
    pleinEcran = profile.validation !== "en_attente";
    content =
      profile.validation === "en_attente" ? (
        <EnAttenteValidation prenom={(profile.nom || "").split(" ")[0]} onRafraichir={refreshProfile} />
      ) : (
        <EspacePerso clientId={profile.id} client={profile} />
      );
  } else {
    content = <ClientAuth />;
  }

  return <Shell entete={!pleinEcran}>{content}</Shell>;
}
