import { useEffect, useState } from "react";
import { login } from "../../lib/auth";
import { CONTACT } from "../site/contenu";
import { PorteDouble, MessageErreur } from "./PorteDouble";

const PANNEAUX = {
  principal: {
    surtitre: "Mon espace perso",
    titre: "Bon retour.",
    texte: "Votre plan d'action, vos séances et vos progrès vous attendent.",
  },
  second: {
    surtitre: "Mon espace perso",
    titre: "Bienvenue.",
    texte: "Votre accès se crée à partir du lien que votre consultant SYNCHRO vous envoie.",
  },
};

// Bouton « Installer l'appli Android » : visible seulement quand l'APK est publié (android-version.json)
// et jamais à l'intérieur de l'appli elle-même.
function InstallerAndroid() {
  const [appli, setAppli] = useState(null);
  useEffect(() => {
    const dansAppli = window.matchMedia?.("(display-mode: standalone)").matches || document.referrer.startsWith("android-app://");
    if (dansAppli || /iPhone|iPad|iPod/i.test(navigator.userAgent)) return;
    fetch("/android-version.json", { cache: "no-store" })
      .then((r) => (r.ok && (r.headers.get("content-type") || "").includes("json") ? r.json() : null))
      .then((v) => v?.fichier && setAppli(v))
      .catch(() => {});
  }, []);
  if (!appli) return null;
  return (
    <div className="pd-android">
      <a className="pd-btn pd-btn-contour" href={appli.fichier} download>
        Installer l'appli Android
      </a>
      <p className="pd-bas" style={{ marginTop: 8 }}>
        Après le téléchargement, ouvrez le fichier puis appuyez sur « Installer ». Si Android le demande, autorisez votre navigateur à installer cette appli : elle vient du cabinet SYNCHRO, pas du Play Store.
      </p>
    </div>
  );
}

export function ClientAuth() {
  const [cote, setCote] = useState("principal"); // principal = connexion | second = première visite / mot de passe oublié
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

  const whatsapp = CONTACT.whatsapp ? "https://wa.me/" + CONTACT.whatsapp.replace(/[^\d]/g, "") : "";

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
      <p className="pd-bas">
        Première visite ou mot de passe oublié ?{" "}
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
      <InstallerAndroid />
    </>
  );

  const aide = (
    <>
      <h1>Comment accéder à votre espace</h1>
      <p className="pd-sous">Votre accès passe toujours par un lien envoyé par votre consultant.</p>
      <ol className="pd-etapes">
        <li>
          <span className="pd-num">1</span>
          <div>
            <b>Première visite</b>
            <p>Ouvrez le lien d'activation reçu sur WhatsApp ou par e-mail, puis choisissez votre mot de passe. Le lien est valable 7 jours et ne sert qu'une fois.</p>
          </div>
        </li>
        <li>
          <span className="pd-num">2</span>
          <div>
            <b>Mot de passe oublié ou lien expiré</b>
            <p>Demandez à votre consultant un nouveau lien : il vous l'envoie aussitôt.</p>
          </div>
        </li>
      </ol>
      {whatsapp && (
        <a className="pd-btn pd-btn-contour" href={whatsapp} target="_blank" rel="noopener noreferrer">
          Écrire au cabinet sur WhatsApp
        </a>
      )}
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
