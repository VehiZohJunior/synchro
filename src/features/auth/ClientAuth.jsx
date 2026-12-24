import { useEffect, useState } from "react";
import { login } from "../../lib/auth";
import { PorteDouble, MessageErreur } from "./PorteDouble";
import { InscriptionClient } from "./InscriptionClient";

const PANNEAUX = {
  principal: {
    surtitre: "Espace client",
    titre: "Bon retour.",
    texte: "Votre plan d'action, vos séances et vos progrès vous attendent.",
  },
  second: {
    surtitre: "Espace client",
    titre: "Votre espace, à vous.",
    texte: "Un endroit calme pour avancer, à votre rythme.",
  },
};

// Bouton « Installer l'application » : installe SYNCHRO directement depuis le navigateur (PWA),
// sans fichier à télécharger. S'affiche sauf quand on est déjà dans l'appli installée.
function InstallerAppli() {
  const [prompt, setPrompt] = useState(() => (typeof window !== "undefined" ? window.__pwaPrompt : null));
  const [installee, setInstallee] = useState(false);
  const [aide, setAide] = useState(false);
  useEffect(() => {
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone;
    if (standalone) {
      setInstallee(true);
      return;
    }
    const onReady = () => setPrompt(window.__pwaPrompt);
    const onInstalled = () => setInstallee(true);
    window.addEventListener("pwa-prompt-ready", onReady);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("pwa-prompt-ready", onReady);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  if (installee) return null;
  const installer = async () => {
    if (prompt) {
      prompt.prompt();
      try {
        await prompt.userChoice;
      } catch {
        /* l'utilisateur a fermé la fenêtre */
      }
      window.__pwaPrompt = null;
      setPrompt(null);
    } else {
      setAide(true);
    }
  };
  return (
    <div className="pd-android">
      <button type="button" className="pd-btn pd-btn-contour" onClick={installer}>
        Installer l'application sur mon téléphone
      </button>
      <p className="pd-bas" style={{ marginTop: 8 }}>
        {aide
          ? "Ouvrez le menu de votre navigateur (les trois points ⋮ en haut, ou le menu ≡) puis choisissez « Installer l'application » ou « Ajouter à l'écran d'accueil »."
          : "Elle s'ouvre en plein écran et se met à jour toute seule — aucun fichier à télécharger."}
      </p>
    </div>
  );
}

export function ClientAuth() {
  // À la toute première ouverture sur cet appareil, on présente d'abord « Créer mon compte »
  // (chaque utilisateur crée son espace avec son e-mail) ; ensuite, on présente « Connexion ».
  const [cote, setCote] = useState(() => {
    try {
      return localStorage.getItem("synchro_deja_ouvert") ? "principal" : "inscription";
    } catch {
      return "principal";
    }
  }); // principal = connexion | second = aide | inscription = créer un compte
  useEffect(() => {
    try {
      localStorage.setItem("synchro_deja_ouvert", "1");
    } catch {
      /* navigation privée : on reste sur le comportement par défaut */
    }
  }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email, password, "client");
    } catch (err) {
      setError(err.message || "Identifiants invalides.");
    } finally {
      setBusy(false);
    }
  };

  // L'inscription prend toute la carte : elle a besoin de place pour le formulaire.
  if (cote === "inscription") {
    return (
      <div style={{ padding: "18px clamp(12px,3vw,32px) 32px" }}>
        <a href="/" style={{ display: "inline-block", marginBottom: 16, fontSize: 13, color: "rgba(246,244,239,0.72)", textDecoration: "none" }}>
          ← Retour au site SYNCHRO
        </a>
        <InscriptionClient onRetour={() => setCote("principal")} />
      </div>
    );
  }

  const connexion = (
    <>
      <h1>Connexion</h1>
      <p className="pd-sous">Entrez l'e-mail et le mot de passe de votre espace.</p>
      <form className="pd-form" onSubmit={submit}>
        <MessageErreur texte={error} />
        <label className="pd-champ">
          Adresse e-mail
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        <label className="pd-champ">
          Mot de passe
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        <button type="submit" className="pd-btn" disabled={busy}>
          {busy ? "…" : "Se connecter"}
        </button>
      </form>
      <button
        type="button"
        className="pd-btn pd-btn-contour"
        style={{ marginTop: 12 }}
        onClick={() => {
          setError("");
          setCote("inscription");
        }}
      >
        Créer mon compte
      </button>
      <p className="pd-bas">
        Mot de passe oublié ?{" "}
        <button
          type="button"
          className="pd-lien"
          onClick={() => {
            setError("");
            setCote("second");
          }}
        >
          Voir comment faire
        </button>
      </p>
      <InstallerAppli />
    </>
  );

  const aide = (
    <>
      <h1>Première fois, ou mot de passe oublié</h1>
      <p className="pd-sous">Deux situations, deux réponses simples.</p>
      <ol className="pd-etapes">
        <li>
          <span className="pd-num">1</span>
          <div>
            <b>C'est votre première fois</b>
            <p>
              Créez votre compte en quelques instants.{" "}
              <button type="button" className="pd-lien" onClick={() => setCote("inscription")}>
                Créer mon compte
              </button>
            </p>
          </div>
        </li>
        <li>
          <span className="pd-num">2</span>
          <div>
            <b>Mot de passe oublié</b>
            <p>Écrivez à la personne qui vous accompagne : elle vous renvoie un lien pour en choisir un nouveau.</p>
          </div>
        </li>
      </ol>
      <p className="pd-bas">
        <button type="button" className="pd-lien" onClick={() => setCote("principal")}>
          ← J'ai déjà mon mot de passe
        </button>
      </p>
    </>
  );

  return (
    <div style={{ padding: "18px clamp(12px,3vw,32px) 32px" }}>
      <a href="/" style={{ display: "inline-block", marginBottom: 16, fontSize: 13, color: "rgba(246,244,239,0.72)", textDecoration: "none" }}>
        ← Retour au site SYNCHRO
      </a>
      <PorteDouble cote={cote} panneau={PANNEAUX[cote]} principal={connexion} second={aide} />
    </div>
  );
}
