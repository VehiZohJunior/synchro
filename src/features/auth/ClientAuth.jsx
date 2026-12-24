import { useEffect, useState } from "react";
import { login } from "../../lib/auth";
import { PorteDouble, MessageErreur } from "./PorteDouble";
import { InscriptionClient } from "./InscriptionClient";

const PANNEAUX = {
  principal: {
    surtitre: "Mon espace perso",
    titre: "Bon retour.",
    texte: "Votre plan d'action, vos séances et vos progrès vous attendent.",
  },
  second: {
    surtitre: "Mon espace perso",
    titre: "Votre espace, à vous.",
    texte: "Un endroit calme pour avancer, à votre rythme.",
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
        Après le téléchargement, ouvrez le fichier puis appuyez sur « Installer ». Si Android le demande, autorisez votre navigateur à installer cette appli : elle vient de SYNCHRO, pas du Play Store.
      </p>
    </div>
  );
}

export function ClientAuth() {
  const [cote, setCote] = useState("principal"); // principal = connexion | second = aide | inscription = créer un compte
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
      <InstallerAndroid />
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
